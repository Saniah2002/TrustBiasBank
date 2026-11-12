/**
 * Fairness Metrics Engine
 * Computes Disparate Impact (80% rule), Statistical Parity Difference,
 * Equal Opportunity Difference (TPR gap), FPR, and Precision.
 */

import { Applicant, FairnessReport } from '../types';
import { TrustScoreModel } from '../model/trustScoreModel';

/**
 * Evaluates the model on a test cohort and returns a comprehensive fairness report
 */
export function evaluateFairness(
  model: TrustScoreModel,
  testCohort: Applicant[]
): FairnessReport {
  let groupATotal = 0;
  let groupBTotal = 0;

  let groupAApproved = 0;
  let groupBApproved = 0;

  // Confusion matrix counters relative to ground truth 'repaid'
  let groupATP = 0; // Approved & Repaid
  let groupAFP = 0; // Approved & Defaulted (did not repay)
  let groupAFN = 0; // Rejected & Repaid
  let groupATN = 0; // Rejected & Defaulted

  let groupBTP = 0;
  let groupBFP = 0;
  let groupBFN = 0;
  let groupBTN = 0;

  let totalCorrectRepaid = 0;
  let totalCorrectHist = 0;

  for (const applicant of testCohort) {
    const pred = model.predict(applicant);
    const approved = pred.approved ? 1 : 0;
    const isGroupA = applicant.group === 'Group A';

    if (isGroupA) {
      groupATotal++;
      if (approved) groupAApproved++;

      if (applicant.repaid === 1 && approved === 1) groupATP++;
      else if (applicant.repaid === 0 && approved === 1) groupAFP++;
      else if (applicant.repaid === 1 && approved === 0) groupAFN++;
      else if (applicant.repaid === 0 && approved === 0) groupATN++;
    } else {
      groupBTotal++;
      if (approved) groupBApproved++;

      if (applicant.repaid === 1 && approved === 1) groupBTP++;
      else if (applicant.repaid === 0 && approved === 1) groupBFP++;
      else if (applicant.repaid === 1 && approved === 0) groupBFN++;
      else if (applicant.repaid === 0 && approved === 0) groupBTN++;
    }

    if (approved === applicant.repaid) totalCorrectRepaid++;
    if (approved === applicant.historical_decision) totalCorrectHist++;
  }

  // 1. Approval Rates (Statistical Parity)
  const groupAApprovalRate = groupATotal > 0 ? groupAApproved / groupATotal : 0;
  const groupBApprovalRate = groupBTotal > 0 ? groupBApproved / groupBTotal : 0;

  // 2. Disparate Impact (Four-Fifths / 80% Rule):
  // Formula: DI = P(Approved | Group B) / P(Approved | Group A)
  // Passed if DI >= 0.80
  const disparateImpact = groupAApprovalRate > 0
    ? groupBApprovalRate / groupAApprovalRate
    : 1.0;
  const disparateImpactPassed = disparateImpact >= 0.80;

  // 3. Statistical Parity Difference:
  // Formula: SPD = P(Approved | Group B) - P(Approved | Group A)
  const statisticalParityDiff = groupBApprovalRate - groupAApprovalRate;

  // 4. Equal Opportunity (True Positive Rate / Recall):
  // TPR = TP / (TP + FN) = P(Approved | Repaid = 1)
  const actualRepaidA = groupATP + groupAFN;
  const actualRepaidB = groupBTP + groupBFN;

  const groupATPR = actualRepaidA > 0 ? groupATP / actualRepaidA : 0;
  const groupBTPR = actualRepaidB > 0 ? groupBTP / actualRepaidB : 0;

  // Equal Opportunity Difference:
  // Formula: EOD = TPR_B - TPR_A
  const equalOpportunityDiff = groupBTPR - groupATPR;
  const equalOpportunityPassed = Math.abs(equalOpportunityDiff) <= 0.08;

  // 5. False Positive Rate (FPR):
  // FPR = FP / (FP + TN) = P(Approved | Defaulted = 1)
  const actualDefaultA = groupAFP + groupATN;
  const actualDefaultB = groupBFP + groupBTN;
  const groupAFPR = actualDefaultA > 0 ? groupAFP / actualDefaultA : 0;
  const groupBFPR = actualDefaultB > 0 ? groupBFP / actualDefaultB : 0;

  // 6. Precision / Positive Predictive Value (PPV):
  // PPV = TP / (TP + FP) = P(Repaid = 1 | Approved)
  const groupAPrecision = groupAApproved > 0 ? groupATP / groupAApproved : 0;
  const groupBPrecision = groupBApproved > 0 ? groupBTP / groupBApproved : 0;

  const n = testCohort.length;

  return {
    groupAApprovalRate: Math.round(groupAApprovalRate * 1000) / 1000,
    groupBApprovalRate: Math.round(groupBApprovalRate * 1000) / 1000,
    disparateImpact: Math.round(disparateImpact * 1000) / 1000,
    disparateImpactPassed,
    statisticalParityDiff: Math.round(statisticalParityDiff * 1000) / 1000,
    groupATPR: Math.round(groupATPR * 1000) / 1000,
    groupBTPR: Math.round(groupBTPR * 1000) / 1000,
    equalOpportunityDiff: Math.round(equalOpportunityDiff * 1000) / 1000,
    equalOpportunityPassed,
    groupAFPR: Math.round(groupAFPR * 1000) / 1000,
    groupBFPR: Math.round(groupBFPR * 1000) / 1000,
    groupAPrecision: Math.round(groupAPrecision * 1000) / 1000,
    groupBPrecision: Math.round(groupBPrecision * 1000) / 1000,
    overallAccuracy: Math.round((totalCorrectHist / n) * 1000) / 1000,
    overallAccuracyRepaid: Math.round((totalCorrectRepaid / n) * 1000) / 1000,
    totalEvaluated: n,
  };
}
