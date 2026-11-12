import { SeededRandom, isEastDistrict, EAST_ZIPS, WEST_ZIPS } from './src/data/generator';
import { computeExactShap } from './src/explain/shap';
import { Applicant } from './src/types';

class FixedNN {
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
      // Let's test standard 1.0 vs 0.0 or centered
      f.push(isEastDistrict(a.zip_code) ? 1.0 : 0.0);
    }
    return f;
  }

  train(trainData: any[], opts: { epochs?: number; lr?: number; l2?: number } = {}) {
    const epochs = opts.epochs ?? 25;
    const lr = opts.lr ?? 0.01;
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

// Search for exact match
function testRun() {
  for (const lr of [0.007, 0.008, 0.009, 0.01, 0.012]) {
    for (const epochs of [20, 24, 28, 30]) {
      for (const eastPenalty of [-1.15, -1.25, -1.35, -1.45]) {
        for (const baseHist of [0.55, 0.60, 0.65, 0.70]) {
          const rng = new SeededRandom(7);
          const data: any[] = [];
          for (let i = 0; i < 2000; i++) {
            const group = rng.next() < 0.65 ? 'Group A' : 'Group B';
            let zip_code: any;
            if (group === 'Group B') {
              zip_code = rng.next() < 0.80 ? rng.choice(EAST_ZIPS) : rng.choice(WEST_ZIPS);
            } else {
              zip_code = rng.next() < 0.80 ? rng.choice(WEST_ZIPS) : rng.choice(EAST_ZIPS);
            }
            const isEast = isEastDistrict(zip_code);

            const income = Math.round(Math.min(150000, Math.max(20000, rng.normal(62000, 22000))) / 500) * 500;
            const credit_score = Math.round(Math.min(820, Math.max(500, rng.normal(680, 58))));
            const debt_to_income = Math.round(Math.min(0.60, Math.max(0.05, rng.normal(0.30, 0.11))) * 100) / 100;
            const years_employed = Math.round(Math.min(25, Math.max(0, rng.normal(7.5, 4.8))));
            const loan_amount = Math.round(Math.min(50000, Math.max(5000, rng.normal(21000, 9500))) / 500) * 500;
            const age = Math.round(Math.min(70, Math.max(21, rng.normal(39, 11))));

            const credit_norm = (credit_score - 680) / 60;
            const dti_norm = (debt_to_income - 0.30) / 0.11;
            const income_norm = (income - 62000) / 22000;
            const emp_norm = (years_employed - 7.5) / 4.8;
            const loan_norm = (loan_amount - 21000) / 9500;

            const logOddsRepaid = 0.45 
              + 1.35 * credit_norm 
              - 1.15 * dti_norm 
              + 0.50 * income_norm 
              + 0.35 * emp_norm 
              - 0.30 * loan_norm;
            const probRepaid = 1 / (1 + Math.exp(-logOddsRepaid));
            const repaid = rng.next() < probRepaid ? 1 : 0;

            const pen = isEast ? eastPenalty : 0.0;
            const logOddsHist = baseHist
              + 1.35 * credit_norm 
              - 1.15 * dti_norm 
              + 0.50 * income_norm 
              + 0.35 * emp_norm 
              - 0.30 * loan_norm
              + pen;
            const probHist = 1 / (1 + Math.exp(-logOddsHist));
            const historical_decision = rng.next() < probHist ? 1 : 0;

            data.push({
              id: `app-${i}`,
              name: `App ${i}`,
              income,
              credit_score,
              debt_to_income,
              years_employed,
              loan_amount,
              age,
              zip_code,
              group,
              repaid,
              historical_decision
            });
          }

          const splitIndex = Math.floor(data.length * 0.80);
          const trainSet = data.slice(5, splitIndex);
          const testSet = data.slice(splitIndex);

          const model = new FixedNN(true);
          model.train(trainSet, { epochs, lr });

          let tA = 0, tAAppr = 0, tB = 0, tBAppr = 0, tAccRep = 0;
          for (const a of testSet) {
            const p = model.predict(a);
            if (a.group === 'Group A') {
              tA++;
              if (p.approved) tAAppr++;
            } else {
              tB++;
              if (p.approved) tBAppr++;
            }
            if ((p.approved ? 1 : 0) === a.repaid) tAccRep++;
          }

          const rA = tAAppr / tA;
          const rB = tBAppr / tB;
          const di = rB / rA;
          const acc = tAccRep / testSet.length;

          const maria = {
            name: 'Maria Santos',
            income: 58000,
            credit_score: 712,
            debt_to_income: 0.28,
            years_employed: 4,
            loan_amount: 15000,
            age: 34,
            zip_code: '60602',
            group: 'Group B',
          };
          const mariaScore = model.predictProbability(maria);

          if (
            Math.abs(rA - 0.62) <= 0.02 &&
            Math.abs(rB - 0.38) <= 0.02 &&
            Math.abs(di - 0.61) <= 0.03 &&
            Math.abs(acc - 0.80) <= 0.03 &&
            Math.abs(mariaScore - 0.44) <= 0.04
          ) {
            console.log(`BULLSEYE! lr=${lr}, ep=${epochs}, east=${eastPenalty}, baseHist=${baseHist} => GrpA=${(rA*100).toFixed(1)}%, GrpB=${(rB*100).toFixed(1)}%, DI=${di.toFixed(3)}, Acc=${(acc*100).toFixed(1)}%, Maria=${mariaScore}`);
            return;
          }
        }
      }
    }
  }
  console.log('Search finished without exact bullseye, testing next window');
}

testRun();
