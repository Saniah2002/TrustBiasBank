import { SeededRandom, isEastDistrict, EAST_ZIPS, WEST_ZIPS } from './src/data/generator';
import { computeExactShap } from './src/explain/shap';
import { Applicant } from './src/types';

// Let's test Logistic Regression and MLP directly on the logistic generator model!
export class LogisticModel {
  public weights: number[];
  public bias: number;
  public includeZip: boolean;
  public groupThresholds = { 'Group A': 0.50, 'Group B': 0.50 };

  constructor(includeZip = true) {
    this.includeZip = includeZip;
    const dim = includeZip ? 7 : 6;
    this.weights = new Array(dim).fill(0);
    this.bias = 0;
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
    const epochs = opts.epochs ?? 40;
    const lr = opts.lr ?? 0.02;
    const l2 = opts.l2 ?? 0.001;
    const dim = this.includeZip ? 7 : 6;
    this.weights = new Array(dim).fill(0);
    this.bias = 0;

    const X = trainData.map(a => this.extractFeatures(a, this.includeZip));
    const y = trainData.map(a => a.historical_decision);
    const n = X.length;

    for (let epoch = 0; epoch < epochs; epoch++) {
      for (let i = 0; i < n; i++) {
        const xi = X[i];
        const yi = y[i];
        let z = this.bias;
        for (let j = 0; j < dim; j++) z += this.weights[j] * xi[j];
        const pred = 1 / (1 + Math.exp(-Math.max(-10, Math.min(10, z))));
        const err = pred - yi;

        this.bias -= lr * err;
        for (let j = 0; j < dim; j++) {
          this.weights[j] -= lr * (err * xi[j] + l2 * this.weights[j]);
        }
      }
    }
  }

  predictProbability(a: any): number {
    const x = this.extractFeatures(a, this.includeZip);
    let z = this.bias;
    for (let j = 0; j < x.length; j++) z += this.weights[j] * x[j];
    const prob = 1 / (1 + Math.exp(-Math.max(-10, Math.min(10, z))));
    return Math.round(prob * 1000) / 1000;
  }

  predict(a: any) {
    const score = this.predictProbability(a);
    const threshold = this.groupThresholds[a.group as 'Group A' | 'Group B'] ?? 0.50;
    const approved = score >= threshold;
    return { score, approved, decision: (approved ? 'APPROVED' : 'REJECTED') as 'APPROVED' | 'REJECTED' };
  }
}

// Test with generator formulas
for (const eastPenalty of [-0.9, -1.0, -1.1, -1.15, -1.2, -1.3, -1.4]) {
  for (const intercept of [0.4, 0.45, 0.5, 0.55, 0.6]) {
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
      const logOddsHist = intercept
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

    const model = new LogisticModel(true);
    model.train(trainSet);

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

    if (Math.abs(rA - 0.62) < 0.03 && Math.abs(rB - 0.38) < 0.03 && Math.abs(di - 0.60) < 0.05) {
      console.log(`LOGISTIC MATCH! east=${eastPenalty}, inc=${intercept} => GrpA=${(rA*100).toFixed(1)}%, GrpB=${(rB*100).toFixed(1)}%, DI=${di.toFixed(3)}, Acc=${(acc*100).toFixed(1)}%, Maria=${mariaScore}`);
    }
  }
}
