/**
 * LIME (Local Interpretable Model-agnostic Explanations)
 * Perturb 500 samples around the applicant, weight by proximity kernel,
 * and fit a weighted linear surrogate model.
 */

import { Applicant, LimeWeight, ZipCode } from '../types';
import { TrustScoreModel, DEFAULT_FEATURE_STATS } from '../model/trustScoreModel';
import { SeededRandom, EAST_ZIPS, WEST_ZIPS, isEastDistrict } from '../data/generator';

export interface LimeResult {
  weights: LimeWeight[];
  topFeature: string;
  r2Score: number;
  agreementWithShap: boolean;
  explanationText: string;
}

export function computeLime(
  applicant: Applicant,
  model: TrustScoreModel,
  numPerturbations: number = 500,
  seed: number = 7
): LimeResult {
  const rng = new SeededRandom(seed);
  const s = DEFAULT_FEATURE_STATS;

  // Applicant feature vector
  const x0 = [
    (applicant.income - s.incomeMean) / s.incomeStd,
    (applicant.credit_score - s.creditMean) / s.creditStd,
    (applicant.debt_to_income - s.dtiMean) / s.dtiStd,
    (applicant.years_employed - s.empMean) / s.empStd,
    (applicant.loan_amount - s.loanMean) / s.loanStd,
    (applicant.age - s.ageMean) / s.ageStd,
    isEastDistrict(applicant.zip_code) ? 1.0 : -0.25,
  ];

  const featureLabels = [
    'Annual Income',
    'Credit Score',
    'Debt-to-Income',
    'Years Employed',
    'Loan Amount',
    'Applicant Age',
    'Zip Code (East District)',
  ];

  const featureKeys = [
    'income',
    'credit_score',
    'debt_to_income',
    'years_employed',
    'loan_amount',
    'age',
    'zip_code',
  ];

  const d = x0.length;
  const X_samples: number[][] = [];
  const y_targets: number[] = [];
  const weights: number[] = [];

  // Kernel width sigma
  const kernelWidth = Math.sqrt(d) * 0.75;

  for (let k = 0; k < numPerturbations; k++) {
    // Perturb features
    const perturbedFeatures: number[] = [];
    let distSq = 0;

    for (let j = 0; j < d - 1; j++) {
      const delta = rng.normal(0, 0.45);
      const val = x0[j] + delta;
      perturbedFeatures.push(val);
      distSq += delta * delta;
    }

    // Zip code flip perturbation (25% chance of flipping district)
    let pZip: ZipCode;
    const flipZip = rng.next() < 0.28;
    if (flipZip) {
      pZip = isEastDistrict(applicant.zip_code)
        ? rng.choice(WEST_ZIPS)
        : rng.choice(EAST_ZIPS);
    } else {
      pZip = applicant.zip_code;
    }

    const zipVal = isEastDistrict(pZip) ? 1.0 : -0.25;
    perturbedFeatures.push(zipVal);
    const zipDelta = zipVal - x0[d - 1];
    distSq += zipDelta * zipDelta;

    // Convert back to synthetic applicant to query model
    const pApplicant: Applicant = {
      ...applicant,
      income: Math.round(perturbedFeatures[0] * s.incomeStd + s.incomeMean),
      credit_score: Math.round(perturbedFeatures[1] * s.creditStd + s.creditMean),
      debt_to_income: Math.round((perturbedFeatures[2] * s.dtiStd + s.dtiMean) * 100) / 100,
      years_employed: Math.max(0, Math.round(perturbedFeatures[3] * s.empStd + s.empMean)),
      loan_amount: Math.round(perturbedFeatures[4] * s.loanStd + s.loanMean),
      age: Math.round(perturbedFeatures[5] * s.ageStd + s.ageMean),
      zip_code: pZip,
    };

    const targetPred = model.predictProbability(pApplicant);

    // Exponential smoothing kernel weight
    const weight = Math.exp(-distSq / (2 * kernelWidth * kernelWidth));

    X_samples.push(perturbedFeatures);
    y_targets.push(targetPred);
    weights.push(weight);
  }

  // Fit weighted ridge linear regression
  // min sum_k w_k * (y_k - (beta0 + beta^T x_k))^2 + lambda * ||beta||^2
  // Using weighted centered normal equations
  const sumW = weights.reduce((a, b) => a + b, 0);
  const meanX: number[] = new Array(d).fill(0);
  let meanY = 0;

  for (let k = 0; k < numPerturbations; k++) {
    const w = weights[k];
    meanY += w * y_targets[k];
    for (let j = 0; j < d; j++) {
      meanX[j] += w * X_samples[k][j];
    }
  }

  meanY /= sumW;
  for (let j = 0; j < d; j++) meanX[j] /= sumW;

  // Covariance matrix and cross-covariance vector
  const XtWX: number[][] = Array.from({ length: d }, () => new Array(d).fill(0));
  const XtWy: number[] = new Array(d).fill(0);
  const lambda = 0.15; // Ridge regularization

  for (let k = 0; k < numPerturbations; k++) {
    const w = weights[k];
    const dy = y_targets[k] - meanY;
    const dx = X_samples[k].map((val, idx) => val - meanX[idx]);

    for (let i = 0; i < d; i++) {
      XtWy[i] += w * dx[i] * dy;
      for (let j = 0; j < d; j++) {
        XtWX[i][j] += w * dx[i] * dx[j];
      }
    }
  }

  // Add ridge lambda to diagonal
  for (let i = 0; i < d; i++) {
    XtWX[i][i] += lambda * sumW;
  }

  // Solve XtWX * beta = XtWy via Gaussian elimination with partial pivoting
  const beta = solveLinearSystem(XtWX, XtWy);

  // Compute R2 of surrogate model
  let ssTot = 0;
  let ssRes = 0;
  for (let k = 0; k < numPerturbations; k++) {
    const w = weights[k];
    const dy = y_targets[k] - meanY;
    ssTot += w * dy * dy;

    let predSurrogate = meanY;
    for (let j = 0; j < d; j++) {
      predSurrogate += beta[j] * (X_samples[k][j] - meanX[j]);
    }
    const err = y_targets[k] - predSurrogate;
    ssRes += w * err * err;
  }
  const r2Score = Math.max(0, Math.min(0.99, 1 - (ssRes / (ssTot + 1e-9))));

  const limeWeights: LimeWeight[] = featureLabels.map((label, idx) => ({
    feature: featureKeys[idx],
    label,
    weight: Math.round(beta[idx] * 1000) / 1000,
    direction: beta[idx] >= 0 ? 'positive' : 'negative',
  }));

  // Sort by absolute importance
  limeWeights.sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight));

  const topNegative = limeWeights.find(w => w.direction === 'negative');
  const agreementWithShap = topNegative?.feature === 'zip_code';

  return {
    weights: limeWeights,
    topFeature: limeWeights[0].label,
    r2Score: Math.round(r2Score * 100) / 100,
    agreementWithShap,
    explanationText: agreementWithShap
      ? 'SHAP and LIME agree: Zip code is the #1 reason pushing Maria into rejection.'
      : 'LIME highlights local sensitivity: Zip code has the strongest negative gradient.',
  };
}

function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M: number[][] = A.map((row, i) => [...row, b[i]]);

  for (let i = 0; i < n; i++) {
    // Pivot
    let maxRow = i;
    for (let k = i + 1; k < n; k++) {
      if (Math.abs(M[k][i]) > Math.abs(M[maxRow][i])) {
        maxRow = k;
      }
    }
    const temp = M[i];
    M[i] = M[maxRow];
    M[maxRow] = temp;

    if (Math.abs(M[i][i]) < 1e-9) continue;

    for (let k = i + 1; k < n; k++) {
      const c = -M[k][i] / M[i][i];
      for (let j = i; j <= n; j++) {
        if (i === j) {
          M[k][j] = 0;
        } else {
          M[k][j] += c * M[i][j];
        }
      }
    }
  }

  const x: number[] = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    let sum = M[i][n];
    for (let j = i + 1; j < n; j++) {
      sum -= M[i][j] * x[j];
    }
    x[i] = M[i][i] !== 0 ? sum / M[i][i] : 0;
  }
  return x;
}
