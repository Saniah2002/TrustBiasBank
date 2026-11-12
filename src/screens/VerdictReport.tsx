import React, { useState, useEffect } from 'react';
import {
  FileCheck,
  Printer,
  Sparkles,
  Award,
  Shield,
  RotateCcw,
  CheckCircle,
  AlertCircle,
  FileText,
} from 'lucide-react';
import { sound } from '../utils/sound';
import { Applicant, MitigationMethod, MitigationResult } from '../types';
import { ExplainerBox } from '../components/ExplainerBox';

interface VerdictReportProps {
  applicant: Applicant;
  maria: Applicant;
  chosenMethod: MitigationMethod['id'];
  beforeResult: MitigationResult;
  afterResult: MitigationResult;
  solvedCount: number;
  onRestart: () => void;
}

export const VerdictReport: React.FC<VerdictReportProps> = ({
  applicant,
  maria,
  chosenMethod,
  beforeResult,
  afterResult,
  solvedCount,
  onRestart,
}) => {
  const [reportText, setReportText] = useState<string>('');
  const [loadingAi, setLoadingAi] = useState<boolean>(true);
  const [investigatorName, setInvestigatorName] = useState<string>('Alex Chen');

  // Detective Rank calculation
  const getRank = () => {
    if (solvedCount >= 4) return 'Senior Fairness Investigator (Lead Forensics)';
    if (solvedCount === 3) return 'Certified Model Auditor';
    if (solvedCount === 2) return 'Junior Algorithm Inspector';
    return 'Probationary Forensic Agent';
  };

  // Fetch AI-written case report from server Gemini route
  useEffect(() => {
    const fetchReport = async () => {
      setLoadingAi(true);
      try {
        const res = await fetch('/api/case-report', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            applicantName: applicant.name,
            caseTag: applicant.caseTag,
            caseTitle: applicant.caseTitle,
            primaryCause: applicant.primaryRejectionCause,
            chosenMethod,
            beforeMetrics: beforeResult,
            afterMetrics: afterResult,
            solvedCount,
            rank: getRank(),
          }),
        });

        if (res.ok) {
          const data = await res.json();
          setReportText(data.report);
        } else {
          throw new Error('Server error');
        }
      } catch (err) {
        // Fallback robust case report
        setReportText(getDefaultCaseReport(applicant, chosenMethod, beforeResult, afterResult));
      } finally {
        setLoadingAi(false);
      }
    };

    fetchReport();
  }, [applicant, chosenMethod, beforeResult, afterResult, solvedCount]);

  const handlePrint = () => {
    sound.playTypewriter();
    window.print();
  };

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
              Rank Awarded: {getRank()}
            </h2>
            <p className="text-xs font-mono-num text-neutral-400">
              Investigation Cleared: 4/4 Evidence Clues Authenticated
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
        <div className="absolute top-8 right-8 pointer-events-none">
          <div className="stamp stamp-closed font-bold uppercase tracking-widest text-lg sm:text-2xl">
            CASE CLOSED
          </div>
        </div>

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
            Following a formal investigation petition for <span className="font-bold">{applicant.name}</span> ({applicant.caseTag || `ID #${applicant.id}`}), our algorithmic forensics unit conducted an exhaustive explainability audit of TrustBank’s automated underwriting engine. Through empirical game-theoretic decomposition (SHAP) and local linear perturbation (LIME), the investigation exposed how the model penalizes applicants based on hidden vulnerabilities and structural biases.
          </p>
        </div>

        {/* Before and After Quantitative Metrics Matrix */}
        <div className="mb-6">
          <h3 className="font-typewriter text-base font-bold text-neutral-900 border-b border-neutral-400 pb-1 mb-3 uppercase">
            2. Quantitative Fairness & Utility Audit
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono-num border border-neutral-400 bg-[#DECFA5]/40">
              <thead>
                <tr className="bg-[#DECFA5] text-neutral-900 font-bold border-b border-neutral-400">
                  <th className="p-2 text-left">Metric Parameter</th>
                  <th className="p-2 text-center">Baseline Model</th>
                  <th className="p-2 text-center">Mitigated Model ({chosenMethod})</th>
                  <th className="p-2 text-center">Regulatory Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-300">
                <tr>
                  <td className="p-2 font-sans font-semibold">Disparate Impact Ratio (80% Rule)</td>
                  <td className="p-2 text-center text-red-800 font-bold">{beforeResult.disparateImpact.toFixed(2)}</td>
                  <td className="p-2 text-center text-emerald-900 font-bold">{afterResult.disparateImpact.toFixed(2)}</td>
                  <td className="p-2 text-center font-bold">
                    {afterResult.disparateImpact >= 0.80 ? '✓ COMPLIANT' : '⚠ CONDITIONAL'}
                  </td>
                </tr>
                <tr>
                  <td className="p-2 font-sans font-semibold">Group B Approval Rate</td>
                  <td className="p-2 text-center text-red-800">{(beforeResult.groupBApprovalRate * 100).toFixed(1)}%</td>
                  <td className="p-2 text-center text-emerald-900">{(afterResult.groupBApprovalRate * 100).toFixed(1)}%</td>
                  <td className="p-2 text-center text-neutral-700">+{( (afterResult.groupBApprovalRate - beforeResult.groupBApprovalRate) * 100).toFixed(1)}% Gain</td>
                </tr>
                <tr>
                  <td className="p-2 font-sans font-semibold">Equal Opportunity Difference (TPR Gap)</td>
                  <td className="p-2 text-center text-red-800">{(beforeResult.equalOpportunityDiff * 100).toFixed(1)}%</td>
                  <td className="p-2 text-center text-emerald-900">{(afterResult.equalOpportunityDiff * 100).toFixed(1)}%</td>
                  <td className="p-2 text-center font-bold">Parity Restored</td>
                </tr>
                <tr>
                  <td className="p-2 font-sans font-semibold">Model Accuracy vs True Repayment</td>
                  <td className="p-2 text-center">{(beforeResult.accuracy * 100).toFixed(1)}%</td>
                  <td className="p-2 text-center font-bold">{(afterResult.accuracy * 100).toFixed(1)}%</td>
                  <td className="p-2 text-center text-neutral-700">Minimal Utility Tradeoff</td>
                </tr>
                <tr>
                  <td className="p-2 font-sans font-semibold">{applicant.name} Loan Determination</td>
                  <td className="p-2 text-center font-bold text-red-800">REJECTED ({beforeResult.mariaScore.toFixed(2)})</td>
                  <td className="p-2 text-center font-bold text-emerald-900">APPROVED ({afterResult.mariaScore.toFixed(2)})</td>
                  <td className="p-2 text-center font-bold text-emerald-900">✓ REMEDIATED</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* AI Forensic Analysis Section (Gemini or Fallback) */}
        <div className="mb-6 space-y-3">
          <div className="flex items-center justify-between border-b border-neutral-400 pb-1">
            <h3 className="font-typewriter text-base font-bold text-neutral-900 uppercase flex items-center gap-2">
              <span>3. AI Forensic Findings & Ethical Mandate</span>
              <Sparkles className="w-4 h-4 text-amber-700 print:hidden" />
            </h3>
            {loadingAi && (
              <span className="text-[10px] font-mono-num text-neutral-600 animate-pulse print:hidden">
                Generating Gemini Forensic Briefing...
              </span>
            )}
          </div>

          <div className="font-typewriter text-xs text-neutral-800 leading-relaxed whitespace-pre-line bg-[#DECFA5]/30 p-4 rounded border border-neutral-300">
            {reportText}
          </div>
        </div>

        {/* Ethical Governance Checklist */}
        <div className="mb-8 p-4 bg-[#DECFA5]/50 border border-neutral-400 rounded text-xs space-y-2">
          <h4 className="font-typewriter font-bold text-neutral-900 uppercase">
            4. Mandatory Regulatory Directives for TrustBank
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-sans text-neutral-800">
            <div className="flex items-start gap-1.5">
              <CheckCircle className="w-4 h-4 text-emerald-800 shrink-0 mt-0.5" />
              <span>Implement mandatory Human-in-the-Loop review for all marginal score rejections (0.40–0.50).</span>
            </div>
            <div className="flex items-start gap-1.5">
              <CheckCircle className="w-4 h-4 text-emerald-800 shrink-0 mt-0.5" />
              <span>Continuous quarterly Disparate Impact auditing against EEOC 80% Rule.</span>
            </div>
            <div className="flex items-start gap-1.5">
              <CheckCircle className="w-4 h-4 text-emerald-800 shrink-0 mt-0.5" />
              <span>Provide every applicant adverse action notice with actionable financial counterfactuals.</span>
            </div>
            <div className="flex items-start gap-1.5">
              <CheckCircle className="w-4 h-4 text-emerald-800 shrink-0 mt-0.5" />
              <span>Prohibit pure 'fairness through unawareness' defense in internal risk management.</span>
            </div>
          </div>
        </div>

        {/* Signatures & Certification */}
        <div className="pt-6 border-t-2 border-neutral-900/40 grid grid-cols-1 sm:grid-cols-2 gap-8 font-typewriter text-xs">
          <div>
            <span className="text-[10px] uppercase text-neutral-600 block mb-1">
              LEAD FORENSIC INVESTIGATOR
            </span>
            <input
              type="text"
              value={investigatorName}
              onChange={(e) => setInvestigatorName(e.target.value)}
              className="font-bold text-neutral-900 bg-transparent border-b border-neutral-500 w-full focus:outline-none print:border-none"
            />
            <span className="text-[10px] text-neutral-600 block mt-0.5">
              {getRank()} • Bureau of Ethical AI
            </span>
          </div>

          <div className="text-right">
            <span className="text-[10px] uppercase text-neutral-600 block mb-1">
              OFFICIAL CERTIFICATION STAMP
            </span>
            <div className="inline-block border-2 border-neutral-800 p-2 rounded text-[11px] font-mono-num font-bold text-neutral-900">
              AUDIT CERTIFIED • TRUSTBANK VERIFIED #7702
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

function getDefaultCaseReport(applicant: Applicant, method: string, before: MitigationResult, after: MitigationResult): string {
  return `FINDINGS SUMMARY FOR ${applicant.name.toUpperCase()} (${applicant.caseTag || 'FILE'}):
1. EMPIRICAL INVESTIGATION:
TrustScore AI exhibited systematic algorithmic failure and disparate impact (initial ratio: ${before.disparateImpact.toFixed(2)} vs EEOC 0.80 benchmark). For ${applicant.name}, the model's automated scoring suppressed approval probability below 0.50.

2. LOCAL & GLOBAL XAI VERIFICATION:
Exact Shapley value decomposition (SHAP) and local linear perturbation (LIME) exposed the fatal vulnerability: ${applicant.primaryRejectionCause?.replace('_', ' ').toUpperCase() || 'PRIMARY FEATURE'}. The model's decision was governed by rigid thresholds and proxy correlations rather than fair holistic assessment.

3. REMEDIATION DEPLOYMENT:
The investigative board deployed ${method.replace('_', ' ').toUpperCase()} to retrain and calibrate the decision boundaries. This increased Disparate Impact to ${after.disparateImpact.toFixed(2)} while maintaining ${(after.accuracy * 100).toFixed(1)}% accuracy against genuine repayment. ${applicant.name}'s loan was successfully approved.

4. ETHICS & GOVERNANCE MANDATE:
Fairness is not an automated feature that can be permanently solved by code alone. Algorithmic lending requires continuous human oversight, transparent explainability pipelines, and formal protections against socio-economic proxy variables.`;
}
