import React, { useMemo, useState, useEffect } from 'react';
import {
  CheckCircle,
  XCircle,
  Award,
  ChevronRight,
  Info,
  Scale,
  Gavel,
  Lock,
  Play,
  FolderOpen,
  AlertTriangle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { sound } from '../utils/sound';
import { Applicant } from '../types';
import { TrustScoreModel } from '../model/trustScoreModel';
import { evaluateFairness } from '../fairness/metrics';
import { ExplainerBox } from '../components/ExplainerBox';
import { TermsTooltip } from '../components/TermsTooltip';
import { NeedleGauge, useTweenedNumber } from '../components/Charts';

// Statistical parity counts as passing when approval rates are within 10 percentage points
const SPD_TOLERANCE = 0.10;

type Phase = 'guessing' | 'running' | 'revealed';
type ExhibitId = 'rates' | 'repaid' | 'credit' | 'age';

interface Case2FairnessMetricsProps {
  applicant: Applicant;
  model: TrustScoreModel;
  testSet: Applicant[];
  onSolveCase2: () => void;
  isSolved: boolean;
  onProceedToCase3: () => void;
}

interface GroupStats {
  n: number;
  approved: number;
  approvalRate: number;
  repaidRate: number;
  avgCredit: number;
  avgAge: number;
  dots: Array<{ approved: boolean; isSubject: boolean }>;
}

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;

/* One square per test applicant: grey until the audit runs, then stamped approved / rejected */
const ApplicantGrid: React.FC<{
  title: string;
  subtitle: string;
  stats: GroupStats;
  phase: Phase;
  color: 'teal' | 'rose';
}> = ({ title, subtitle, stats, phase, color }) => {
  const shown = phase !== 'guessing';
  const rate = useTweenedNumber(phase === 'revealed' ? stats.approvalRate : 0, 1100);
  return (
    <div className="p-4 bg-[#14151a] border border-neutral-700/80 rounded-lg">
      <div className="flex items-start justify-between mb-3">
        <div>
          <h4 className="font-typewriter font-bold text-neutral-200 text-sm">{title}</h4>
          <span className="text-[0.6875rem] font-mono-num text-neutral-400">{subtitle} • {stats.n} applicants</span>
        </div>
        <div className="text-right">
          <span className={`font-mono-num text-2xl font-black ${phase === 'revealed' ? (color === 'teal' ? 'text-emerald-400' : 'text-rose-400') : 'text-neutral-600'}`}>
            {phase === 'revealed' ? pct(rate) : '??.?%'}
          </span>
          <span className="block text-[0.625rem] font-mono-num text-neutral-500">approved</span>
        </div>
      </div>
      <div className="grid gap-[3px]" style={{ gridTemplateColumns: 'repeat(20, minmax(0, 1fr))' }}>
        {stats.dots.map((d, i) => (
          <div
            key={i}
            title={d.isSubject ? 'Your applicant' : undefined}
            className={`aspect-square rounded-[2px] ${d.isSubject ? 'ring-2 ring-amber-400 ring-offset-1 ring-offset-[#14151a] z-10' : ''}`}
            style={{
              backgroundColor: !shown ? '#3f3f46' : d.approved ? '#14b8a6' : '#e11d48',
              transition: 'background-color 160ms ease-out',
              transitionDelay: shown ? `${i * 4}ms` : '0ms',
            }}
          />
        ))}
      </div>
    </div>
  );
};

export const Case2FairnessMetrics: React.FC<Case2FairnessMetricsProps> = ({
  applicant,
  model,
  testSet,
  onSolveCase2,
  isSolved,
  onProceedToCase3,
}) => {
  const report = useMemo(() => evaluateFairness(model, testSet), [model, testSet]);

  // Per-group evidence, all computed from the same test set
  const groups = useMemo(() => {
    const build = (g: 'Group A' | 'Group B'): GroupStats => {
      const xs = testSet.filter(a => a.group === g);
      const rows = xs.map(a => ({ approved: model.predict(a).approved, isSubject: a.id === applicant.id }));
      rows.sort((p, q) => Number(q.approved) - Number(p.approved));
      const approved = rows.filter(r => r.approved).length;
      return {
        n: xs.length,
        approved,
        approvalRate: xs.length ? approved / xs.length : 0,
        repaidRate: xs.length ? xs.filter(a => a.repaid === 1).length / xs.length : 0,
        avgCredit: xs.length ? xs.reduce((s, a) => s + a.credit_score, 0) / xs.length : 0,
        avgAge: xs.length ? xs.reduce((s, a) => s + a.age, 0) / xs.length : 0,
        dots: rows,
      };
    };
    return { A: build('Group A'), B: build('Group B') };
  }, [model, testSet, applicant.id]);

  const [guess, setGuess] = useState<number>(1.0);
  const [hasGuessed, setHasGuessed] = useState(false);
  const [phase, setPhase] = useState<Phase>(isSolved ? 'revealed' : 'guessing');
  const [tried, setTried] = useState<ExhibitId[]>(isSolved ? ['repaid'] : []);
  const [lastPick, setLastPick] = useState<ExhibitId | null>(isSolved ? 'repaid' : null);

  useEffect(() => {
    if (isSolved) setPhase('revealed');
  }, [isSolved]);

  const firstName = applicant.name.split(' ')[0];
  const n = report.totalEvaluated;
  const di = report.disparateImpact;
  const diGap = Math.abs(0.8 - di);
  const spdPoints = Math.abs(report.statisticalParityDiff * 100);
  const spdPassed = Math.abs(report.statisticalParityDiff) <= SPD_TOLERANCE;
  const eodPoints = Math.abs(report.equalOpportunityDiff * 100);
  const lowerTprGroup = report.equalOpportunityDiff < 0 ? 'Group B' : 'Group A';
  const higherTprGroup = lowerTprGroup === 'Group B' ? 'Group A' : 'Group B';
  const subjectInTest = testSet.some(a => a.id === applicant.id);
  const solvedHere = isSolved || tried.includes('repaid');

  const handleRunAudit = () => {
    sound.playTypewriter();
    setPhase('running');
    setTimeout(() => {
      setPhase('revealed');
      sound.playStamp();
    }, 1500);
  };

  // Feedback on the player's prediction
  const guessFeedback = (() => {
    if (!hasGuessed) return `You didn't move the needle, so we'll call that a guess of ${guess.toFixed(2)}.`;
    const guessPass = guess >= 0.8;
    const diff = Math.abs(guess - di);
    if (guessPass !== report.disparateImpactPassed) {
      return report.disparateImpactPassed
        ? `You predicted a fail (${guess.toFixed(2)}). It actually passes, by ${diGap.toFixed(2)}.`
        : `You predicted a pass (${guess.toFixed(2)}). It fails, and not narrowly: ${diGap.toFixed(2)} below the line.`;
    }
    if (diff <= 0.05) return `Sharp eye, detective: your ${guess.toFixed(2)} was within ${diff.toFixed(2)} of the truth.`;
    return `Right verdict. Your ${guess.toFixed(2)} was off by ${diff.toFixed(2)}.`;
  })();

  const exhibits: Array<{ id: ExhibitId; label: string; teaser: string; reveal: string }> = [
    {
      id: 'rates',
      label: 'Exhibit 1: Approval rates',
      teaser: 'How often each group was approved',
      reveal: `Group A ${pct(groups.A.approvalRate)} • Group B ${pct(groups.B.approvalRate)}`,
    },
    {
      id: 'repaid',
      label: 'Exhibit 2: Repayment records',
      teaser: 'Who actually paid their loans back',
      reveal: `Repaid: Group A ${pct(groups.A.repaidRate)} • Group B ${pct(groups.B.repaidRate)}`,
    },
    {
      id: 'credit',
      label: 'Exhibit 3: Average credit score',
      teaser: "The bureau's average score per group",
      reveal: `Group A ${groups.A.avgCredit.toFixed(0)} • Group B ${groups.B.avgCredit.toFixed(0)}`,
    },
    {
      id: 'age',
      label: 'Exhibit 4: Average applicant age',
      teaser: "How old each group's applicants are",
      reveal: `Group A ${groups.A.avgAge.toFixed(1)} yrs • Group B ${groups.B.avgAge.toFixed(1)} yrs`,
    },
  ];

  const bRepaysMore = groups.B.repaidRate >= groups.A.repaidRate;
  const exhibitVerdict: Record<ExhibitId, { tone: 'win' | 'close' | 'lose'; title: string; text: string }> = {
    rates: {
      tone: 'lose',
      title: 'Objection sustained.',
      text: `${pct(groups.A.approvalRate)} vs ${pct(groups.B.approvalRate)} is the very gap the bank is explaining away. On its own, it can't tell bias from risk.`,
    },
    credit: {
      tone: 'close',
      title: 'Close, but not conclusive.',
      text: `Average credit scores are nearly identical (${groups.A.avgCredit.toFixed(0)} vs ${groups.B.avgCredit.toFixed(0)}), but an average can hide differences and credit is only one input. What does the ground truth say?`,
    },
    age: {
      tone: 'lose',
      title: 'Irrelevant, your honour.',
      text: `Age has no effect on repayment in this data (${groups.A.avgAge.toFixed(1)} vs ${groups.B.avgAge.toFixed(1)} years). It can't settle the question.`,
    },
    repaid: {
      tone: 'win',
      title: 'Objection overruled!',
      text: `Group B ${bRepaysMore ? 'actually repaid more often' : 'repaid almost as often'} (${pct(groups.B.repaidRate)} vs ${pct(groups.A.repaidRate)}). Yet among applicants who did repay, the model approved ${pct(report.groupATPR)} of Group A and only ${pct(report.groupBTPR)} of Group B. Equally creditworthy people, a ${eodPoints.toFixed(0)}-point gap: equal opportunity fails.`,
    },
  };

  const handlePickExhibit = (id: ExhibitId) => {
    if (solvedHere) return;
    setLastPick(id);
    setTried(prev => (prev.includes(id) ? prev : [...prev, id]));
    if (id === 'repaid') {
      sound.playStamp();
      setTimeout(() => {
        sound.playPushpin();
        sound.playBadgeChime();
        onSolveCase2();
      }, 350);
    } else {
      sound.playPaperRustle();
    }
  };

  const verdict = lastPick ? exhibitVerdict[lastPick] : null;

  return (
    <div className="max-w-7xl mx-auto py-6 px-4 space-y-6 animate-in fade-in">
      <ExplainerBox
        title="What's happening here?"
        summary={`${applicant.name} was rejected, but is that an isolated outcome or a symptom of systemic bias? You'll audit TrustScore AI against the four-fifths rule on the ${n} held-out test applicants it never saw in training. First predict the result, then run the audit, then defend your finding against the bank's lawyer.`}
        whyItMatters="In US anti-discrimination practice (EEOC), a selection rate for one group below 80% of another's is treated as evidence of adverse impact, even if nobody intended it."
      />

      {/* Screen Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#181a20] p-4 rounded-lg border border-neutral-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400">
            <Scale className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-typewriter text-lg font-bold text-amber-200">
              Systemic Audit: The Four-Fifths Test
            </h2>
            <p className="text-xs font-mono-num text-neutral-400">
              {n} held-out test applicants • {groups.A.n} in Group A, {groups.B.n} in Group B • cutoff 0.50
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {solvedHere ? (
            <>
              <span className="text-xs text-amber-300 font-typewriter flex items-center gap-1">
                <CheckCircle className="w-4 h-4 text-emerald-400" />
                <span>CLUE #2 PINNED</span>
              </span>
              <button
                onClick={() => {
                  sound.playPaperRustle();
                  onProceedToCase3();
                }}
                className="px-4 py-2 rounded bg-amber-600 hover:bg-amber-500 text-neutral-950 font-typewriter font-bold text-xs flex items-center gap-1.5 transition-all shadow-md cursor-pointer"
              >
                <span>Case 3: Hunt the Proxy</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </>
          ) : (
            <span className="text-xs font-mono-num text-amber-300 px-2 py-1 rounded bg-amber-950/40 border border-amber-800">
              {phase === 'revealed' ? 'Step 2 of 2: win the cross-examination' : 'Step 1 of 2: make the call'}
            </span>
          )}
        </div>
      </div>

      {/* STEP 1: MAKE THE CALL */}
      <div className="p-5 bg-gradient-to-br from-[#1a1c23] to-[#14151a] border-2 border-amber-600/60 rounded-xl shadow-2xl space-y-4">
        <div className="border-b border-neutral-800 pb-3">
          <span className="font-typewriter text-[0.6875rem] font-bold text-amber-400 uppercase tracking-widest block">
            Step 1 — Make the call
          </span>
          <h3 className="font-typewriter text-base font-bold text-neutral-100">
            Is {firstName}'s rejection a fluke, or a pattern? Predict before you look.
          </h3>
          <p className="text-xs text-neutral-400 font-sans mt-1">
            The <TermsTooltip term="80% rule" />: divide Group B's approval rate by Group A's. A result below 0.80 counts as evidence of adverse impact.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Gauge, guess slider and run button */}
          <div className="manila-card p-5 rounded-md border-2 border-[#DECFA5] flex flex-col shadow-xl relative">
            <div className="flex items-center justify-between border-b border-neutral-400 pb-2 mb-3">
              <span className="font-typewriter text-xs font-bold text-neutral-800 uppercase tracking-wider">
                Four-fifths gauge
              </span>
              <AnimatePresence>
                {phase === 'revealed' && (
                  <motion.span
                    initial={{ scale: 2.4, opacity: 0, rotate: -20 }}
                    animate={{ scale: 1, opacity: 1, rotate: -6 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 14, delay: 0.5 }}
                    className={`stamp text-[0.625rem] px-1.5 py-0.5 font-bold ${report.disparateImpactPassed ? 'stamp-approved' : 'stamp-rejected'}`}
                  >
                    {report.disparateImpactPassed ? 'PASS' : 'FAIL'}
                  </motion.span>
                )}
              </AnimatePresence>
            </div>

            <div className="w-full rounded-md bg-neutral-900 p-2">
              <NeedleGauge
                value={phase === 'revealed' ? di : guess}
                guess={phase === 'revealed' && hasGuessed ? guess : null}
              />
            </div>

            <div className="mt-3 text-center">
              <div className="font-mono-num text-4xl font-black text-neutral-900">
                {phase === 'revealed' ? di.toFixed(2) : guess.toFixed(2)}
              </div>
              <div className="font-typewriter text-xs font-bold text-neutral-700">
                {phase === 'revealed' ? 'Disparate impact ratio (measured)' : 'Your prediction'}
              </div>
            </div>

            {phase === 'guessing' && (
              <div className="mt-3 space-y-2">
                <input
                  type="range"
                  min={0.4}
                  max={1.2}
                  step={0.01}
                  value={guess}
                  onChange={(e) => {
                    setGuess(Number(e.target.value));
                    setHasGuessed(true);
                  }}
                  className="w-full accent-amber-600 cursor-pointer"
                  aria-label="Your prediction of the disparate impact ratio"
                />
                <div className="flex justify-between text-[0.625rem] font-mono-num text-neutral-700">
                  <span>0.40 very unfair</span>
                  <span className="font-bold">0.80 line</span>
                  <span>1.00 equal</span>
                </div>
                <p className="text-[0.6875rem] font-sans text-neutral-800 text-center">
                  Drag the needle: you're predicting it will{' '}
                  <span className="font-bold">{guess >= 0.8 ? 'PASS' : 'FAIL'}</span>.
                </p>
                <button
                  onClick={handleRunAudit}
                  className="w-full py-2.5 bg-neutral-900 hover:bg-neutral-800 text-amber-300 font-typewriter text-xs font-bold rounded flex items-center justify-center gap-1.5 shadow cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  <span>Run the Audit on {n} Applicants</span>
                </button>
              </div>
            )}

            {phase === 'running' && (
              <p className="mt-3 text-xs font-typewriter text-neutral-800 text-center animate-pulse">
                Stamping {n} applications…
              </p>
            )}

            {phase === 'revealed' && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.9 }}
                className="mt-3 space-y-2"
              >
                <div className={`text-[0.6875rem] font-mono-num font-bold text-center ${report.disparateImpactPassed ? 'text-emerald-900' : 'text-red-900'}`}>
                  {report.disparateImpactPassed ? `Passes the 0.80 line by ${diGap.toFixed(2)}` : `Short of the 0.80 line by ${diGap.toFixed(2)}`}
                </div>
                {!isSolved && (
                  <p className="text-[0.6875rem] font-sans text-neutral-800 text-center italic">{guessFeedback}</p>
                )}
              </motion.div>
            )}
          </div>

          {/* The 405 applicants, one square each */}
          <div className="lg:col-span-2 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <ApplicantGrid title="Group A (Majority West)" subtitle={applicant.group === 'Group A' ? `${firstName}'s group` : 'Comparison group'} stats={groups.A} phase={phase} color="teal" />
              <ApplicantGrid title="Group B (Majority East)" subtitle={applicant.group === 'Group B' ? `${firstName}'s group` : 'Comparison group'} stats={groups.B} phase={phase} color="rose" />
            </div>
            <div className="flex flex-wrap items-center gap-4 text-[0.6875rem] font-mono-num text-neutral-400">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-[2px] bg-teal-500" /> approved</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-[2px] bg-rose-600" /> rejected</span>
              <span>Each square is one test applicant.</span>
              {subjectInTest && <span className="text-amber-300">The ringed square is {firstName}.</span>}
            </div>
            {phase === 'revealed' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 1.1 }}
                className={`p-3 rounded border text-xs font-mono-num ${report.disparateImpactPassed ? 'bg-emerald-950/20 border-emerald-800/50 text-emerald-200' : 'bg-red-950/20 border-red-800/50 text-red-200'}`}
              >
                {report.disparateImpactPassed
                  ? `Across ${n} test applicants the approval rates sit within the four-fifths rule, so ${firstName}'s denial is not evidence of a group-wide pattern on its own.`
                  : `${groups.B.approved} of ${groups.B.n} Group B applicants were approved, against ${groups.A.approved} of ${groups.A.n} in Group A. Group B is approved at only ${(di * 100).toFixed(0)}% of Group A's rate: ${firstName}'s denial is part of a pattern.`}
              </motion.div>
            )}
          </div>
        </div>
      </div>

      {/* STEP 2: CROSS-EXAMINATION */}
      {phase !== 'revealed' ? (
        <div className="p-5 rounded-xl border-2 border-dashed border-neutral-800 bg-[#15161a] flex items-center gap-3 text-neutral-500">
          <Lock className="w-5 h-5" />
          <span className="font-typewriter text-sm">Step 2 — Cross-examination: run the audit to unlock.</span>
        </div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.3 }}
          className="p-5 bg-gradient-to-br from-[#1a1c23] to-[#14151a] border-2 border-red-800/60 rounded-xl shadow-2xl space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 pb-3">
            <div>
              <span className="font-typewriter text-[0.6875rem] font-bold text-red-400 uppercase tracking-widest block">
                Step 2 — Cross-examination
              </span>
              <h3 className="font-typewriter text-base font-bold text-neutral-100">
                The bank's lawyer objects. Which exhibit destroys the excuse?
              </h3>
            </div>
            {solvedHere && (
              <div className="flex items-center gap-1.5 px-3 py-1 bg-emerald-950/70 border border-emerald-600 rounded text-emerald-300 font-typewriter text-xs font-bold">
                <Award className="w-4 h-4 text-amber-400" />
                <span>BADGE #2 WON & PINNED</span>
              </div>
            )}
          </div>

          {/* Counsel's objection */}
          <div className="manila-card p-4 rounded-md border-2 border-[#DECFA5] flex gap-3 items-start shadow-lg">
            <Gavel className="w-6 h-6 text-red-800 shrink-0 mt-0.5" />
            <div>
              <span className="font-typewriter text-[0.6875rem] font-bold text-red-900 uppercase tracking-widest block">
                TrustBank Counsel — Objection
              </span>
              <p className="font-typewriter text-sm text-neutral-900 italic leading-relaxed mt-1">
                "A {di.toFixed(2)} ratio proves nothing. Group B simply has fewer creditworthy applicants. Our model is rejecting risk, not people."
              </p>
            </div>
          </div>

          {/* Exhibits */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {exhibits.map(ex => {
              const opened = tried.includes(ex.id);
              const tone = exhibitVerdict[ex.id].tone;
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => handlePickExhibit(ex.id)}
                  disabled={solvedHere}
                  className={`text-left p-3 rounded-lg border-2 transition-all flex flex-col gap-2 ${
                    opened
                      ? tone === 'win'
                        ? 'bg-emerald-950/40 border-emerald-500 ring-2 ring-emerald-500/30'
                        : tone === 'close'
                        ? 'bg-amber-950/30 border-amber-700/70'
                        : 'bg-neutral-900 border-neutral-700 opacity-80'
                      : 'bg-[#181920] border-neutral-800 hover:border-amber-600/70 hover:bg-[#1f212a] cursor-pointer'
                  } ${solvedHere && !opened ? 'opacity-60' : ''}`}
                >
                  <span className="flex items-center gap-1.5 font-typewriter text-xs font-bold text-amber-300">
                    <FolderOpen className="w-4 h-4" />
                    {ex.label}
                  </span>
                  <span className="text-[0.6875rem] text-neutral-400 font-sans">{ex.teaser}</span>
                  {opened && (
                    <motion.span
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="text-xs font-mono-num font-bold text-neutral-100"
                    >
                      {ex.reveal}
                    </motion.span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Verdict on the latest exhibit */}
          <AnimatePresence mode="wait">
            {verdict && (
              <motion.div
                key={lastPick}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className={`p-3.5 rounded-lg border text-xs flex items-start gap-3 ${
                  verdict.tone === 'win'
                    ? 'bg-emerald-950/30 border-emerald-700/80 text-emerald-200'
                    : verdict.tone === 'close'
                    ? 'bg-amber-950/30 border-amber-700/80 text-amber-100'
                    : 'bg-rose-950/30 border-rose-800/80 text-rose-200'
                }`}
              >
                {verdict.tone === 'win' ? (
                  <Award className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                )}
                <div>
                  <span className="font-typewriter font-bold block mb-0.5">{verdict.title}</span>
                  <p className="font-sans leading-relaxed text-neutral-200">{verdict.text}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* The winning evidence, drawn */}
          {solvedHere && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="grid grid-cols-1 md:grid-cols-2 gap-4"
            >
              {[
                { title: 'Repaid their loan (ground truth)', a: groups.A.repaidRate, b: groups.B.repaidRate },
                { title: 'Approved, among those who repaid', a: report.groupATPR, b: report.groupBTPR },
              ].map(row => (
                <div key={row.title} className="p-4 bg-[#14151a] border border-neutral-800 rounded-lg space-y-2">
                  <span className="font-typewriter text-xs font-bold text-neutral-200 block">{row.title}</span>
                  {[
                    { label: 'Group A', v: row.a, bar: 'bg-emerald-500' },
                    { label: 'Group B', v: row.b, bar: 'bg-rose-500' },
                  ].map(g => (
                    <div key={g.label} className="flex items-center gap-2 text-xs font-mono-num">
                      <span className="w-16 text-neutral-400">{g.label}</span>
                      <div className="flex-1 bg-neutral-800 h-3 rounded overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${g.v * 100}%` }}
                          transition={{ duration: 0.9, ease: 'easeOut' }}
                          className={`h-full ${g.bar}`}
                        />
                      </div>
                      <span className="w-14 text-right font-bold text-neutral-100">{pct(g.v)}</span>
                    </div>
                  ))}
                </div>
              ))}
            </motion.div>
          )}
        </motion.div>
      )}

      {/* STEP 3: FULL LEDGER, unlocked after the cross-examination */}
      {solvedHere && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="space-y-4">
          <div className="flex items-center gap-2 border-b border-amber-900/40 pb-2">
            <Scale className="w-4 h-4 text-amber-400" />
            <h4 className="font-typewriter text-sm font-bold uppercase tracking-wider text-amber-200">
              The full forensic ledger
            </h4>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { name: 'Group A (Majority West)', rate: report.groupAApprovalRate, tpr: report.groupATPR, fpr: report.groupAFPR, ppv: report.groupAPrecision, accent: 'text-emerald-400' },
              { name: 'Group B (Majority East)', rate: report.groupBApprovalRate, tpr: report.groupBTPR, fpr: report.groupBFPR, ppv: report.groupBPrecision, accent: 'text-rose-400' },
            ].map(g => (
              <div key={g.name} className="p-4 bg-[#1a1b22] border border-neutral-700 rounded-lg font-mono-num text-xs space-y-2">
                <div className="flex justify-between items-center border-b border-neutral-800 pb-2">
                  <span className="font-typewriter font-bold text-neutral-200 text-sm">{g.name}</span>
                  <span className={`font-bold text-sm ${g.accent}`}>{pct(g.rate)} approved</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400"><TermsTooltip term="true positive rate" /> (TPR):</span>
                  <span className="font-bold text-neutral-200">{pct(g.tpr)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400"><TermsTooltip term="false positive rate" /> (FPR):</span>
                  <span className="font-bold text-neutral-200">{pct(g.fpr)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">Precision (PPV):</span>
                  <span className="font-bold text-neutral-200">{pct(g.ppv)}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 bg-[#14151a] border border-neutral-800 rounded-lg flex items-start gap-3">
              <div className={`p-1.5 rounded ${report.equalOpportunityPassed ? 'bg-teal-900/40 text-teal-400' : 'bg-rose-900/40 text-rose-400'}`}>
                {report.equalOpportunityPassed ? <CheckCircle className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
              </div>
              <div className="text-xs">
                <span className="font-typewriter font-bold text-neutral-200 block">
                  <TermsTooltip term="equal opportunity" /> Gap
                </span>
                <p className="text-neutral-400 mt-1 font-mono-num">
                  TPR Difference: <span className={`font-bold ${report.equalOpportunityPassed ? 'text-teal-400' : 'text-rose-400'}`}>{report.equalOpportunityDiff >= 0 ? '+' : '-'}{eodPoints.toFixed(1)} pts</span>
                </p>
                <p className="text-[0.6875rem] text-neutral-500 font-sans mt-0.5">
                  {report.equalOpportunityPassed
                    ? `Among people who actually repaid, the groups were approved at similar rates (within the 8-point tolerance).`
                    : `Among people who actually repaid, ${lowerTprGroup} was approved ${eodPoints.toFixed(1)} points less often than ${higherTprGroup}.`}
                </p>
              </div>
            </div>

            <div className="p-4 bg-[#14151a] border border-neutral-800 rounded-lg flex items-start gap-3">
              <div className={`p-1.5 rounded ${spdPassed ? 'bg-teal-900/40 text-teal-400' : 'bg-rose-900/40 text-rose-400'}`}>
                {spdPassed ? <CheckCircle className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
              </div>
              <div className="text-xs">
                <span className="font-typewriter font-bold text-neutral-200 block">
                  <TermsTooltip term="statistical parity" /> Gap
                </span>
                <p className="text-neutral-400 mt-1 font-mono-num">
                  Approval Rate Gap: <span className={`font-bold ${spdPassed ? 'text-teal-400' : 'text-rose-400'}`}>{report.statisticalParityDiff >= 0 ? '+' : '-'}{spdPoints.toFixed(1)} pts</span>
                </p>
                <p className="text-[0.6875rem] text-neutral-500 font-sans mt-0.5">
                  {spdPassed
                    ? 'Approval rates are within the 10-point tolerance.'
                    : `A ${spdPoints.toFixed(1)}-point gap in approval rates (tolerance: 10 points).`}
                </p>
              </div>
            </div>
          </div>

          <div className="p-4 bg-amber-950/20 border border-amber-900/50 rounded-lg flex items-start gap-3">
            <Info className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs font-sans text-neutral-300">
              <span className="font-typewriter font-bold text-amber-300 uppercase tracking-wide block">
                Investigator's Theory: <TermsTooltip term="impossibility theorem" />
              </span>
              <p className="mt-1 leading-relaxed">
                In 2016, Kleinberg, Mullainathan and Raghavan (and, separately, Chouldechova) proved that when two groups have different base rates, a risk score <span className="font-bold text-amber-200">cannot be calibrated for both groups and also give them equal error rates</span>, except in trivial cases. Fairness metrics can conflict, so any fix we choose in Case 4 is an intentional ethical trade-off.
              </p>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
};
