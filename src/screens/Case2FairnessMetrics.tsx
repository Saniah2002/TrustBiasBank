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
import { NeedleGauge } from '../components/Charts';

// Statistical parity counts as passing when approval rates are within 10 percentage points
const SPD_TOLERANCE = 0.10;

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

  const firstName = applicant.name.split(' ')[0];
  const n = report.totalEvaluated;
  const diGap = Math.abs(0.8 - report.disparateImpact);
  const spdPoints = Math.abs(report.statisticalParityDiff * 100);
  const spdPassed = Math.abs(report.statisticalParityDiff) <= SPD_TOLERANCE;
  const eodPoints = Math.abs(report.equalOpportunityDiff * 100);
  const lowerSpdGroup = report.statisticalParityDiff < 0 ? 'Group B' : 'Group A';
  const lowerTprGroup = report.equalOpportunityDiff < 0 ? 'Group B' : 'Group A';
  const higherTprGroup = lowerTprGroup === 'Group B' ? 'Group A' : 'Group B';

  return (
    <div className="max-w-7xl mx-auto py-6 px-4 space-y-6 animate-in fade-in">
      <ExplainerBox
        title="What's happening here?"
        summary={`${applicant.name} was rejected, but is this an isolated outcome or a symptom of systemic bias? To find out, we evaluate TrustScore AI against the EEOC 80% Rule on the ${n} held-out test applicants it never saw during training. Group B is approved ${(report.groupBApprovalRate * 100).toFixed(1)}% of the time compared to ${(report.groupAApprovalRate * 100).toFixed(1)}% for Group A.`}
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
              <span className={`stamp text-[0.625rem] px-1.5 py-0.5 font-bold ${
                report.disparateImpactPassed ? 'stamp-approved' : 'stamp-rejected'
              }`}>
                {report.disparateImpactPassed ? 'PASS' : 'FAIL'}
              </span>
            </div>

            {/* Dial Visualization */}
            <div className="flex flex-col items-center my-4">
              <div className="w-full rounded-md bg-neutral-900 p-2">
                <NeedleGauge value={report.disparateImpact} />
              </div>

              {/* Reading Number */}
              <div className="mt-3 text-center">
                <div className="font-mono-num text-4xl font-black text-neutral-900">
                  {report.disparateImpact.toFixed(2)}
                </div>
                <div className="font-typewriter text-xs font-bold text-neutral-700">
                  Disparate Impact Ratio
                </div>
                <div className={`text-[0.6875rem] font-mono-num font-bold mt-1 ${report.disparateImpactPassed ? 'text-emerald-900' : 'text-red-900'}`}>
                  {report.disparateImpactPassed
                    ? `Threshold 0.80: passes by ${diGap.toFixed(2)}`
                    : `Threshold 0.80: short by ${diGap.toFixed(2)}`}
                </div>
              </div>
            </div>

            <p className="text-xs text-neutral-800 font-sans leading-relaxed border-t border-neutral-300 pt-3">
              Formula: <span className="font-mono-num font-bold">Rate(Group B) ÷ Rate(Group A)</span>.{' '}
              {report.disparateImpactPassed
                ? `Because ${report.disparateImpact.toFixed(2)} is at or above 0.80, the model passes the four-fifths rule on this test set.`
                : `Because ${report.disparateImpact.toFixed(2)} is below the 0.80 benchmark, the model shows adverse impact against Group B.`}
            </p>
          </div>

          <div className="mt-4 p-2.5 bg-red-900/15 border border-red-800/40 rounded text-[0.6875rem] font-mono-num text-red-950">
            {report.disparateImpactPassed ? '✓' : '⚠️'} <span className="font-bold">Investigation Finding:</span>{' '}
            {report.disparateImpactPassed
              ? `Across the ${n} test applicants, approval rates are within the four-fifths rule, so ${firstName}'s denial is not evidence of a group-wide pattern on its own.`
              : `${firstName}'s denial is part of a broader pattern: across the ${n} test applicants, Group B is approved at only ${(report.disparateImpact * 100).toFixed(0)}% of Group A's rate.`}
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
                  <span className="text-[0.6875rem] font-mono-num text-neutral-400">
                    {applicant.group === 'Group A' ? `${firstName}'s group` : 'Comparison group'}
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
                  <span className="text-[0.6875rem] font-mono-num text-neutral-400">
                    {applicant.group === 'Group B' ? `${firstName}'s group` : 'Comparison group'}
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
                  TPR Difference: <span className={`font-bold ${report.equalOpportunityPassed ? 'text-teal-400' : 'text-rose-400'}`}>{report.equalOpportunityDiff >= 0 ? '+' : '-'}{eodPoints.toFixed(1)} pts</span>
                </p>
                <p className="text-[0.6875rem] text-neutral-500 font-sans mt-0.5">
                  {report.equalOpportunityPassed
                    ? <>Among people who <span className="underline">actually repaid</span>, the two groups were approved at similar rates ({eodPoints.toFixed(1)} points apart, within the 8-point tolerance).</>
                    : <>Among people who <span className="underline">actually repaid</span>, {lowerTprGroup} was approved {eodPoints.toFixed(1)} points less often than {higherTprGroup} (more than the 8-point tolerance).</>}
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
                    ? `The groups' approval rates are ${spdPoints.toFixed(1)} percentage points apart, within the 10-point tolerance.`
                    : `A ${spdPoints.toFixed(1)} percentage-point gap separates the groups: ${lowerSpdGroup} is approved less often.`}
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
                In 2016, Kleinberg, Mullainathan and Raghavan (and, separately, Chouldechova) proved that when two groups have different base rates, a risk score <span className="font-bold text-amber-200">cannot be calibrated for both groups and also give them equal error rates</span>, except in trivial cases. Fairness metrics can conflict, so any fix we choose in Case 4 is an intentional ethical trade-off.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
