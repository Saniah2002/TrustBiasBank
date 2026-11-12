import { SeededRandom, isEastDistrict, EAST_ZIPS, WEST_ZIPS } from './src/data/generator';
import { computeExactShap } from './src/explain/shap';
import { Applicant } from './src/types';

export class StandaloneNN {
  public weights: number[][];
  public bias1: number[];
  public weights2: number[];
  public bias2: number;
  public includeZip: boolean;
  public groupThresholds = { 'Group A': 0.50, 'Group B': 0.50 };

  constructor(includeZip = true) {
    this.includeZip = includeZip;
    const inputDim = includeZip ? 7 : 6;
    const hiddenDim = 16;
    this.weights = Array.from({ length: hiddenDim }, () => new Array(inputDim).fill(0));
    this.bias1 = new Array(hiddenDim).fill(0);
    this.weights2 = new Array(hiddenDim).fill(0);
    this.bias2 = 0;
  }

  extractFeatures(a: any, includeZip = this.includeZip): number[] {
    const f = [
      (a.income - 62000) / 22000,
      (a.credit_score - 680) / 60,
      (a.debt_to_income - 0.30) / 0.11,
      (a.years_employed - 7.5) / 4.8,
      (a.loan_amount - 21000) / 9500,
      (a.age - 39) / 11,
    ];
    if (includeZip) {
      f.push(isEastDistrict(a.zip_code) ? 1.0 : 0.0);
    }
    return f;
  }

  train(trainData: any[], opts: { epochs?: number; lr?: number; l2?: number } = {}) {
    const epochs = opts.epochs ?? 26;
    const lr = opts.lr ?? 0.009;
    const l2 = opts.l2 ?? 0.001;
    const inputDim = this.includeZip ? 7 : 6;
    const hiddenDim = 16;

    let seed = 42;
    const nextR = () => {
      let t = (seed += 0x6D2B79F5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * 2 - 1;
    };

    const s1 = Math.sqrt(2 / inputDim);
    this.weights = Array.from({ length: hiddenDim }, () =>
      Array.from({ length: inputDim }, () => nextR() * s1)
    );
    this.bias1 = new Array(hiddenDim).fill(0.01);
    const s2 = Math.sqrt(2 / hiddenDim);
    this.weights2 = Array.from({ length: hiddenDim }, () => nextR() * s2);
    this.bias2 = 0.0;

    const X = trainData.map(a => this.extractFeatures(a, this.includeZip));
    const y = trainData.map(a => a.historical_decision);
    const n = X.length;

    for (let epoch = 0; epoch < epochs; epoch++) {
      for (let i = 0; i < n; i++) {
        const xi = X[i];
        const yi = y[i];

        const h = new Array(hiddenDim);
        const z1 = new Array(hiddenDim);
        for (let j = 0; j < hiddenDim; j++) {
          let sum = this.bias1[j];
          for (let k = 0; k < inputDim; k++) sum += this.weights[j][k] * xi[k];
          z1[j] = sum;
          h[j] = sum > 0 ? sum : 0.05 * sum;
        }

        let z2 = this.bias2;
        for (let j = 0; j < hiddenDim; j++) z2 += this.weights2[j] * h[j];
        const pred = 1 / (1 + Math.exp(-Math.max(-10, Math.min(10, z2))));

        const error = pred - yi;
        const gradZ2 = Math.max(-2, Math.min(2, error));

        const oldWeights2 = [...this.weights2];

        for (let j = 0; j < hiddenDim; j++) {
          const gradW2 = gradZ2 * h[j] + l2 * this.weights2[j];
          this.weights2[j] -= lr * Math.max(-2, Math.min(2, gradW2));

          const dRelu = z1[j] > 0 ? 1.0 : 0.05;
          const gradH = gradZ2 * oldWeights2[j] * dRelu;
          const clippedGradH = Math.max(-2, Math.min(2, gradH));
          this.bias1[j] -= lr * clippedGradH;

          for (let k = 0; k < inputDim; k++) {
            const gradW1 = clippedGradH * xi[k] + l2 * this.weights[j][k];
            this.weights[j][k] -= lr * Math.max(-2, Math.min(2, gradW1));
          }
        }
        this.bias2 -= lr * gradZ2;
      }
    }
  }

  predictProbability(a: any): number {
    const x = this.extractFeatures(a, this.includeZip);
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
    const prob = 1 / (1 + Math.exp(-Math.max(-10, Math.min(10, z2))));
    return Math.round(prob * 1000) / 1000;
  }

  predict(a: any) {
    const score = this.predictProbability(a);
    const threshold = this.groupThresholds[a.group as 'Group A' | 'Group B'] ?? 0.50;
    const approved = score >= threshold;
    return { score, approved, decision: (approved ? 'APPROVED' : 'REJECTED') as 'APPROVED' | 'REJECTED' };
  }
}


