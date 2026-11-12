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
      // East district penalty proxy: 1 if East (redlined), 0 if West
      f.push(isEastDistrict(applicant.zip_code) ? 1.0 : -0.25);
    }
    return f;
  }

  // Train the model on training data
  public train(trainData: Applicant[], options: TrainModelOptions = {}) {
    this.includeZip = options.includeZip ?? this.includeZip;
    if (options.groupThresholds) {
      this.groupThresholds = { ...options.groupThresholds };
    }

    const inputDim = this.includeZip ? 7 : 6;
    const hiddenDim = 16;
    const lr = options.learningRate ?? 0.05;
    const epochs = options.epochs ?? 28;
    const sampleWeights = options.sampleWeights;

    // Seeded weight initialization
    let seed = 7;
    const nextRand = () => {
      let t = (seed += 0x6D2B79F5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 0.4 - 0.2;
    };

    this.weights = Array.from({ length: hiddenDim }, () =>
      Array.from({ length: inputDim }, () => nextRand())
    );
    this.bias1 = Array.from({ length: hiddenDim }, () => 0.05);
    this.weights2 = Array.from({ length: hiddenDim }, () => nextRand());
    this.bias2 = 0.0;

    // Feature matrix X and target y
    const X: number[][] = trainData.map(a => this.extractFeatures(a, this.includeZip));
    const y: number[] = trainData.map(a => a.historical_decision);
    const n = X.length;

    for (let epoch = 0; epoch < epochs; epoch++) {
      for (let i = 0; i < n; i++) {
        const xi = X[i];
        const yi = y[i];
        const sw = sampleWeights ? sampleWeights[i] : 1.0;

        // Forward pass
        const h: number[] = new Array(hiddenDim);
        const z1: number[] = new Array(hiddenDim);
        for (let j = 0; j < hiddenDim; j++) {
          let sum = this.bias1[j];
          for (let k = 0; k < inputDim; k++) {
            sum += this.weights[j][k] * xi[k];
          }
          z1[j] = sum;
          // Leaky ReLU
          h[j] = sum > 0 ? sum : 0.05 * sum;
        }

        let z2 = this.bias2;
        for (let j = 0; j < hiddenDim; j++) {
          z2 += this.weights2[j] * h[j];
        }
        const pred = 1 / (1 + Math.exp(-Math.max(-12, Math.min(12, z2))));

        // Backward pass (cross-entropy gradient)
        const error = (pred - yi) * sw;
        const gradZ2 = error;

        // Update second layer
        for (let j = 0; j < hiddenDim; j++) {
          const gradW2 = gradZ2 * h[j];
          this.weights2[j] -= lr * gradW2;

          // Backprop to hidden
          const dRelu = z1[j] > 0 ? 1.0 : 0.05;
          const gradH = gradZ2 * this.weights2[j] * dRelu;
          this.bias1[j] -= lr * gradH;
          for (let k = 0; k < inputDim; k++) {
            this.weights[j][k] -= lr * gradH * xi[k];
          }
        }
        this.bias2 -= lr * gradZ2;
      }
    }

    this.isTrained = true;
  }

  // Predict raw probability score [0, 1]
  public predictProbability(applicant: Applicant): number {
    const x = this.extractFeatures(applicant, this.includeZip);
    const hiddenDim = this.weights.length;
    const inputDim = x.length;

    let z2 = this.bias2;
    for (let j = 0; j < hiddenDim; j++) {
      let sum = this.bias1[j];
      for (let k = 0; k < inputDim; k++) {
        sum += this.weights[j][k] * x[k];
      }
      const h = sum > 0 ? sum : 0.05 * sum;
      z2 += this.weights2[j] * h;
    }

    const prob = 1 / (1 + Math.exp(-Math.max(-12, Math.min(12, z2))));
    return Math.round(prob * 1000) / 1000;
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
    model.train(trainSet, { epochs: 32, learningRate: 0.06 });
    cachedBaselineModel = model;
  }
  return cachedBaselineModel;
}
