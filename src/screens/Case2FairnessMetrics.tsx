import React, { useMemo } from 'react';
import {
  Users,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Award,
  ChevronRight,
  Info,
  Scale,
} from 'lucide-react';
import { sound } from '../utils/sound';
import { Applicant } from '../types';
import { TrustScoreModel } from '../model/trustScoreModel';
import { evaluateFairness } from '../fairness/metrics';
import { ExplainerBox } from '../components/ExplainerBox';
import { TermsTooltip } from '../components/TermsTooltip';

interface Case2FairnessMetricsProps {
  applicant: Applicant;
  model: TrustScoreModel;
  testSet: Applicant[];
  onSolveCase2: () => void;
  isSolved: boolean;
  onProceedToCase3: () => void;
}

export const Case2FairnessMetrics: React.FC<Case2FairnessMetricsProps> = ({
  applicant,
  model,
  testSet,
  onSolveCase2,
  isSolved,
  onProceedToCase3,
}) => {
  const report = useMemo(() => {
    return evaluateFairness(model, testSet);
  }, [model, testSet]);

  const handlePinClue = () => {
    sound.playPushpin();
    sound.playBadgeChime();
    onSolveCase2();
  };

  // Needle angle for 80% meter (0 to 1.2 scale, mapped to -90deg to +90deg)
  const needleAngle = Math.min(90, Math.max(-90, (report.disparateImpact - 0.6) * 150));

  return (
    <div className="max-w-7xl mx-auto py-6 px-4 space-y-6 animate-in fade-in">
      <ExplainerBox
        title="What's happening here?"
        summary={`${applicant.name} was rejected, but is this just an isolated individual outcome or symptom of systemic bias? To find out, we evaluate TrustScore AI against the EEOC 80% Rule across all 2,000 historical bank applicants. Group B is approved only ~${(report.groupBApprovalRate * 100).toFixed(0)}% of the time compared to ~${(report.groupAApprovalRate * 100).toFixed(0)}% for Group A.`}
        whyItMatters="In US anti-discrimination law (EEOC), an algorithm that produces a disparate impact ratio below 0.80 (four-fifths) is considered prima facie evidence of adverse impact, even if unintentional."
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
              Sample Size: {report.totalEvaluated} Held-out Test Applicants • Threshold: 0.50
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {!isSolved ? (
            <button
              onClick={handlePinClue}
              className="px-4 py-2 bg-red-700 hover:bg-red-800 text-white font-typewriter text-xs font-bold rounded shadow flex items-center gap-1.5 transition-all hover:scale-102 cursor-pointer"
            >
              <Award className="w-4 h-4 text-amber-300" />
              <span>Record Findings & Pin Clue #2</span>
            </button>
          ) : (
            <div className="flex items-center gap-3">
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
            </div>
          )}
        </div>
      </div>

      {/* Big 80% Rule Meter & Impossibility Theorem */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: The 80% Rule Dial Card */}
        <div className="manila-card p-6 rounded-md border-2 border-[#DECFA5] flex flex-col justify-between shadow-xl">
          <div>
            <div className="flex items-center justify-between border-b border-neutral-400 pb-2 mb-4">
              <span className="font-typewriter text-xs font-bold text-neutral-800 uppercase tracking-wider">
                <TermsTooltip term="80% rule" /> (Four-Fifths) Gauge
              </span>
              <span className={`stamp text-[10px] px-1.5 py-0.5 font-bold ${
                report.disparateImpactPassed ? 'stamp-approved' : 'stamp-rejected'
              }`}>
                {report.disparateImpactPassed ? 'PASS' : 'FAIL'}
              </span>
            </div>

            {/* Dial Visualization */}
            <div className="flex flex-col items-center my-4">
              <div className="relative w-48 h-28 overflow-hidden flex items-end justify-center">
                {/* Arc Background */}
                <div className="w-48 h-48 rounded-full border-[14px] border-neutral-300 border-t-red-700 border-r-teal-600 rotate-[-45deg] relative" />
                {/* Needle */}
                <div
                  className="absolute bottom-0 w-1.5 h-20 bg-neutral-950 rounded-full origin-bottom transition-transform duration-700 shadow-md"
                  style={{ transform: `rotate(${needleAngle}deg)` }}
                />
                <div className="absolute bottom-0 w-5 h-5 rounded-full bg-neutral-900 border-2 border-neutral-300 z-10" />
              </div>

              {/* Reading Number */}
              <div className="mt-3 text-center">
                <div className="font-mono-num text-4xl font-black text-neutral-900">
                  {report.disparateImpact.toFixed(2)}
                </div>
                <div className="font-typewriter text-xs font-bold text-neutral-700">
                  Disparate Impact Ratio
                </div>
                <div className="text-[11px] font-mono-num text-red-900 font-bold mt-1">
                  Threshold: 0.80 Required (Deficit: -{(0.80 - report.disparateImpact).toFixed(2)})
                </div>
              </div>
            </div>

            <p className="text-xs text-neutral-800 font-sans leading-relaxed border-t border-neutral-300 pt-3">
              Formula: <span className="font-mono-num font-bold">Rate(Group B) ÷ Rate(Group A)</span>. Because {report.disparateImpact.toFixed(2)} is well below the legal minimum of 0.80, the model exhibits severe adverse impact.
            </p>
          </div>

          <div className="mt-4 p-2.5 bg-red-900/15 border border-red-800/40 rounded text-[11px] font-mono-num text-red-950">
            ⚠️ <span className="font-bold">Investigation Finding:</span> {applicant.name}'s denial highlights a broader reality. Across all 2,000 historical files, the model systematically suppresses Group B applicants.
          </div>
        </div>

        {/* Center & Right: Side-by-Side Group Cards */}
        <div className="lg:col-span-2 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Group A Card */}
            <div className="p-5 bg-[#1a1b22] border border-neutral-700 rounded-lg shadow-md">
              <div className="flex items-center justify-between pb-2 border-b border-neutral-800">
                <div>
                  <h4 className="font-typewriter font-bold text-neutral-200 text-sm">
                    Group A (Majority West)
                  </h4>
                  <span className="text-[11px] font-mono-num text-neutral-400">
                    Favored Demographic
                  </span>
                </div>
                <div className="w-3 h-3 rounded-full bg-teal-500 shadow-[0_0_8px_#2BB3A3]" />
              </div>

              <div className="mt-4 space-y-3 font-mono-num text-xs">
                <div>
                  <div className="flex justify-between text-neutral-300 mb-1">
                    <span>Approval Rate:</span>
                    <span className="font-bold text-emerald-400 text-sm">
                      {(report.groupAApprovalRate * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="w-full bg-neutral-800 h-2 rounded-full overflow-hidden">
                    <div className="bg-emerald-500 h-full" style={{ width: `${report.groupAApprovalRate * 100}%` }} />
                  </div>
                </div>

                <div className="pt-2 border-t border-neutral-800 flex justify-between">
                  <span className="text-neutral-400">
                    <TermsTooltip term="true positive rate" /> (TPR):
                  </span>
                  <span className="font-bold text-neutral-200">
                    {(report.groupATPR * 100).toFixed(1)}%
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-neutral-400">
                    <TermsTooltip term="false positive rate" /> (FPR):
                  </span>
                  <span className="font-bold text-neutral-200">
                    {(report.groupAFPR * 100).toFixed(1)}%
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-neutral-400">Precision (PPV):</span>
                  <span className="font-bold text-neutral-200">
                    {(report.groupAPrecision * 100).toFixed(1)}%
                  </span>
                </div>
              </div>
            </div>

            {/* Group B Card */}
            <div className="p-5 bg-[#1a1b22] border border-neutral-700 rounded-lg shadow-md">
              <div className="flex items-center justify-between pb-2 border-b border-neutral-800">
                <div>
                  <h4 className="font-typewriter font-bold text-neutral-200 text-sm">
                    Group B (Majority East)
                  </h4>
                  <span className="text-[11px] font-mono-num text-neutral-400">
                    Maria's Protected Cohort
                  </span>
                </div>
                <div className="w-3 h-3 rounded-full bg-rose-500 shadow-[0_0_8px_#C0392B]" />
              </div>

              <div className="mt-4 space-y-3 font-mono-num text-xs">
                <div>
                  <div className="flex justify-between text-neutral-300 mb-1">
                    <span>Approval Rate:</span>
                    <span className="font-bold text-rose-400 text-sm">
                      {(report.groupBApprovalRate * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="w-full bg-neutral-800 h-2 rounded-full overflow-hidden">
                    <div className="bg-rose-500 h-full" style={{ width: `${report.groupBApprovalRate * 100}%` }} />
                  </div>
                </div>

                <div className="pt-2 border-t border-neutral-800 flex justify-between">
                  <span className="text-neutral-400">
                    <TermsTooltip term="true positive rate" /> (TPR):
                  </span>
                  <span className="font-bold text-rose-300">
                    {(report.groupBTPR * 100).toFixed(1)}%
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-neutral-400">
                    <TermsTooltip term="false positive rate" /> (FPR):
                  </span>
                  <span className="font-bold text-neutral-200">
                    {(report.groupBFPR * 100).toFixed(1)}%
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-neutral-400">Precision (PPV):</span>
                  <span className="font-bold text-neutral-200">
                    {(report.groupBPrecision * 100).toFixed(1)}%
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Equal Opportunity & Statistical Parity Status Indicators */}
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
                  TPR Difference: <span className="font-bold text-rose-400">{(report.equalOpportunityDiff * 100).toFixed(1)}%</span>
                </p>
                <p className="text-[11px] text-neutral-500 font-sans mt-0.5">
                  Among people who <span className="underline">actually repaid</span>, Group B was still approved far less often.
                </p>
              </div>
            </div>

            <div className="p-4 bg-[#14151a] border border-neutral-800 rounded-lg flex items-start gap-3">
              <div className="p-1.5 rounded bg-rose-900/40 text-rose-400">
                <XCircle className="w-5 h-5" />
              </div>
              <div className="text-xs">
                <span className="font-typewriter font-bold text-neutral-200 block">
                  <TermsTooltip term="statistical parity" /> Gap
                </span>
                <p className="text-neutral-400 mt-1 font-mono-num">
                  Approval Rate Gap: <span className="font-bold text-rose-400">{(report.statisticalParityDiff * 100).toFixed(1)}%</span>
                </p>
                <p className="text-[11px] text-neutral-500 font-sans mt-0.5">
                  A massive 24 percentage-point gulf separates the two groups.
                </p>
              </div>
            </div>
          </div>

          {/* Impossibility Theorem Callout Box */}
          <div className="p-4 bg-amber-950/20 border border-amber-900/50 rounded-lg flex items-start gap-3">
            <Info className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs font-sans text-neutral-300">
              <span className="font-typewriter font-bold text-amber-300 uppercase tracking-wide block">
                Investigator's Theory: <TermsTooltip term="impossibility theorem" />
              </span>
              <p className="mt-1 leading-relaxed">
                In 2016, computer scientist Jon Kleinberg proved mathematically that when base rates differ between groups, an AI algorithm <span className="font-bold text-amber-200">cannot simultaneously achieve Statistical Parity, Equal Opportunity, and Predictive Calibration</span>. Any fix we choose in Case 4 will require an intentional ethical tradeoff.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
