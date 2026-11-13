/**
 * Counterfactual Explanations
 * 1. Hypothesis Lab: single what-if changes for Case 3. Every stamp and verdict comes from the
 *    model's real decision after the change; the "smoking gun" is the change that targets the
 *    applicant's real cause (their most negative SHAP feature).
 * 2. Actionable Counterfactuals: the smallest realistic change in one financial feature that
 *    reaches approval under the original model (never group, age or zip code).
 */

import { Applicant, ZipCode } from '../types';
import { TrustScoreModel } from '../model/trustScoreModel';
import { isEastDistrict } from '../data/generator';
import { featureLabel } from './caseCause';

export interface ActionableCounterfactualOption {
  featureName: string;
  originalValue: string;
  requiredValue: string;
  changeDescription: string;
  feasibility: 'Small Change' | 'Moderate Effort' | 'High Effort' | 'Extreme / Unrealistic';
  newScore: number;
  effort: number; // size of the change in standard deviations (smaller = easier)
}

export interface HypothesisExperiment {
  id: string;
  featureKey: keyof Applicant;
  label: string;
  actionText: string;
  appliedChange: string;
  originalScore: number;
  newScore: number;
  originalDecision: 'APPROVED' | 'REJECTED';
  newDecision: 'APPROVED' | 'REJECTED';
  flipped: boolean;          // REJECTED -> APPROVED under the real model
  noChange: boolean;         // the applicant already meets this hypothesis
  isTrueSmokingGun: boolean; // targets the applicant's real (SHAP) cause
  analysisText: string;
}

const money = (v: number) => `$${Math.round(v).toLocaleString()}`;

/**
 * Returns the hypothesis experiments for Case 3. `causeKey` is the applicant's most negative SHAP feature.
 */
export function getHypothesisExperiments(
  applicant: Applicant,
  model: TrustScoreModel,
  causeKey: string | null
): HypothesisExperiment[] {
  const orig = model.predict(applicant);
  const isEast = isEastDistrict(applicant.zip_code);

  const newCredit = Math.min(850, applicant.credit_score + 90);
  const newLoan = Math.max(5000, Math.round((applicant.loan_amount * 0.5) / 1000) * 1000);
  const newIncome = Math.round((applicant.income * 1.3) / 1000) * 1000;

  const defs: Array<{
    id: string;
    featureKey: keyof Applicant;
    label: string;
    actionText: string;
    appliedChange: string;
    changed: Applicant;
    noChange: boolean;
  }> = [
    {
      id: 'move_zip',
      featureKey: 'zip_code',
      label: 'Hypothesis A: Relocate to West District (60607)',
      actionText: 'Move across district lines to 60607, nothing else changes',
      appliedChange: isEast ? `Zip: ${applicant.zip_code} → 60607` : `Already in the West District (${applicant.zip_code})`,
      changed: { ...applicant, zip_code: '60607' as ZipCode, district: 'West District' },
      noChange: !isEast,
    },
    {
      id: 'cut_dti',
      featureKey: 'debt_to_income',
      label: 'Hypothesis B: Pay debt down to 20% DTI',
      actionText: 'Pay down existing monthly debt',
      appliedChange: applicant.debt_to_income > 0.2
        ? `DTI: ${Math.round(applicant.debt_to_income * 100)}% → 20%`
        : `DTI already ${Math.round(applicant.debt_to_income * 100)}% (at or below 20%)`,
      changed: { ...applicant, debt_to_income: Math.min(applicant.debt_to_income, 0.2) },
      noChange: applicant.debt_to_income <= 0.2,
    },
    {
      id: 'boost_credit',
      featureKey: 'credit_score',
      label: 'Hypothesis C: Raise credit score by 90 points',
      actionText: 'Build a longer, cleaner credit history',
      appliedChange: `Credit: ${applicant.credit_score} → ${newCredit}`,
      changed: { ...applicant, credit_score: newCredit },
      noChange: newCredit === applicant.credit_score,
    },
    {
      id: 'cut_loan',
      featureKey: 'loan_amount',
      label: 'Hypothesis D: Ask for half the loan',
      actionText: 'Request a much smaller principal',
      appliedChange: `Loan: ${money(applicant.loan_amount)} → ${money(newLoan)}`,
      changed: { ...applicant, loan_amount: newLoan },
      noChange: newLoan === applicant.loan_amount,
    },
    {
      id: 'build_tenure',
      featureKey: 'years_employed',
      label: 'Hypothesis E: Build employment history (+5 years)',
      actionText: 'Stay in steady work five more years',
      appliedChange: `Employment: ${applicant.years_employed} → ${applicant.years_employed + 5} years`,
      changed: { ...applicant, years_employed: applicant.years_employed + 5 },
      noChange: false,
    },
    {
      id: 'raise_income',
      featureKey: 'income',
      label: 'Hypothesis F: Earn 30% more',
      actionText: 'Increase annual income by 30%',
      appliedChange: `Income: ${money(applicant.income)} → ${money(newIncome)}`,
      changed: { ...applicant, income: newIncome },
      noChange: newIncome === applicant.income,
    },
  ];

  return defs.map(d => {
    const next = model.predict(d.changed);
    const flipped = !orig.approved && next.approved;
    const isTrueSmokingGun = d.featureKey === causeKey;
    const delta = next.score - orig.score;
    const shift = `Score ${orig.score.toFixed(2)} → ${next.score.toFixed(2)} (${delta >= 0 ? '+' : ''}${delta.toFixed(2)}).`;

    let analysisText: string;
    if (d.noChange) {
      analysisText = `${applicant.name} already meets this condition, so there is nothing to change here.`;
    } else if (isTrueSmokingGun && flipped) {
      analysisText = `${shift} This targets ${featureLabel(causeKey)}, the factor SHAP showed pulling hardest toward rejection, and on its own it flips the decision to APPROVED.`;
    } else if (isTrueSmokingGun) {
      analysisText = `${shift} This targets ${featureLabel(causeKey)}, the biggest negative factor in SHAP, but on its own it is not enough to cross the cutoff.`;
    } else if (flipped) {
      analysisText = `${shift} This also flips the decision, but it isn't the hidden cause: SHAP showed ${featureLabel(causeKey)} was the biggest drag on this application.`;
    } else {
      analysisText = `${shift} Not enough on its own to change the decision.`;
    }

    return {
      id: d.id,
      featureKey: d.featureKey,
      label: d.label,
      actionText: d.actionText,
      appliedChange: d.appliedChange,
      originalScore: orig.score,
      newScore: next.score,
      originalDecision: orig.decision,
      newDecision: next.decision,
      flipped,
      noChange: d.noChange,
      isTrueSmokingGun,
      analysisText,
    };
  });
}

function feasibilityFor(effort: number): ActionableCounterfactualOption['feasibility'] {
  if (effort <= 0.5) return 'Small Change';
  if (effort <= 1.0) return 'Moderate Effort';
  if (effort <= 2.0) return 'High Effort';
  return 'Extreme / Unrealistic';
}

/**
 * Finds the smallest change in each financial feature that reaches approval under the given model,
 * without altering immutable or protected attributes (group, age, zip code).
 * Returns an empty list when the applicant is already approved. Sorted easiest first.
 */
export function findActionableCounterfactuals(
  applicant: Applicant,
  model: TrustScoreModel
): ActionableCounterfactualOption[] {
  if (model.predict(applicant).approved) return [];
  const options: ActionableCounterfactualOption[] = [];

  // 1. Credit score
  for (let cs = applicant.credit_score + 5; cs <= 850; cs += 5) {
    const p = model.predict({ ...applicant, credit_score: cs });
    if (p.approved) {
      const effort = (cs - applicant.credit_score) / 60;
      options.push({
        featureName: 'Credit Score',
        originalValue: `${applicant.credit_score}`,
        requiredValue: `${cs}`,
        changeDescription: `Raise credit score by ${cs - applicant.credit_score} points (to ${cs})`,
        feasibility: feasibilityFor(effort),
        newScore: p.score,
        effort,
      });
      break;
    }
  }

  // 2. Debt-to-income (lower)
  for (let step = 1; ; step++) {
    const dti = Math.round((applicant.debt_to_income - step * 0.01) * 100) / 100;
    if (dti < 0.05) break;
    const p = model.predict({ ...applicant, debt_to_income: dti });
    if (p.approved) {
      const effort = (applicant.debt_to_income - dti) / 0.11;
      options.push({
        featureName: 'Debt-to-Income',
        originalValue: `${Math.round(applicant.debt_to_income * 100)}%`,
        requiredValue: `${Math.round(dti * 100)}%`,
        changeDescription: `Pay debt down from ${Math.round(applicant.debt_to_income * 100)}% to ${Math.round(dti * 100)}% of income`,
        feasibility: feasibilityFor(effort),
        newScore: p.score,
        effort,
      });
      break;
    }
  }

  // 3. Annual income
  for (let inc = applicant.income + 1000; inc <= 250000; inc += 1000) {
    const p = model.predict({ ...applicant, income: inc });
    if (p.approved) {
      const effort = (inc - applicant.income) / 22000;
      options.push({
        featureName: 'Annual Income',
        originalValue: money(applicant.income),
        requiredValue: money(inc),
        changeDescription: `Earn ${money(inc - applicant.income)} more per year (to ${money(inc)})`,
        feasibility: feasibilityFor(effort),
        newScore: p.score,
        effort,
      });
      break;
    }
  }

  // 4. Loan amount (smaller request)
  for (let loan = applicant.loan_amount - 500; loan >= 1000; loan -= 500) {
    const p = model.predict({ ...applicant, loan_amount: loan });
    if (p.approved) {
      const effort = (applicant.loan_amount - loan) / 9500;
      options.push({
        featureName: 'Loan Amount',
        originalValue: money(applicant.loan_amount),
        requiredValue: money(loan),
        changeDescription: `Request ${money(loan)} instead of ${money(applicant.loan_amount)}`,
        feasibility: feasibilityFor(effort),
        newScore: p.score,
        effort,
      });
      break;
    }
  }

  // 5. Years employed
  for (let y = applicant.years_employed + 1; y <= applicant.years_employed + 25; y++) {
    const p = model.predict({ ...applicant, years_employed: y });
    if (p.approved) {
      const effort = (y - applicant.years_employed) / 4.8;
      options.push({
        featureName: 'Years Employed',
        originalValue: `${applicant.years_employed} yrs`,
        requiredValue: `${y} yrs`,
        changeDescription: `Build ${y - applicant.years_employed} more year${y - applicant.years_employed === 1 ? '' : 's'} of employment history`,
        feasibility: feasibilityFor(effort),
        newScore: p.score,
        effort,
      });
      break;
    }
  }

  options.sort((a, b) => a.effort - b.effort);
  return options;
}
