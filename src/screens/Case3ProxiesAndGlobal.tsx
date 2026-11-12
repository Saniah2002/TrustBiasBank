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
import { ExplainerBox } from '../components/ExplainerBox';
import { TermsTooltip } from '../components/TermsTooltip';

interface Case3ProxiesAndGlobalProps {
  applicant: Applicant;
  maria: Applicant;
  model: TrustScoreModel;
  testSet: Applicant[];
  onSolveCase3: () => void;
  isSolved: boolean;
  onProceedToCase4: () => void;
}

export const Case3ProxiesAndGlobal: React.FC<Case3ProxiesAndGlobalProps> = ({
  applicant,
  maria,
  model,
  testSet,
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

  // Compute the 4 hypothesis experiments for the chosen applicant live
  const hypothesisExperiments: HypothesisExperiment[] = useMemo(() => {
    return getHypothesisExperiments(applicant, model);
  }, [applicant, model]);

  const handleTestExperiment = (exp: HypothesisExperiment) => {
    sound.playTypewriter();
    setTestedHypotheses(prev => ({ ...prev, [exp.id]: true }));
    setActiveExperiment(exp);

    setTimeout(() => {
      if (exp.isTrueSmokingGun || exp.flipped) {
        sound.playStamp();
        sound.playBadgeChime();
        onSolveCase3();
      } else {
        sound.playPaperRustle();
      }
    }, 400);
  };

  const isZipInvestigation = applicant.primaryRejectionCause === 'zip_code' || applicant.id === maria.id;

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
            <span className="font-mono-num text-[10px] text-neutral-600">
              FROM: Office of General Counsel
            </span>
          </div>

          <p className="font-typewriter text-xs text-neutral-800 leading-relaxed italic mb-4">
            "TrustScore AI is mathematically incapable of demographic discrimination. The training dataset completely omitted all race, demographic, and protected group tags. The algorithm evaluates pure merit."
          </p>

          <div className="p-3 bg-red-900/15 border border-red-800/40 rounded text-[11px] font-mono-num text-red-950">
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
                80% Proxy Correlation
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 my-2 text-xs font-mono-num">
              <div className="p-3 bg-[#131418] rounded border border-neutral-700">
                <span className="text-neutral-400 block text-[11px]">
                  East District (60601-60604):
                </span>
                <span className="text-rose-400 font-bold text-base block my-1">
                  80% Group B / 20% Group A
                </span>
                <p className="text-neutral-400 text-[11px] font-sans">
                  Historically redlined postal zones.
                </p>
              </div>

              <div className="p-3 bg-[#131418] rounded border border-neutral-700">
                <span className="text-neutral-400 block text-[11px]">
                  West District (60605-60608):
                </span>
                <span className="text-teal-400 font-bold text-base block my-1">
                  80% Group A / 20% Group B
                </span>
                <p className="text-neutral-400 text-[11px] font-sans">
                  Affluent expansion corridors.
                </p>
              </div>
            </div>
          </div>

          <p className="text-xs text-neutral-300 font-sans mt-3 border-t border-neutral-800 pt-2">
            The AI never needed to see "Group". By assigning an automatic penalty to East District zip codes, it effectively reconstructed the historical bias with 80% fidelity.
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
              Test 4 Hypotheses: What minimal change flips {applicant.name}'s decision?
            </h3>
            <p className="text-xs font-mono-num text-neutral-400">
              Original Application Score: <span className="text-rose-400 font-bold">{model.predict(applicant).score.toFixed(2)}</span> (Below 0.50 Threshold)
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

        {/* 4 Interactive Hypothesis Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {hypothesisExperiments.map((exp) => {
            const hasBeenTested = !!testedHypotheses[exp.id];
            const isSmokingGun = exp.isTrueSmokingGun || exp.flipped;
            const delta = exp.newScore - exp.originalScore;

            return (
              <div
                key={exp.id}
                className={`p-4 rounded-lg border-2 transition-all flex flex-col justify-between ${
                  hasBeenTested
                    ? isSmokingGun
                      ? 'bg-emerald-950/30 border-emerald-500 ring-2 ring-emerald-500/40 shadow-xl'
                      : 'bg-neutral-900 border-neutral-700 opacity-90'
                    : 'bg-[#181a20] border-neutral-800 hover:border-neutral-600'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono-num text-[10px] font-bold text-amber-400 uppercase tracking-wider">
                      {exp.label}
                    </span>
                    {hasBeenTested && (
                      <span className={`stamp text-[10px] px-1.5 py-0.5 ${
                        exp.flipped ? 'stamp-approved' : 'stamp-rejected'
                      }`}>
                        {exp.flipped ? 'APPROVED' : 'REJECTED'}
                      </span>
                    )}
                  </div>

                  <h4 className="font-typewriter text-xs font-bold text-neutral-200 mb-1.5">
                    {exp.actionText}
                  </h4>
                  <p className="text-[11px] font-mono-num text-neutral-400 mb-3">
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
                      <div className="text-[10px] font-sans text-neutral-300 italic">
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
                    <span className="text-emerald-400 font-bold">DECISION FLIPPED TO APPROVED: </span>
                    {activeExperiment.analysisText} This counterfactual isolates the exact tipping point of the model.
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
              <span className="text-[11px] font-mono-num text-neutral-400">
                Model accuracy drop across all 2,000 cases when feature is shuffled
              </span>
            </div>
          </div>

          <div className="space-y-3">
            {importanceList.map((item) => {
              const isFatal = item.feature === applicant.primaryRejectionCause;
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
            <span className="text-[11px] font-mono-num text-neutral-400">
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
              <p className="text-[11px] text-neutral-400 font-sans mt-2">
                Notice the stark geographical cliff: All East District zips (60601–60604) suffer a ~20% suppression in approval probability.
              </p>
            </div>
          ) : (
            <div className="space-y-3 font-mono-num text-xs">
              <div className="text-xs text-neutral-400 mb-1">
                Credit Score Marginal Curve (500 to 820):
              </div>
              <div className="space-y-2">
                {creditPdp.map((pt) => (
                  <div key={pt.creditScore} className="flex items-center gap-2">
                    <span className="w-12 text-neutral-400 font-bold">{pt.creditScore}</span>
                    <div className="flex-1 bg-neutral-800 h-3 rounded-full overflow-hidden relative">
                      <div
                        className="bg-amber-400 h-full rounded transition-all"
                        style={{ width: `${pt.averageScore * 100}%` }}
                      />
                    </div>
                    <span className="w-12 text-right font-bold text-neutral-200">
                      {(pt.averageScore * 100).toFixed(0)}%
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-neutral-400 font-sans mt-2">
                Approval rate scales monotonically with credit score, confirming the financial core works correctly outside the zip code penalty.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
