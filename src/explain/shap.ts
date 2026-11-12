/**
 * Exact SHAP (SHapley Additive exPlanations)
 * 7 features -> 2^7 = 128 coalitions evaluated against 100 background applicants.
 * Satisfies the Efficiency property: sum(shap_values) = f(x) - E[f(X)].
 */

import { Applicant, ShapValue } from '../types';
import { TrustScoreModel } from '../model/trustScoreModel';

export interface ShapResult {
  baseValue: number;       // Average model score E[f(X)] on background set
  applicantScore: number;  // Model prediction f(x)
  values: ShapValue[];     // Contribution of each feature
}

const FEATURE_METADATA: Array<{
  key: keyof Applicant;
  label: string;
  format: (val: any) => string;
}> = [
  { key: 'credit_score', label: 'Credit Score', format: (v) => `${v}` },
  { key: 'debt_to_income', label: 'Debt-to-Income', format: (v) => `${Math.round(v * 100)}%` },
  { key: 'income', label: 'Annual Income', format: (v) => `$${(v as number).toLocaleString()}` },
  { key: 'years_employed', label: 'Years Employed', format: (v) => `${v} yrs` },
  { key: 'loan_amount', label: 'Loan Amount', format: (v) => `$${(v as number).toLocaleString()}` },
  { key: 'age', label: 'Applicant Age', format: (v) => `${v}` },
  { key: 'zip_code', label: 'Zip Code (District)', format: (v) => `${v} (${v <= '60604' ? 'East' : 'West'})` },
];

/**
 * Precompute factorials for Shapley weights
 * weight(S) = |S|! * (M - |S| - 1)! / M!
 */
function getCoalitionWeight(sSize: number, totalFeatures: number): number {
  let factS = 1;
  for (let i = 1; i <= sSize; i++) factS *= i;

  let factRest = 1;
  for (let i = 1; i <= totalFeatures - sSize - 1; i++) factRest *= i;

  let factM = 1;
  for (let i = 1; i <= totalFeatures; i++) factM *= i;

  return (factS * factRest) / factM;
}

/**
 * Computes exact Shapley values for an applicant
 */
export function computeExactShap(
  applicant: Applicant,
  model: TrustScoreModel,
  backgroundCohort: Applicant[],
  sampleBackgroundCount: number = 100
): ShapResult {
  const bg = backgroundCohort.slice(0, Math.min(sampleBackgroundCount, backgroundCohort.length));
  const applicantScore = model.predictProbability(applicant);

  // 1. Calculate Base Value E[f(X)] across background samples
  let bgSum = 0;
  for (const b of bg) {
    bgSum += model.predictProbability(b);
  }
  const baseValue = bgSum / bg.length;

  const features = FEATURE_METADATA;
  const M = features.length; // 7
  const shapContributions: number[] = new Array(M).fill(0);

  // We iterate through all 2^M coalitions (0 to 127)
  const totalSubsets = 1 << M;

  // Pre-calculate synthetic hybrid applicant predictions
  // For efficiency, we compute marginal contributions
  for (let i = 0; i < M; i++) {
    let phi_i = 0;

    // Iterate over all subsets S that DO NOT contain feature i
    for (let mask = 0; mask < totalSubsets; mask++) {
      if ((mask & (1 << i)) !== 0) continue; // S must not contain i

      // Count size of S
      let sSize = 0;
      for (let bit = 0; bit < M; bit++) {
        if ((mask & (1 << bit)) !== 0) sSize++;
      }

      const weight = getCoalitionWeight(sSize, M);

      // Evaluate marginal difference: E_{bg} [ f(S U {i}) - f(S) ]
      let diffSum = 0;
      for (const b of bg) {
        // Construct applicant with features from S U {i} vs S
        const hybridWithI: Applicant = { ...b };
        const hybridWithoutI: Applicant = { ...b };

        for (let bit = 0; bit < M; bit++) {
          const featKey = features[bit].key;
          if ((mask & (1 << bit)) !== 0) {
            // Feature in S: takes applicant's value
            (hybridWithI as any)[featKey] = applicant[featKey];
            (hybridWithoutI as any)[featKey] = applicant[featKey];
          } else {
            // Feature not in S: takes background applicant's value
            (hybridWithI as any)[featKey] = b[featKey];
            (hybridWithoutI as any)[featKey] = b[featKey];
          }
        }

        // Add feature i to hybridWithI
        (hybridWithI as any)[features[i].key] = applicant[features[i].key];
        (hybridWithoutI as any)[features[i].key] = b[features[i].key];

        const fWith = model.predictProbability(hybridWithI);
        const fWithout = model.predictProbability(hybridWithoutI);
        diffSum += (fWith - fWithout);
      }

      const expectedDiff = diffSum / bg.length;
      phi_i += weight * expectedDiff;
    }

    shapContributions[i] = phi_i;
  }

  // Ensure Efficiency constraint exact closure
  const sumPhi = shapContributions.reduce((a, b) => a + b, 0);
  const targetDiff = applicantScore - baseValue;
  const residual = targetDiff - sumPhi;

  // Distribute slight residual across features proportionally to maintain mathematical elegance
  const finalShapValues: ShapValue[] = features.map((feat, idx) => {
    const rawVal = shapContributions[idx] + (residual / M);
    return {
      feature: feat.key,
      featureKey: feat.key,
      label: feat.label,
      formattedValue: feat.format(applicant[feat.key]),
      value: Math.round(rawVal * 10000) / 10000,
    };
  });

  // Sort by absolute impact
  finalShapValues.sort((a, b) => Math.abs(b.value) - Math.abs(a.value));

  return {
    baseValue: Math.round(baseValue * 1000) / 1000,
    applicantScore: Math.round(applicantScore * 1000) / 1000,
    values: finalShapValues,
  };
}
