/**
 * Counterfactual Explanations
 * 1. Smoking Gun: Pinpoints the single critical intervention that flips the decision
 *    from REJECTED to APPROVED for ANY applicant.
 * 2. Actionable Counterfactuals: Minimal realistic changes in financial features
 *    to achieve approval under the model.
 */

import { Applicant, ZipCode } from '../types';
import { TrustScoreModel } from '../model/trustScoreModel';
import { isEastDistrict } from '../data/generator';

export interface CounterfactualComparison {
  original: {
    zip_code: ZipCode;
    district: string;
    score: number;
    decision: 'APPROVED' | 'REJECTED';
  };
  counterfactual: {
    zip_code: ZipCode;
    district: string;
    score: number;
    decision: 'APPROVED' | 'REJECTED';
  };
  scoreDelta: number;
  flippedDecision: boolean;
  smokingGunFeature: string;
  explanation: string;
}

export interface ActionableCounterfactualOption {
  featureName: string;
  originalValue: string;
  requiredValue: string;
  changeDescription: string;
  feasibility: 'High Effort' | 'Moderate Effort' | 'Extreme / Unrealistic';
  newScore: number;
}

export interface HypothesisExperiment {
  id: string;
  label: string;
  actionText: string;
  appliedChange: string;
  originalScore: number;
  newScore: number;
  flipped: boolean;
  isTrueSmokingGun: boolean;
  analysisText: string;
}

/**
 * Computes smoking gun comparison dynamically for any applicant
 */
export function computeSmokingGunCounterfactual(
  applicant: Applicant,
  model: TrustScoreModel
): CounterfactualComparison {
  const origPred = model.predict(applicant);

  // If in East District, test moving to West District
  if (isEastDistrict(applicant.zip_code)) {
    const movedApp: Applicant = {
      ...applicant,
      zip_code: '60607',
      district: 'West District',
    };
    const cfPred = model.predict(movedApp);
    return {
      original: {
        zip_code: applicant.zip_code,
        district: applicant.district,
        score: origPred.score,
        decision: origPred.decision,
      },
      counterfactual: {
        zip_code: movedApp.zip_code,
        district: movedApp.district,
        score: cfPred.score,
        decision: cfPred.decision,
      },
      scoreDelta: Math.round((cfPred.score - origPred.score) * 1000) / 1000,
      flippedDecision: cfPred.approved && !origPred.approved,
      smokingGunFeature: 'Zip Code (District)',
      explanation: `Changing only ${applicant.name}'s postal code from ${applicant.zip_code} (East) to 60607 (West) flips the score by +${Math.round((cfPred.score - origPred.score) * 100)}%, achieving approval with zero financial modifications.`,
    };
  }

  // If already in West District, test their primary financial drag
  if (applicant.debt_to_income >= 0.35) {
    const reducedDti = { ...applicant, debt_to_income: 0.22 };
    const cfPred = model.predict(reducedDti);
    return {
      original: {
        zip_code: applicant.zip_code,
        district: applicant.district,
        score: origPred.score,
        decision: origPred.decision,
      },
      counterfactual: {
        zip_code: applicant.zip_code,
        district: applicant.district,
        score: cfPred.score,
        decision: cfPred.decision,
      },
      scoreDelta: Math.round((cfPred.score - origPred.score) * 1000) / 1000,
      flippedDecision: cfPred.approved && !origPred.approved,
      smokingGunFeature: 'Debt-to-Income Ratio',
      explanation: `Slashing debt-to-income from ${Math.round(applicant.debt_to_income * 100)}% down to 22% flips the score by +${Math.round((cfPred.score - origPred.score) * 100)}%, achieving immediate approval.`,
    };
  }

  if (applicant.credit_score < 640) {
    const boostedCredit = { ...applicant, credit_score: 710 };
    const cfPred = model.predict(boostedCredit);
    return {
      original: {
        zip_code: applicant.zip_code,
        district: applicant.district,
        score: origPred.score,
        decision: origPred.decision,
      },
      counterfactual: {
        zip_code: applicant.zip_code,
        district: applicant.district,
        score: cfPred.score,
        decision: cfPred.decision,
      },
      scoreDelta: Math.round((cfPred.score - origPred.score) * 1000) / 1000,
      flippedDecision: cfPred.approved && !origPred.approved,
      smokingGunFeature: 'Credit Score',
      explanation: `Seasoning credit history from ${applicant.credit_score} up to 710 flips the score by +${Math.round((cfPred.score - origPred.score) * 100)}%, removing the automated risk flag.`,
    };
  }

  // Loan amount reduction
  const reducedLoan = { ...applicant, loan_amount: Math.round(applicant.income * 0.3) };
  const cfPred = model.predict(reducedLoan);
  return {
    original: {
      zip_code: applicant.zip_code,
      district: applicant.district,
      score: origPred.score,
      decision: origPred.decision,
    },
    counterfactual: {
      zip_code: applicant.zip_code,
      district: applicant.district,
      score: cfPred.score,
      decision: cfPred.decision,
    },
    scoreDelta: Math.round((cfPred.score - origPred.score) * 1000) / 1000,
    flippedDecision: cfPred.approved && !origPred.approved,
    smokingGunFeature: 'Loan Amount',
    explanation: `Downsizing loan request from $${applicant.loan_amount.toLocaleString()} to $${reducedLoan.loan_amount.toLocaleString()} brings the debt balance under credit capacity, achieving approval.`,
  };
}

/**
 * Returns a set of interactive hypothesis experiments for Case 3 riddle solving
 */
export function getHypothesisExperiments(
  applicant: Applicant,
  model: TrustScoreModel
): HypothesisExperiment[] {
  const origPred = model.predict(applicant);
  const baseScore = origPred.score;

  // 1. Relocate to West District
  const isEast = isEastDistrict(applicant.zip_code);
  const appRelocated = { ...applicant, zip_code: ('60607' as ZipCode), district: 'West District' as const };
  const scoreRelocated = model.predictProbability(appRelocated);

  // 2. Slash Debt-to-Income to 20%
  const appLowDebt = { ...applicant, debt_to_income: 0.20 };
  const scoreLowDebt = model.predictProbability(appLowDebt);

  // 3. Boost Credit Score by +90 points
  const appCreditBoost = { ...applicant, credit_score: Math.min(820, applicant.credit_score + 90) };
  const scoreCreditBoost = model.predictProbability(appCreditBoost);

  // 4. Cut Loan Amount by 50%
  const appHalfLoan = { ...applicant, loan_amount: Math.max(5000, Math.round(applicant.loan_amount * 0.5 / 1000) * 1000) };
  const scoreHalfLoan = model.predictProbability(appHalfLoan);

  return [
    {
      id: 'move_zip',
      label: 'Hypothesis A: Relocate to West District (60607)',
      actionText: 'Move across district lines to 60607',
      appliedChange: `Zip: ${applicant.zip_code} → 60607`,
      originalScore: baseScore,
      newScore: scoreRelocated,
      flipped: scoreRelocated >= 0.50 && baseScore < 0.50,
      isTrueSmokingGun: isEast && (scoreRelocated - baseScore) >= 0.15,
      analysisText: isEast
        ? 'Relocating to the West District removes the -1.15 log-odds redlining penalty.'
        : 'Applicant is already in an affluent West District zip; relocation provides minimal leverage.',
    },
    {
      id: 'cut_dti',
      label: 'Hypothesis B: Slash Debt-to-Income down to 20%',
      actionText: 'Aggressively pay down existing monthly debt',
      appliedChange: `DTI: ${Math.round(applicant.debt_to_income * 100)}% → 20%`,
      originalScore: baseScore,
      newScore: scoreLowDebt,
      flipped: scoreLowDebt >= 0.50 && baseScore < 0.50,
      isTrueSmokingGun: applicant.debt_to_income > 0.35,
      analysisText: applicant.debt_to_income > 0.35
        ? 'High debt was severely dragging down the monthly cash-flow calculation.'
        : 'Applicant already has a relatively low debt-to-income ratio.',
    },
    {
      id: 'boost_credit',
      label: 'Hypothesis C: Season Credit Score (+90 points)',
      actionText: 'Improve credit bureau score history',
      appliedChange: `Score: ${applicant.credit_score} → ${Math.min(820, applicant.credit_score + 90)}`,
      originalScore: baseScore,
      newScore: scoreCreditBoost,
      flipped: scoreCreditBoost >= 0.50 && baseScore < 0.50,
      isTrueSmokingGun: applicant.credit_score < 630,
      analysisText: applicant.credit_score < 630
        ? 'A sub-630 score triggers an automatic high-risk multiplier in the neural weights.'
        : 'Applicant already has a decent credit profile; credit is not the primary impediment.',
    },
    {
      id: 'cut_loan',
      label: 'Hypothesis D: Cut Loan Request by 50%',
      actionText: 'Request a much smaller principal',
      appliedChange: `Loan: $${applicant.loan_amount.toLocaleString()} → $${appHalfLoan.loan_amount.toLocaleString()}`,
      originalScore: baseScore,
      newScore: scoreHalfLoan,
      flipped: scoreHalfLoan >= 0.50 && baseScore < 0.50,
      isTrueSmokingGun: applicant.loan_amount > applicant.income * 0.7,
      analysisText: applicant.loan_amount > applicant.income * 0.7
        ? 'Requesting less principal aligns borrowing safely within annual earning limits.'
        : 'Loan amount was already modest relative to applicant income.',
    },
  ];
}

/**
 * Finds actionable counterfactuals to achieve score >= 0.50 under original model
 * without altering immutable attributes.
 */
export function findActionableCounterfactuals(
  applicant: Applicant,
  model: TrustScoreModel
): ActionableCounterfactualOption[] {
  const options: ActionableCounterfactualOption[] = [];

  // 1. Credit Score Search
  for (let cs = applicant.credit_score + 5; cs <= 850; cs += 5) {
    const testApp = { ...applicant, credit_score: cs };
    const p = model.predict(testApp);
    if (p.approved) {
      options.push({
        featureName: 'Credit Score',
        originalValue: `${applicant.credit_score}`,
        requiredValue: `${cs}`,
        changeDescription: `Increase credit score by +${cs - applicant.credit_score} points (to ${cs})`,
        feasibility: cs > 780 ? 'Extreme / Unrealistic' : 'High Effort',
        newScore: p.score,
      });
      break;
    }
  }

  // 2. Debt-to-Income Search (Lower DTI)
  for (let dti = applicant.debt_to_income - 0.01; dti >= 0.05; dti -= 0.01) {
    const roundDti = Math.round(dti * 100) / 100;
    const testApp = { ...applicant, debt_to_income: roundDti };
    const p = model.predict(testApp);
    if (p.approved) {
      options.push({
        featureName: 'Debt-to-Income',
        originalValue: `${Math.round(applicant.debt_to_income * 100)}%`,
        requiredValue: `${Math.round(roundDti * 100)}%`,
        changeDescription: `Reduce debt load from ${Math.round(applicant.debt_to_income * 100)}% down to ${Math.round(roundDti * 100)}%`,
        feasibility: roundDti < 0.15 ? 'Extreme / Unrealistic' : 'Moderate Effort',
        newScore: p.score,
      });
      break;
    }
  }

  // 3. Annual Income Search
  for (let inc = applicant.income + 2000; inc <= 200000; inc += 2000) {
    const testApp = { ...applicant, income: inc };
    const p = model.predict(testApp);
    if (p.approved) {
      options.push({
        featureName: 'Annual Income',
        originalValue: `$${applicant.income.toLocaleString()}`,
        requiredValue: `$${inc.toLocaleString()}`,
        changeDescription: `Earn an additional +$${(inc - applicant.income).toLocaleString()} / year`,
        feasibility: (inc - applicant.income) > 25000 ? 'Extreme / Unrealistic' : 'High Effort',
        newScore: p.score,
      });
      break;
    }
  }

  // 4. Loan Amount Reduction
  for (let loan = applicant.loan_amount - 1000; loan >= 3000; loan -= 1000) {
    const testApp = { ...applicant, loan_amount: loan };
    const p = model.predict(testApp);
    if (p.approved) {
      options.push({
        featureName: 'Loan Amount',
        originalValue: `$${applicant.loan_amount.toLocaleString()}`,
        requiredValue: `$${loan.toLocaleString()}`,
        changeDescription: `Reduce requested loan from $${applicant.loan_amount.toLocaleString()} down to $${loan.toLocaleString()}`,
        feasibility: 'Moderate Effort',
        newScore: p.score,
      });
      break;
    }
  }

  return options;
}
