import React, { useState, useEffect, useMemo } from 'react';
import {
  Printer,
  Sparkles,
  Award,
  Shield,
  RotateCcw,
  CheckCircle,
  AlertTriangle,
  Wrench,
} from 'lucide-react';
import { motion } from 'motion/react';
import { sound } from '../utils/sound';
import { Applicant, MitigationMethod, MitigationResult, ShapValue } from '../types';
import { ExplainerBox } from '../components/ExplainerBox';
import { getMethodShortName, MITIGATION_METHODS } from '../fairness/mitigation';
import { featureLabel } from '../explain/caseCause';
import {
  CaseReportFacts,
  FixQuality,
  MetricSnapshot,
  buildRemainingRisks,
  buildTemplateReport,
  describeOutcomeChange,
} from '../report/caseReport';

interface VerdictReportProps {
  applicant: Applicant;
  rejectionCause: ShapValue | null;
  chosenMethod: MitigationMethod['id'] | null;
  results: Record<MitigationMethod['id'], MitigationResult>;
  solvedCases: boolean[];
  testSetSize: number;
  onGoToCase4: () => void;
  onRestart: () => void;
}

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const pts = (v: number) => `${v >= 0 ? '+' : '-'}${Math.abs(v * 100).toFixed(1)} pts`;

function snapshot(r: MitigationResult): MetricSnapshot {
  return {
    disparateImpact: r.disparateImpact,
    groupAApprovalRate: r.groupAApprovalRate,
    groupBApprovalRate: r.groupBApprovalRate,
    equalOpportunityDiff: r.equalOpportunityDiff,
    accuracy: r.accuracy,
    applicantScore: r.subjectScore,
    applicantDecision: r.subjectApproved ? 'APPROVED' : 'REJECTED',
  };
}

/** How good was the player's choice of fix, judged against the live alternatives? */
export function judgeFix(
  chosen: MitigationMethod['id'] | null,
  results: Record<MitigationMethod['id'], MitigationResult>
): FixQuality {
  if (!chosen || chosen === 'original') return 'none';
  const base = results.original;
  const r = results[chosen];
  if (r.disparateImpact < base.disparateImpact - 0.005) return 'worse';
  if (r.disparateImpact < 0.8) return 'fails';
  const passing = MITIGATION_METHODS
    .filter(m => m.id !== 'original' && results[m.id].disparateImpact >= 0.8)
    .map(m => results[m.id].accuracy);
  const bestAcc = Math.max(...passing);
  return r.accuracy >= bestAcc - 0.0005 ? 'best' : 'passes';
}

export function getRank(solvedCount: number, quality: FixQuality): string {
  const bonus = { best: 2, passes: 1, fails: 0, none: 0, worse: -1 }[quality];
  const points = solvedCount + bonus;
  if (points >= 6) return 'Chief Fairness Investigator';
  if (points >= 5) return 'Senior Fairness Investigator';
  if (points >= 4) return 'Certified Model Auditor';
  if (points >= 2) return 'Junior Algorithm Inspector';
  return 'Probationary Forensic Agent';
}

const QUALITY_TEXT: Record<FixQuality, string> = {
  best: 'passes the 80% rule with the best accuracy of any passing fix',
  passes: 'passes the 80% rule, though another passing fix keeps more accuracy',
  fails: 'still fails the 80% rule',
  worse: 'makes disparate impact worse than the original model',
  none: 'no fix deployed yet',
};

export const VerdictReport: React.FC<VerdictReportProps> = ({
  applicant,
  rejectionCause,
  chosenMethod,
  results,
  solvedCases,
  testSetSize,
  onGoToCase4,
  onRestart,
}) => {
  const [reportText, setReportText] = useState<string>('');
  const [reportSource, setReportSource] = useState<'gemini' | 'template'>('template');
  const [loadingAi, setLoadingAi] = useState<boolean>(false);
  const [investigatorName, setInvestigatorName] = useState<string>('Alex Chen');

  const solvedCount = solvedCases.filter(Boolean).length;
  const quality = judgeFix(chosenMethod, results);
  const rank = getRank(solvedCount, quality);
  const firstName = applicant.name.split(' ')[0];

  const before = snapshot(results.original);
  const after = chosenMethod ? snapshot(results[chosenMethod]) : null;

  const facts: CaseReportFacts | null = useMemo(() => {
    if (!chosenMethod || !after) return null;
    return {
      applicant: { name: applicant.name, group: applicant.group, district: applicant.district, caseTitle: applicant.caseTitle },
      cause: rejectionCause ? { feature: featureLabel(rejectionCause.featureKey as string), shapValue: rejectionCause.value } : null,
      chosenFix: getMethodShortName(chosenMethod),
      chosenFixId: chosenMethod,
      fixQuality: quality,
      before,
      after,
      testSetSize,
      solvedCount,
      rank,
      remainingRisks: buildRemainingRisks(chosenMethod, after, testSetSize),
    };
  }, [applicant, rejectionCause, chosenMethod, results, quality, testSetSize, solvedCount, rank]);

  // Ask the server for a Gemini-written report built from the real numbers
  useEffect(() => {
    if (!facts) return;
    let cancelled = false;
    const fetchReport = async () => {
      setLoadingAi(true);
      try {
        const res = await fetch('/api/case-report', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ facts }),
        });
        if (!res.ok) throw new Error(`Server returned ${res.status}`);
        const data = await res.json();
        if (cancelled) return;
        setReportText(data.report || buildTemplateReport(facts));
        setReportSource(data.source === 'gemini' ? 'gemini' : 'template');
      } catch {
        if (cancelled) return;
        setReportText(buildTemplateReport(facts));
        setReportSource('template');
      } finally {
        if (!cancelled) setLoadingAi(false);
      }
    };
    fetchReport();
    return () => {
      cancelled = true;
    };
  }, [facts]);

  const handlePrint = () => {
    sound.playTypewriter();
    window.print();
  };

  if (!chosenMethod || !after || !facts) {
    return (
      <div className="max-w-3xl mx-auto py-10 px-4 space-y-4 animate-in fade-in">
        <div className="p-6 bg-[#181a20] border border-amber-800/60 rounded-lg text-center space-y-3">
          <Wrench className="w-8 h-8 text-amber-400 mx-auto" />
          <h2 className="font-typewriter text-lg font-bold text-amber-200">No fix deployed yet</h2>
          <p className="text-xs text-neutral-300 font-sans">
            The case report compares the original model with the fix you deploy in Case 4. Choose and deploy a fix first.
            Badges so far: {solvedCount}/4.
          </p>
          <button
            onClick={() => {
              sound.playPaperRustle();
              onGoToCase4();
            }}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-neutral-950 font-typewriter text-xs font-bold rounded cursor-pointer"
          >
            Go to Case 4: Fix the AI
          </button>
        </div>
      </div>
    );
  }

  const outcome = describeOutcomeChange(before, after);
  const diPass = after.disparateImpact >= 0.8;
  const eodOk = Math.abs(after.equalOpportunityDiff) <= 0.08;
  const accChange = after.accuracy - before.accuracy;

  return (
    <div className="max-w-4xl mx-auto py-6 px-4 space-y-6 animate-in fade-in">
      <ExplainerBox
        title="Final Case Report & Regulatory Filing"
        summary="Your investigation into TrustBank is complete. This document summarizes our empirical findings, quantitative metrics before and after mitigation, remaining model risks, and our ethical governance recommendations for the bank's oversight committee."
        whyItMatters="Technical diagnostics are useless without institutional accountability. Transparent, auditable documentation ensures algorithms cannot secretly harm marginalized populations without detection."
      />

      {/* Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#181a20] p-4 rounded-lg border border-neutral-800 print:hidden">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-typewriter text-lg font-bold text-amber-200">
              Rank Awarded: {rank}
            </h2>
            <p className="text-xs font-mono-num text-neutral-400">
              {solvedCount}/4 evidence clues authenticated • Your fix ({getMethodShortName(chosenMethod)}) {QUALITY_TEXT[quality]}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handlePrint}
            className="px-4 py-2 bg-neutral-800 hover:bg-neutral-700 text-neutral-200 font-typewriter text-xs font-bold rounded border border-neutral-700 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4 text-amber-400" />
            <span>Download / Print Dossier</span>
          </button>

          <button
            onClick={() => {
              sound.playStamp();
              onRestart();
            }}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-neutral-950 font-typewriter text-xs font-bold rounded flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restart Case</span>
          </button>
        </div>
      </div>

      {/* Official Noir Manila Case Dossier Page */}
      <div className="manila-card p-8 sm:p-12 rounded-sm border-4 border-[#DECFA5] shadow-2xl relative text-neutral-900 font-sans print:shadow-none print:border-none print:m-0 print:p-4">
        {/* Case Closed Big Rubber Stamp */}
        <motion.div
          initial={{ scale: 3, opacity: 0, rotate: -30 }}
          animate={{ scale: 1, opacity: 1, rotate: -8 }}
          transition={{ type: 'spring', stiffness: 400, damping: 14, delay: 0.3 }}
          className="absolute top-8 right-8 pointer-events-none"
        >
          <div className="stamp stamp-closed font-bold uppercase tracking-widest text-lg sm:text-2xl">
            CASE CLOSED
          </div>
        </motion.div>

        {/* Dossier Header */}
        <div className="border-b-2 border-neutral-900/30 pb-4 mb-6">
          <div className="flex items-center gap-2 text-red-900 font-typewriter text-xs font-bold uppercase tracking-widest">
            <Shield className="w-4 h-4 text-red-800" />
            <span>DEPARTMENT OF ALGORITHMIC FORENSICS & FAIR LENDING</span>
          </div>
          <h1 className="font-typewriter text-2xl sm:text-3xl font-black text-neutral-900 mt-1">
            OFFICIAL CASE INVESTIGATION DOSSIER
          </h1>
          <div className="flex flex-wrap gap-4 text-xs font-mono-num text-neutral-700 mt-2">
            <span>FILE ID: #TB-7702-XAI</span>
            <span>TARGET ENTITY: TrustBank Corp.</span>
            <span>MODEL AUDITED: TrustScore AI v1.4</span>
            <span>DATE: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}</span>
          </div>
        </div>

        {/* Executive Summary */}
        <div className="space-y-4 mb-6">
          <h3 className="font-typewriter text-base font-bold text-neutral-900 border-b border-neutral-400 pb-1 uppercase">
            1. Executive Forensic Summary
          </h3>
          <p className="font-typewriter text-sm text-neutral-800 leading-relaxed">
            Subject: <span className="font-bold">{applicant.name}</span> ({applicant.group}, {applicant.district}
            {applicant.caseTitle ? `, ${applicant.caseTitle}` : ''}). The original model scored {firstName} at{' '}
            {before.applicantScore.toFixed(2)} ({before.applicantDecision}).{' '}
            {rejectionCause
              ? <>Exact SHAP attribution identified <span className="font-bold">{featureLabel(rejectionCause.featureKey as string)}</span> as the largest negative factor ({rejectionCause.value.toFixed(3)}).</>
              : 'SHAP found no negative factor.'}{' '}
            Chosen fix: <span className="font-bold">{getMethodShortName(chosenMethod)}</span>.
          </p>
        </div>

        {/* Before and After Quantitative Metrics Matrix */}
        <div className="mb-6">
          <h3 className="font-typewriter text-base font-bold text-neutral-900 border-b border-neutral-400 pb-1 mb-3 uppercase">
            2. Quantitative Fairness & Utility Audit ({testSetSize} test applicants)
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono-num border border-neutral-400 bg-[#DECFA5]/40">
              <thead>
                <tr className="bg-[#DECFA5] text-neutral-900 font-bold border-b border-neutral-400">
                  <th className="p-2 text-left">Metric Parameter</th>
                  <th className="p-2 text-center">Original Model</th>
                  <th className="p-2 text-center">After {getMethodShortName(chosenMethod)}</th>
                  <th className="p-2 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-300">
                <tr>
                  <td className="p-2 font-sans font-semibold">Disparate Impact Ratio (80% Rule)</td>
                  <td className={`p-2 text-center font-bold ${before.disparateImpact >= 0.8 ? 'text-emerald-900' : 'text-red-800'}`}>{before.disparateImpact.toFixed(2)}</td>
                  <td className={`p-2 text-center font-bold ${diPass ? 'text-emerald-900' : 'text-red-800'}`}>{after.disparateImpact.toFixed(2)}</td>
                  <td className={`p-2 text-center font-bold ${diPass ? 'text-emerald-900' : 'text-red-800'}`}>
                    {diPass ? '✓ Passes 80% rule' : '✗ Fails 80% rule'}
                  </td>
                </tr>
                <tr>
                  <td className="p-2 font-sans font-semibold">Group B Approval Rate</td>
                  <td className="p-2 text-center">{pct(before.groupBApprovalRate)}</td>
                  <td className="p-2 text-center">{pct(after.groupBApprovalRate)}</td>
                  <td className="p-2 text-center text-neutral-700">{pts(after.groupBApprovalRate - before.groupBApprovalRate)}</td>
                </tr>
                <tr>
                  <td className="p-2 font-sans font-semibold">Group A Approval Rate</td>
                  <td className="p-2 text-center">{pct(before.groupAApprovalRate)}</td>
                  <td className="p-2 text-center">{pct(after.groupAApprovalRate)}</td>
                  <td className="p-2 text-center text-neutral-700">{pts(after.groupAApprovalRate - before.groupAApprovalRate)}</td>
                </tr>
                <tr>
                  <td className="p-2 font-sans font-semibold">Equal Opportunity Difference (TPR Gap)</td>
                  <td className="p-2 text-center">{pts(before.equalOpportunityDiff)}</td>
                  <td className="p-2 text-center">{pts(after.equalOpportunityDiff)}</td>
                  <td className={`p-2 text-center font-bold ${eodOk ? 'text-emerald-900' : 'text-red-800'}`}>
                    {eodOk ? '✓ Within 8-pt tolerance' : '✗ Gap remains'}
                  </td>
                </tr>
                <tr>
                  <td className="p-2 font-sans font-semibold">Model Accuracy vs True Repayment</td>
                  <td className="p-2 text-center">{pct(before.accuracy)}</td>
                  <td className="p-2 text-center font-bold">{pct(after.accuracy)}</td>
                  <td className={`p-2 text-center ${accChange >= 0 ? 'text-emerald-900' : 'text-red-800'}`}>
                    {pts(accChange)} {accChange >= 0 ? '(no accuracy cost)' : '(accuracy cost)'}
                  </td>
                </tr>
                <tr>
                  <td className="p-2 font-sans font-semibold">{applicant.name} Loan Determination</td>
                  <td className={`p-2 text-center font-bold ${before.applicantDecision === 'APPROVED' ? 'text-emerald-900' : 'text-red-800'}`}>
                    {before.applicantDecision} ({before.applicantScore.toFixed(2)})
                  </td>
                  <td className={`p-2 text-center font-bold ${after.applicantDecision === 'APPROVED' ? 'text-emerald-900' : 'text-red-800'}`}>
                    {after.applicantDecision} ({after.applicantScore.toFixed(2)})
                  </td>
                  <td className={`p-2 text-center font-bold ${outcome === 'REMEDIATED' ? 'text-emerald-900' : outcome === 'NOW REJECTED' || outcome === 'STILL REJECTED' ? 'text-red-800' : 'text-neutral-700'}`}>
                    {outcome === 'REMEDIATED' ? '✓ REMEDIATED' : outcome}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* AI Forensic Analysis Section (Gemini or labelled template) */}
        <div className="mb-6 space-y-3">
          <div className="flex items-center justify-between border-b border-neutral-400 pb-1">
            <h3 className="font-typewriter text-base font-bold text-neutral-900 uppercase flex items-center gap-2">
              <span>3. Forensic Findings, Remaining Risks & Ethics</span>
              <Sparkles className="w-4 h-4 text-amber-700 print:hidden" />
            </h3>
            {loadingAi ? (
              <span className="text-[0.625rem] font-mono-num text-neutral-600 animate-pulse print:hidden">
                Asking Gemini for the forensic briefing...
              </span>
            ) : (
              <span className={`text-[0.625rem] font-mono-num px-1.5 py-0.5 rounded border ${reportSource === 'gemini' ? 'border-emerald-800/50 text-emerald-900' : 'border-amber-800/50 text-amber-900'}`}>
                {reportSource === 'gemini' ? 'Written by Gemini from the live numbers' : 'Template report (Gemini unavailable)'}
              </span>
            )}
          </div>

          <div className="font-typewriter text-xs text-neutral-800 leading-relaxed whitespace-pre-line bg-[#DECFA5]/30 p-4 rounded border border-neutral-300">
            {reportText || (loadingAi ? '…' : buildTemplateReport(facts))}
          </div>
        </div>

        {/* Remaining risks, always from the numbers */}
        <div className="mb-6 p-4 bg-[#DECFA5]/50 border border-neutral-400 rounded text-xs space-y-2">
          <h4 className="font-typewriter font-bold text-neutral-900 uppercase flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-800" />
            4. Remaining Risks After {getMethodShortName(chosenMethod)}
          </h4>
          <ul className="list-disc pl-5 font-sans text-neutral-800 space-y-1">
            {facts.remainingRisks.map((r, i) => <li key={i}>{r}</li>)}
          </ul>
        </div>

        {/* Ethical Governance Checklist */}
        <div className="mb-8 p-4 bg-[#DECFA5]/50 border border-neutral-400 rounded text-xs space-y-2">
          <h4 className="font-typewriter font-bold text-neutral-900 uppercase">
            5. Recommended Directives for TrustBank
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-sans text-neutral-800">
            <div className="flex items-start gap-1.5">
              <CheckCircle className="w-4 h-4 text-emerald-800 shrink-0 mt-0.5" />
              <span>Human-in-the-loop review for borderline rejections (scores between 0.40 and the cutoff).</span>
            </div>
            <div className="flex items-start gap-1.5">
              <CheckCircle className="w-4 h-4 text-emerald-800 shrink-0 mt-0.5" />
              <span>Quarterly disparate impact and equal opportunity audits on fresh data.</span>
            </div>
            <div className="flex items-start gap-1.5">
              <CheckCircle className="w-4 h-4 text-emerald-800 shrink-0 mt-0.5" />
              <span>Give every rejected applicant an adverse-action notice with actionable counterfactuals.</span>
            </div>
            <div className="flex items-start gap-1.5">
              <CheckCircle className="w-4 h-4 text-emerald-800 shrink-0 mt-0.5" />
              <span>Do not accept "we removed the protected attribute" as proof of fairness; test for proxies.</span>
            </div>
          </div>
        </div>

        {/* Signatures & Certification */}
        <div className="pt-6 border-t-2 border-neutral-900/40 grid grid-cols-1 sm:grid-cols-2 gap-8 font-typewriter text-xs">
          <div>
            <span className="text-[0.625rem] uppercase text-neutral-600 block mb-1">
              LEAD FORENSIC INVESTIGATOR
            </span>
            <input
              type="text"
              value={investigatorName}
              onChange={(e) => setInvestigatorName(e.target.value)}
              className="font-bold text-neutral-900 bg-transparent border-b border-neutral-500 w-full focus:outline-none print:border-none"
            />
            <span className="text-[0.625rem] text-neutral-600 block mt-0.5">
              {rank} • Bureau of Ethical AI
            </span>
          </div>

          <div className="text-right">
            <span className="text-[0.625rem] uppercase text-neutral-600 block mb-1">
              OFFICIAL CERTIFICATION STAMP
            </span>
            <div className="inline-block border-2 border-neutral-800 p-2 rounded text-[0.6875rem] font-mono-num font-bold text-neutral-900">
              AUDIT CERTIFIED • TRUSTBANK VERIFIED #7702
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
