/**
 * Shared case-report helpers, used by the Verdict screen and by the server.
 * Everything here is built only from the live numbers passed in.
 */

export type FixQuality = 'best' | 'passes' | 'fails' | 'worse' | 'none';

export interface MetricSnapshot {
  disparateImpact: number;
  groupAApprovalRate: number;
  groupBApprovalRate: number;
  equalOpportunityDiff: number;
  accuracy: number;
  applicantScore: number;
  applicantDecision: 'APPROVED' | 'REJECTED';
}

export interface CaseReportFacts {
  applicant: {
    name: string;
    group: string;
    district: string;
    caseTitle?: string;
  };
  cause: { feature: string; shapValue: number } | null;
  chosenFix: string;          // human-readable name
  chosenFixId: string;
  fixQuality: FixQuality;
  before: MetricSnapshot;
  after: MetricSnapshot;
  testSetSize: number;
  solvedCount: number;
  rank: string;
  remainingRisks: string[];
}

const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
const pts = (v: number) => `${v >= 0 ? '+' : '-'}${Math.abs(v * 100).toFixed(1)} pts`;

export function describeOutcomeChange(before: MetricSnapshot, after: MetricSnapshot): string {
  if (before.applicantDecision === 'REJECTED' && after.applicantDecision === 'APPROVED') return 'REMEDIATED';
  if (before.applicantDecision === 'REJECTED') return 'STILL REJECTED';
  if (after.applicantDecision === 'APPROVED') return 'UNCHANGED (APPROVED)';
  return 'NOW REJECTED';
}

export function buildRemainingRisks(
  chosenFixId: string,
  after: MetricSnapshot,
  testSetSize: number
): string[] {
  const risks: string[] = [];
  if (after.disparateImpact < 0.8) {
    risks.push(`Disparate impact is still ${after.disparateImpact.toFixed(2)}, below the 0.80 benchmark.`);
  } else if (after.disparateImpact > 1.25) {
    risks.push(`Disparate impact is ${after.disparateImpact.toFixed(2)}: Group B is now approved notably more often than Group A, which should be reviewed too.`);
  }
  if (Math.abs(after.equalOpportunityDiff) > 0.08) {
    risks.push(`Among applicants who really repaid, approval rates still differ by ${Math.abs(after.equalOpportunityDiff * 100).toFixed(1)} points.`);
  }
  if (chosenFixId === 'threshold_adjustment') {
    risks.push('Group-specific cutoffs use group membership directly at decision time, which can raise disparate-treatment concerns in lending law.');
  }
  if (chosenFixId === 'drop_zip') {
    risks.push('Removing zip code only helps while no other feature encodes location; new features must be screened for proxy effects.');
  }
  if (chosenFixId === 'reweighing') {
    risks.push('Reweighing balances group and label rates in training but leaves zip code in the model, so the geographic penalty can persist.');
  }
  risks.push(`All results come from a synthetic dataset and a held-out test set of ${testSetSize} applicants; real deployment needs fresh audits.`);
  return risks;
}

export function buildTemplateReport(f: CaseReportFacts): string {
  const first = f.applicant.name.split(' ')[0];
  const causeLine = f.cause
    ? `${f.cause.feature} had the most negative SHAP value (${f.cause.shapValue.toFixed(3)}), making it the main reason ${first} was scored ${f.before.applicantScore.toFixed(2)} (${f.before.applicantDecision}).`
    : `No single feature pushed ${first}'s score down; the model scored ${f.before.applicantScore.toFixed(2)} (${f.before.applicantDecision}).`;
  const fairnessLine = f.before.disparateImpact < 0.8
    ? `On ${f.testSetSize} held-out applicants the original model approved Group B at ${pct(f.before.groupBApprovalRate)} vs ${pct(f.before.groupAApprovalRate)} for Group A, a disparate impact of ${f.before.disparateImpact.toFixed(2)}, which fails the 80% rule.`
    : `On ${f.testSetSize} held-out applicants the original model's disparate impact was ${f.before.disparateImpact.toFixed(2)}, which passes the 80% rule.`;
  const fixLine = `${f.chosenFix} moved disparate impact from ${f.before.disparateImpact.toFixed(2)} to ${f.after.disparateImpact.toFixed(2)} (${f.after.disparateImpact >= 0.8 ? 'passes' : 'still fails'} the 80% rule) and accuracy against real repayment from ${pct(f.before.accuracy)} to ${pct(f.after.accuracy)} (${pts(f.after.accuracy - f.before.accuracy)}). ${first}: ${f.before.applicantDecision} (${f.before.applicantScore.toFixed(2)}) → ${f.after.applicantDecision} (${f.after.applicantScore.toFixed(2)}).`;

  return `1. FINDINGS
${causeLine} ${fairnessLine}

2. MITIGATION ASSESSMENT
${fixLine}

3. ETHICS & ACCOUNTABILITY
Removing protected attributes does not make a model fair when other features act as proxies. TrustBank should keep humans in the loop for borderline rejections, give every rejected applicant an explanation with actionable steps, and re-audit disparate impact and equal opportunity on fresh data every quarter.`;
}
