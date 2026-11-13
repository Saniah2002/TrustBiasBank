/**
 * TrustScore AI Model
 * A neural network with input normalization -> hidden ReLU layer -> sigmoid output,
 * trained on historical decisions using seeded optimization.
 */

import { Applicant, ModelPrediction } from '../types';
import { isEastDistrict } from '../data/generator';

export interface ModelFeatureStats {
  incomeMean: number;
  incomeStd: number;
  creditMean: number;
  creditStd: number;
  dtiMean: number;
  dtiStd: number;
  empMean: number;
  empStd: number;
  loanMean: number;
  loanStd: number;
  ageMean: number;
  ageStd: number;
}

export const DEFAULT_FEATURE_STATS: ModelFeatureStats = {
  incomeMean: 62000,
  incomeStd: 22000,
  creditMean: 680,
  creditStd: 60,
  dtiMean: 0.30,
  dtiStd: 0.11,
  empMean: 7.5,
  empStd: 4.8,
  loanMean: 21000,
  loanStd: 9500,
  ageMean: 39,
  ageStd: 11,
};

export interface TrainModelOptions {
  includeZip?: boolean;
  sampleWeights?: number[];
  groupThresholds?: { 'Group A': number; 'Group B': number };
  epochs?: number;
  learningRate?: number;
  l2?: number;
}

export class TrustScoreModel {
  public weights: number[][]; // [hiddenDim, inputDim]
  public bias1: number[];      // [hiddenDim]
  public weights2: number[];   // [hiddenDim]
  public bias2: number;
  public includeZip: boolean;
  public groupThresholds: { 'Group A': number; 'Group B': number };
  public featureNames: string[];
  public isTrained: boolean = false;

  constructor(includeZip: boolean = true) {
    this.includeZip = includeZip;
    this.groupThresholds = { 'Group A': 0.50, 'Group B': 0.50 };
    this.featureNames = [
      'income',
      'credit_score',
      'debt_to_income',
      'years_employed',
      'loan_amount',
      'age',
    ];
    if (includeZip) {
      this.featureNames.push('zip_code');
    }

    const inputDim = this.featureNames.length;
    const hiddenDim = 16;

    this.weights = Array.from({ length: hiddenDim }, () =>
      Array.from({ length: inputDim }, () => 0)
    );
    this.bias1 = new Array(hiddenDim).fill(0);
    this.weights2 = new Array(hiddenDim).fill(0);
    this.bias2 = 0;
  }

  // Extract feature vector from applicant
  public extractFeatures(applicant: Applicant, includeZip: boolean = this.includeZip): number[] {
    const s = DEFAULT_FEATURE_STATS;
    const f: number[] = [
      (applicant.income - s.incomeMean) / s.incomeStd,
      (applicant.credit_score - s.creditMean) / s.creditStd,
      (applicant.debt_to_income - s.dtiMean) / s.dtiStd,
      (applicant.years_employed - s.empMean) / s.empStd,
      (applicant.loan_amount - s.loanMean) / s.loanStd,
      (applicant.age - s.ageMean) / s.ageStd,
    ];

    if (includeZip) {
      // District indicator: 1 if East (historically redlined), 0 if West
      f.push(isEastDistrict(applicant.zip_code) ? 1.0 : 0.0);
    }
    return f;
  }

  // Train the model on training data.
  // Plain SGD with seeded shuffling, a decaying learning rate, L2 weight decay and
  // gradient clipping, so the output stays a smooth probability instead of saturating at 0 or 1.
  public train(trainData: Applicant[], options: TrainModelOptions = {}) {
    this.includeZip = options.includeZip ?? this.includeZip;
    if (options.groupThresholds) {
      this.groupThresholds = { ...options.groupThresholds };
    }

    const inputDim = this.includeZip ? 7 : 6;
    const hiddenDim = 16;
    const baseLr = options.learningRate ?? 0.02;
    const epochs = options.epochs ?? 40;
    const l2 = options.l2 ?? 0.0005;
    const clip = 5.0;
    const sampleWeights = options.sampleWeights;

    // Seeded weight initialization (mulberry32, seed 7)
    let seed = 7;
    const nextUnit = () => {
      let t = (seed += 0x6D2B79F5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const initScale1 = Math.sqrt(2 / inputDim);
    const initScale2 = Math.sqrt(1 / hiddenDim);

    this.weights = Array.from({ length: hiddenDim }, () =>
      Array.from({ length: inputDim }, () => (nextUnit() * 2 - 1) * initScale1)
    );
    this.bias1 = Array.from({ length: hiddenDim }, () => 0.01);
    this.weights2 = Array.from({ length: hiddenDim }, () => (nextUnit() * 2 - 1) * initScale2);
    this.bias2 = 0.0;

    // Feature matrix X and target y
    const X: number[][] = trainData.map(a => this.extractFeatures(a, this.includeZip));
    const y: number[] = trainData.map(a => a.historical_decision);
    const n = X.length;
    const order = Array.from({ length: n }, (_, i) => i);
    const clamp = (v: number) => Math.max(-clip, Math.min(clip, v));

    const h: number[] = new Array(hiddenDim);
    const z1: number[] = new Array(hiddenDim);

    // Monotonic constraints (standard practice for credit models): output weights stay >= 0
    // and each financial input keeps a fixed sign, so a better credit score, lower debt,
    // higher income, longer employment or smaller loan can never LOWER the score.
    // Age is unconstrained. The zip indicator is constrained to be non-positive.
    const signs = this.getMonotoneSigns();
    const project = () => {
      for (let j = 0; j < hiddenDim; j++) {
        if (this.weights2[j] < 0) this.weights2[j] = 0;
        for (let k = 0; k < inputDim; k++) {
          const sg = signs[k];
          if (sg !== 0 && this.weights[j][k] * sg < 0) this.weights[j][k] = 0;
        }
      }
    };
    // Start from a feasible point
    for (let j = 0; j < hiddenDim; j++) {
      this.weights2[j] = Math.abs(this.weights2[j]);
      for (let k = 0; k < inputDim; k++) {
        if (signs[k] !== 0) this.weights[j][k] = Math.abs(this.weights[j][k]) * signs[k];
      }
    }

    for (let epoch = 0; epoch < epochs; epoch++) {
      // Seeded Fisher-Yates shuffle each epoch
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(nextUnit() * (i + 1));
        const tmp = order[i];
        order[i] = order[j];
        order[j] = tmp;
      }
      const lr = baseLr / (1 + epoch * 0.08);

      for (const i of order) {
        const xi = X[i];
        const yi = y[i];
        const sw = sampleWeights ? sampleWeights[i] : 1.0;

        // Forward pass
        for (let j = 0; j < hiddenDim; j++) {
          let sum = this.bias1[j];
          for (let k = 0; k < inputDim; k++) {
            sum += this.weights[j][k] * xi[k];
          }
          z1[j] = sum;
          h[j] = sum > 0 ? sum : 0.05 * sum; // Leaky ReLU
        }

        let z2 = this.bias2;
        for (let j = 0; j < hiddenDim; j++) {
          z2 += this.weights2[j] * h[j];
        }
        const pred = 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z2))));

        // Backward pass (binary cross-entropy): dL/dz2 = pred - y
        const gradZ2 = clamp((pred - yi) * sw);

        for (let j = 0; j < hiddenDim; j++) {
          const w2Old = this.weights2[j];
          // Hidden-layer gradient uses the output weight from BEFORE this update
          const dRelu = z1[j] > 0 ? 1.0 : 0.05;
          const gradH = clamp(gradZ2 * w2Old * dRelu);

          this.weights2[j] -= lr * (clamp(gradZ2 * h[j]) + l2 * w2Old);
          this.bias1[j] -= lr * gradH;
          for (let k = 0; k < inputDim; k++) {
            this.weights[j][k] -= lr * (gradH * xi[k] + l2 * this.weights[j][k]);
          }
        }
        this.bias2 -= lr * gradZ2;
        project();
      }
    }

    this.isTrained = true;
  }

  // +1: score may only rise with this feature, -1: only fall, 0: unconstrained
  private getMonotoneSigns(): number[] {
    // income, credit_score, debt_to_income, years_employed, loan_amount, age, [zip East]
    const signs = [1, 1, -1, 1, -1, 0];
    if (this.includeZip) signs.push(-1);
    return signs;
  }

  // Average binary cross-entropy against historical decisions (used by the self-check)
  public logLoss(data: Applicant[]): number {
    let sum = 0;
    for (const a of data) {
      const p = Math.min(1 - 1e-6, Math.max(1e-6, this.predictRaw(a)));
      sum += a.historical_decision === 1 ? -Math.log(p) : -Math.log(1 - p);
    }
    return sum / data.length;
  }

  // Unrounded probability
  public predictRaw(applicant: Applicant): number {
    const x = this.extractFeatures(applicant, this.includeZip);
    const hiddenDim = this.weights.length;
    const inputDim = x.length;

    let z2 = this.bias2;
    for (let j = 0; j < hiddenDim; j++) {
      let sum = this.bias1[j];
      for (let k = 0; k < inputDim; k++) {
        sum += this.weights[j][k] * x[k];
      }
      const hj = sum > 0 ? sum : 0.05 * sum;
      z2 += this.weights2[j] * hj;
    }
    return 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z2))));
  }

  // Predict probability score [0, 1], rounded to 3 decimals for display
  public predictProbability(applicant: Applicant): number {
    return Math.round(this.predictRaw(applicant) * 1000) / 1000;
  }

  // Predict score and binary decision
  public predict(applicant: Applicant): ModelPrediction {
    const score = this.predictProbability(applicant);
    const threshold = this.groupThresholds[applicant.group] ?? 0.50;
    const approved = score >= threshold;
    return {
      score,
      approved,
      decision: approved ? 'APPROVED' : 'REJECTED',
    };
  }
}

// Global cached trained models
let cachedBaselineModel: TrustScoreModel | null = null;

export function getBaselineModel(trainSet: Applicant[]): TrustScoreModel {
  if (!cachedBaselineModel) {
    const model = new TrustScoreModel(true);
    model.train(trainSet);
    cachedBaselineModel = model;
  }
  return cachedBaselineModel;
}
