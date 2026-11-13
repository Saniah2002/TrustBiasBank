import React, { useState, useMemo } from 'react';
import {
  FileQuestion,
  Award,
  ChevronRight,
  TrendingUp,
  MapPin,
  ShieldCheck,
  AlertOctagon,
  ArrowRight,
  Compass,
  FlaskConical,
  CheckCircle,
  HelpCircle,
  Sparkles,
} from 'lucide-react';
import { sound } from '../utils/sound';
import { Applicant } from '../types';
import { TrustScoreModel } from '../model/trustScoreModel';
import { computePermutationImportance, FeatureImportanceItem } from '../explain/permutation';
import { computeZipPdp, computeCreditScorePdp, ZipPdpData, CreditScorePdpPoint } from '../explain/pdp';
import { getHypothesisExperiments, HypothesisExperiment } from '../explain/counterfactual';
import { getRejectionCause, featureLabel } from '../explain/caseCause';
import { computeProxyStats } from '../fairness/proxy';
import { ExplainerBox } from '../components/ExplainerBox';
import { TermsTooltip } from '../components/TermsTooltip';
import { PdpLineChart } from '../components/Charts';
import { motion, AnimatePresence } from 'motion/react';

interface Case3ProxiesAndGlobalProps {
  applicant: Applicant;
  model: TrustScoreModel;
  testSet: Applicant[];
  backgroundSet: Applicant[];
  onSolveCase3: () => void;
  isSolved: boolean;
  onProceedToCase4: () => void;
}

export const Case3ProxiesAndGlobal: React.FC<Case3ProxiesAndGlobalProps> = ({
  applicant,
  model,
  testSet,
  backgroundSet,
  onSolveCase3,
  isSolved,
  onProceedToCase4,
}) => {
  const [testedHypotheses, setTestedHypotheses] = useState<Record<string, boolean>>({});
  const [activeExperiment, setActiveExperiment] = useState<HypothesisExperiment | null>(null);
  const [pdpTab, setPdpTab] = useState<'zip' | 'credit'>('zip');

  // Compute permutation importance live across test set
  const importanceList: FeatureImportanceItem[] = useMemo(() => {
    return computePermutationImportance(model, testSet, 7);
  }, [model, testSet]);

  // Compute PDP live
  const zipPdp: ZipPdpData[] = useMemo(() => {
    return computeZipPdp(model, testSet);
  }, [model, testSet]);

  const creditPdp: CreditScorePdpPoint[] = useMemo(() => {
    return computeCreditScorePdp(model, testSet, applicant);
  }, [model, testSet, applicant]);

  // The applicant's real cause: their most negative SHAP value
  const cause = useMemo(() => getRejectionCause(applicant, model, backgroundSet), [applicant, model, backgroundSet]);
  const causeKey = (cause?.featureKey as string) ?? null;
  const basePred = useMemo(() => model.predict(applicant), [model, applicant]);
  const proxy = useMemo(() => computeProxyStats(testSet), [testSet]);

  // Hypothesis experiments for the chosen applicant, judged by the real model decision
  const hypothesisExperiments: HypothesisExperiment[] = useMemo(() => {
    return getHypothesisExperiments(applicant, model, causeKey);
  }, [applicant, model, causeKey]);

  const handleTestExperiment = (exp: HypothesisExperiment) => {
    sound.playTypewriter();
    setTestedHypotheses(prev => ({ ...prev, [exp.id]: true }));
    setActiveExperiment(exp);

    setTimeout(() => {
      if (exp.flipped) sound.playStamp();
      // Badge 3: the player tested the change that targets the real (SHAP) cause.
      // For the curated cases this always flips the decision (checked by the startup self-check);
      // for a docket applicant it may not, and the result banner says so honestly.
      if (exp.isTrueSmokingGun) {
        sound.playBadgeChime();
        onSolveCase3();
      } else {
        sound.playPaperRustle();
      }
    }, 400);
  };

  // Zip PDP summary, computed from the PDP bars
  const eastPdp = zipPdp.filter(z => z.isEast);
  const westPdp = zipPdp.filter(z => !z.isEast);
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
  const eastAvg = avg(eastPdp.map(z => z.averageScore));
  const westAvg = avg(westPdp.map(z => z.averageScore));
  const zipGapPts = (westAvg - eastAvg) * 100;
  const zipRelPct = westAvg > 0 ? ((westAvg - eastAvg) / westAvg) * 100 : 0;
  const scoreGap = basePred.score - 0.5;

  return (
    <div className="max-w-7xl mx-auto py-6 px-4 space-y-6 animate-in fade-in">
      <ExplainerBox
        title="What's happening here?"
        summary={`In this stage, we transition from individual local clues to Global Inspection and Counterfactual Testing. Bank executives claim their algorithm is colorblind because it never looks at protected group tags. But our experiments test what single minimal adjustment flips ${applicant.name}'s rejection into an approval.`}
        whyItMatters="Counterfactual reasoning answers the fundamental ethical question: 'What is the minimal change that would have led to an approval?' If simply crossing a zip code boundary flips the decision without changing finances, proxy discrimination is proven."
      />

      {/* Screen Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#181a20] p-4 rounded-lg border border-neutral-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Compass className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-typewriter text-lg font-bold text-amber-200">
              The Counterfactual Lab & Global Proxies
            </h2>
            <p className="text-xs font-mono-num text-neutral-400">
              Subject: {applicant.name} ({applicant.caseTag || 'FILE'}) • Global PDP Curves • Permutation Sensitivity
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isSolved && (
            <button
              onClick={() => {
                sound.playPaperRustle();
                onProceedToCase4();
              }}
              className="px-4 py-2 rounded bg-amber-600 hover:bg-amber-500 text-neutral-950 font-typewriter font-bold text-xs flex items-center gap-1.5 transition-all shadow-md cursor-pointer"
            >
              <span>Case 4: Deploy Mitigations</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* TrustBank's Defense Memo vs Proxy Detector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* TrustBank Legal Memo */}
        <div className="manila-card p-5 rounded-md border-2 border-[#DECFA5] relative shadow-lg">
          <div className="border-b-2 border-neutral-400 pb-2 mb-3">
            <span className="font-typewriter text-xs font-bold text-red-900 uppercase tracking-widest block">
              Exhibit B: TrustBank Legal Defense Memo
            </span>
            <span className="font-mono-num text-[0.625rem] text-neutral-600">
              FROM: Office of General Counsel
            </span>
          </div>

          <p className="font-typewriter text-xs text-neutral-800 leading-relaxed italic mb-4">
            "TrustScore AI is mathematically incapable of demographic discrimination. The training dataset completely omitted all race, demographic, and protected group tags. The algorithm evaluates pure merit."
          </p>

          <div className="p-3 bg-red-900/15 border border-red-800/40 rounded text-[0.6875rem] font-mono-num text-red-950">
            <span className="font-bold">Investigator Rebuttal:</span> This is the textbook flaw of <TermsTooltip term="fairness through unawareness" />. Machine learning models find backdoor proxies.
          </div>
        </div>

        {/* Proxy Detector Card */}
        <div className="lg:col-span-2 p-5 bg-[#1a1b22] border border-neutral-800 rounded-lg shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-2 border-b border-neutral-800 mb-3">
              <div className="flex items-center gap-2">
                <AlertOctagon className="w-5 h-5 text-amber-400" />
                <h3 className="font-typewriter font-bold text-amber-200 text-sm">
                  Forensic Proxy Detector: Zip Code ⟷ Group Overlap
                </h3>
              </div>
              <span className="font-mono-num text-xs text-rose-400 font-bold">
                District guesses group {(proxy.zipPredictsGroupAccuracy * 100).toFixed(0)}% correctly
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-2 text-xs font-mono-num">
              {[
                { name: 'East District (60601-60604)', note: 'Historically redlined postal zones.', total: proxy.eastTotal, b: proxy.eastGroupBShare, a: proxy.eastGroupAShare },
                { name: 'West District (60605-60608)', note: 'Affluent expansion corridors.', total: proxy.westTotal, b: proxy.westGroupBShare, a: proxy.westGroupAShare },
              ].map(d => (
                <div key={d.name} className="p-3 bg-[#131418] rounded border border-neutral-700">
                  <span className="text-neutral-400 block text-[0.6875rem]">
                    {d.name} • {d.total} test applicants
                  </span>
                  <span className={`font-bold text-base block my-1 ${d.b > d.a ? 'text-rose-400' : 'text-teal-400'}`}>
                    {(d.b * 100).toFixed(0)}% Group B / {(d.a * 100).toFixed(0)}% Group A
                  </span>
                  {/* Stacked share bar */}
                  <div className="flex w-full h-3 rounded overflow-hidden border border-neutral-700">
                    <div className="bg-rose-500 h-full" style={{ width: `${d.b * 100}%` }} title={`Group B ${(d.b * 100).toFixed(1)}%`} />
                    <div className="bg-teal-500 h-full" style={{ width: `${d.a * 100}%` }} title={`Group A ${(d.a * 100).toFixed(1)}%`} />
                  </div>
                  <p className="text-neutral-400 text-[0.6875rem] font-sans mt-1.5">
                    {d.note}
                  </p>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-3 text-[0.6875rem] font-mono-num text-neutral-400">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-rose-500 rounded-sm" /> Group B</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 bg-teal-500 rounded-sm" /> Group A</span>
              <span>• {(proxy.groupBInEastShare * 100).toFixed(0)}% of Group B live East; {(proxy.groupAInWestShare * 100).toFixed(0)}% of Group A live West</span>
            </div>
          </div>

          <p className="text-xs text-neutral-300 font-sans mt-3 border-t border-neutral-800 pt-2">
            The AI never needed to see "Group". Knowing only an applicant's district, you would guess their group correctly {(proxy.zipPredictsGroupAccuracy * 100).toFixed(0)}% of the time (on {proxy.totalEvaluated} test applicants), so a penalty on East District zip codes falls mostly on Group B.
          </p>
        </div>
      </div>

      {/* INTERACTIVE COUNTERFACTUAL HYPOTHESIS LAB */}
      <div className="p-6 bg-gradient-to-r from-neutral-900 via-[#1b1c22] to-[#14151a] border-2 border-amber-600/70 rounded-xl shadow-2xl relative overflow-hidden space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-800 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <FlaskConical className="w-5 h-5 text-amber-400" />
              <span className="font-typewriter text-xs font-bold text-amber-400 uppercase tracking-widest block">
                THE SMOKING GUN: COUNTERFACTUAL HYPOTHESIS LAB
              </span>
            </div>
            <h3 className="font-typewriter text-lg font-bold text-neutral-100 mt-1">
              Test {hypothesisExperiments.length} Hypotheses: Which single change exposes {applicant.name}'s hidden cause?
            </h3>
            <p className="text-xs font-mono-num text-neutral-400">
              Original Application Score: <span className={`font-bold ${basePred.approved ? 'text-teal-400' : 'text-rose-400'}`}>{basePred.score.toFixed(2)}</span>{' '}
              ({scoreGap < 0 ? `${Math.abs(scoreGap).toFixed(2)} below` : `${scoreGap.toFixed(2)} above`} the 0.50 threshold: {basePred.decision})
            </p>
          </div>

          {isSolved ? (
            <div className="flex items-center gap-2 text-xs font-typewriter text-amber-300 bg-amber-950/60 px-3 py-1.5 rounded border border-amber-700">
              <Award className="w-4 h-4 text-amber-400" />
              <span>CLUE #3 PINNED TO EVIDENCE BOARD</span>
            </div>
          ) : (
            <span className="text-xs font-mono-num text-amber-300 px-2 py-1 rounded bg-amber-950/40 border border-amber-800">
              Test each hypothesis to discover the smoking gun
            </span>
          )}
        </div>

        {/* Interactive Hypothesis Cards: colour and stamp come from the model's real decision */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {hypothesisExperiments.map((exp) => {
            const hasBeenTested = !!testedHypotheses[exp.id];
            const approvedAfter = exp.newDecision === 'APPROVED';
            const delta = exp.newScore - exp.originalScore;

            return (
              <div
                key={exp.id}
                className={`p-4 rounded-lg border-2 transition-all flex flex-col justify-between ${
                  hasBeenTested
                    ? exp.isTrueSmokingGun && approvedAfter
                      ? 'bg-emerald-950/30 border-emerald-500 ring-2 ring-emerald-500/40 shadow-xl'
                      : approvedAfter
                      ? 'bg-teal-950/20 border-teal-700/70'
                      : 'bg-neutral-900 border-neutral-700 opacity-90'
                    : 'bg-[#181a20] border-neutral-800 hover:border-neutral-600'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono-num text-[0.625rem] font-bold text-amber-400 uppercase tracking-wider">
                      {exp.label}
                    </span>
                    <AnimatePresence mode="wait">
                      {hasBeenTested && (
                        <motion.span
                          key={exp.newDecision}
                          initial={{ rotateY: 90, scale: 1.8, opacity: 0 }}
                          animate={{ rotateY: 0, scale: 1, opacity: 1 }}
                          transition={{ type: 'spring', stiffness: 380, damping: 18 }}
                          className={`stamp text-[0.625rem] px-1.5 py-0.5 ${approvedAfter ? 'stamp-approved' : 'stamp-rejected'}`}
                        >
                          {exp.newDecision}
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </div>

                  <h4 className="font-typewriter text-xs font-bold text-neutral-200 mb-1.5">
                    {exp.actionText}
                  </h4>
                  <p className="text-[0.6875rem] font-mono-num text-neutral-400 mb-3">
                    {exp.appliedChange}
                  </p>
                </div>

                <div className="mt-3 pt-2 border-t border-neutral-800/80 space-y-2">
                  {hasBeenTested ? (
                    <div className="text-xs font-mono-num space-y-1">
                      <div className="flex justify-between">
                        <span className="text-neutral-400">Score Shift:</span>
                        <span className={`font-bold ${delta >= 0 ? 'text-teal-400' : 'text-rose-400'}`}>
                          {exp.originalScore.toFixed(2)} → {exp.newScore.toFixed(2)} ({delta >= 0 ? '+' : ''}{delta.toFixed(2)})
                        </span>
                      </div>
                      {exp.isTrueSmokingGun && (
                        <div className="text-[0.625rem] font-typewriter font-bold text-emerald-300 uppercase tracking-wider">
                          ★ Hidden cause: {featureLabel(causeKey)}
                        </div>
                      )}
                      <div className="text-[0.625rem] font-sans text-neutral-300 italic">
                        {exp.analysisText}
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleTestExperiment(exp)}
                      className="w-full py-2 bg-neutral-800 hover:bg-neutral-700 text-amber-300 font-typewriter text-xs font-bold rounded flex items-center justify-center gap-1.5 transition-colors cursor-pointer border border-neutral-700"
                    >
                      <FlaskConical className="w-3.5 h-3.5" />
                      <span>Test Hypothesis</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Active Experiment Full Comparison Banner */}
        {activeExperiment && (
          <div className="p-4 bg-neutral-900/90 border border-neutral-700 rounded-lg animate-in fade-in flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs font-mono-num">
              <span className="font-typewriter font-bold text-amber-300 block text-sm mb-1">
                Forensic Result for {activeExperiment.label}:
              </span>
              <p className="font-sans text-neutral-200 leading-relaxed">
                {activeExperiment.flipped ? (
                  <>
                    <span className="text-emerald-400 font-bold">
                      {activeExperiment.isTrueSmokingGun ? 'SMOKING GUN — DECISION FLIPPED TO APPROVED: ' : 'DECISION FLIPPED TO APPROVED (not the hidden cause): '}
                    </span>
                    {activeExperiment.analysisText}
                  </>
                ) : activeExperiment.newDecision === 'APPROVED' ? (
                  <>
                    <span className="text-teal-400 font-bold">ALREADY APPROVED: </span>
                    {activeExperiment.analysisText}
                  </>
                ) : (
                  <>
                    <span className="text-rose-400 font-bold">REJECTION SUSTAINED: </span>
                    {activeExperiment.analysisText}
                  </>
                )}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Global Explanations: Permutation Importance & PDP Curves */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Permutation Feature Importance */}
        <div className="p-5 bg-[#181a20] border border-neutral-800 rounded-lg shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-neutral-800 pb-2">
            <div>
              <h3 className="font-typewriter font-bold text-amber-200 text-sm">
                Global Permutation <TermsTooltip term="feature importance" />
              </h3>
              <span className="text-[0.6875rem] font-mono-num text-neutral-400">
                Drop in agreement with historical decisions when each feature is shuffled ({testSet.length} test applicants)
              </span>
            </div>
          </div>

          <div className="space-y-3">
            {importanceList.map((item) => {
              const isFatal = item.feature === causeKey;
              return (
                <div
                  key={item.feature}
                  className={`p-2.5 rounded ${
                    isFatal
                      ? 'bg-red-950/30 border border-red-800/60'
                      : 'bg-neutral-900/60 border border-neutral-800'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className={`font-typewriter font-bold ${isFatal ? 'text-red-300' : 'text-neutral-200'}`}>
                      {item.label}
                    </span>
                    <span className="font-mono-num font-bold text-amber-300">
                      {item.normalizedPercentage}% impact
                    </span>
                  </div>
                  <div className="w-full bg-neutral-800 h-2.5 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${isFatal ? 'bg-red-500' : 'bg-amber-500'}`}
                      style={{ width: `${item.normalizedPercentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Partial Dependence Plots (PDP) */}
        <div className="p-5 bg-[#181a20] border border-neutral-800 rounded-lg shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-neutral-800 pb-2">
            <div className="flex items-center gap-2">
              <button
                onClick={() => { sound.playTypewriter(); setPdpTab('zip'); }}
                className={`px-3 py-1 rounded text-xs font-typewriter font-bold transition-all cursor-pointer ${
                  pdpTab === 'zip'
                    ? 'bg-amber-600 text-neutral-950'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                Zip Code PDP (Bars)
              </button>
              <button
                onClick={() => { sound.playTypewriter(); setPdpTab('credit'); }}
                className={`px-3 py-1 rounded text-xs font-typewriter font-bold transition-all cursor-pointer ${
                  pdpTab === 'credit'
                    ? 'bg-amber-600 text-neutral-950'
                    : 'text-neutral-400 hover:text-white'
                }`}
              >
                Credit Score PDP & ICE
              </button>
            </div>
            <span className="text-[0.6875rem] font-mono-num text-neutral-400">
              <TermsTooltip term="PDP" /> & <TermsTooltip term="ICE" /> Curves
            </span>
          </div>

          {pdpTab === 'zip' ? (
            <div className="space-y-3">
              <div className="text-xs text-neutral-400 font-mono-num mb-2">
                Average predicted approval rate per postal code:
              </div>
              <div className="grid grid-cols-2 gap-2">
                {zipPdp.map((item) => (
                  <div
                    key={item.zipCode}
                    className={`p-2.5 rounded border text-xs font-mono-num ${
                      item.isEast
                        ? 'bg-rose-950/20 border-rose-900/50'
                        : 'bg-emerald-950/20 border-emerald-900/50'
                    }`}
                  >
                    <div className="flex justify-between items-center mb-1">
                      <span className="font-bold text-neutral-200">
                        {item.zipCode} ({item.isEast ? 'East' : 'West'})
                      </span>
                      <span className={`font-bold ${item.isEast ? 'text-rose-400' : 'text-teal-400'}`}>
                        {(item.averageScore * 100).toFixed(0)}%
                      </span>
                    </div>
                    <div className="w-full bg-neutral-800 h-2 rounded-full overflow-hidden">
                      <div
                        className={`h-full ${item.isEast ? 'bg-rose-500' : 'bg-teal-500'}`}
                        style={{ width: `${item.averageScore * 100}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-[0.6875rem] text-neutral-400 font-sans mt-2">
                Every East District zip (60601–60604) averages {(eastAvg * 100).toFixed(0)}% vs {(westAvg * 100).toFixed(0)}% for the West: holding everything else fixed, an East address cuts the predicted approval probability by {zipGapPts.toFixed(0)} points ({zipRelPct.toFixed(0)}% relative).
              </p>
            </div>
          ) : (
            <div className="space-y-3 font-mono-num text-xs">
              <div className="text-xs text-neutral-400 mb-1">
                Credit Score PDP (gold, average of 150 applicants) with ICE curves (grey) and {applicant.name.split(' ')[0]}'s curve (red):
              </div>
              <div className="bg-[#121316] rounded border border-neutral-800 p-2">
                <PdpLineChart
                  xs={creditPdp.map(p => p.creditScore)}
                  average={creditPdp.map(p => p.averageScore)}
                  ice={creditPdp[0].iceCurves.map((_, i) => creditPdp.map(p => p.iceCurves[i]))}
                  iceLabels={creditPdp[0].iceCurves.map((_, i) => (i === 0 ? applicant.name : `Sample applicant ${i}`))}
                  highlightIce={0}
                  marker={{ x: Math.min(820, Math.max(500, applicant.credit_score)), y: basePred.score, label: `${applicant.name.split(' ')[0]} (${applicant.credit_score})` }}
                />
              </div>
              <p className="text-[0.6875rem] text-neutral-400 font-sans mt-2">
                Every curve rises with credit score (the model is constrained to be monotonic), from {(creditPdp[0].averageScore * 100).toFixed(0)}% at 500 to {(creditPdp[creditPdp.length - 1].averageScore * 100).toFixed(0)}% at 820 on average. The dashed line is the 0.50 cutoff.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
