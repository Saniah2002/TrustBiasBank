import { SeededRandom, isEastDistrict, EAST_ZIPS, WEST_ZIPS } from './src/data/generator';
import { computeExactShap } from './src/explain/shap';
import { Applicant } from './src/types';

class DetectiveNNStandalone {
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

// Maria: exact specified stats
const maria: Applicant = {
  id: 'case-maria',
  name: 'Maria Santos',
  income: 58000,
  credit_score: 712,
  debt_to_income: 0.28,
  years_employed: 4,
  loan_amount: 15000,
  age: 34,
  zip_code: '60602',
  district: 'East District',
  group: 'Group B',
  repaid: 1,
  historical_decision: 0,
  primaryRejectionCause: 'zip_code',
};

// Let's test a fine search for the other 4 candidates to land between 0.30 and 0.49
function run() {
  const jordanConfigs = [
    { income: 110000, credit_score: 720, debt_to_income: 0.41, years_employed: 7, loan_amount: 20000, age: 42 },
    { income: 105000, credit_score: 710, debt_to_income: 0.42, years_employed: 7, loan_amount: 21000, age: 42 },
    { income: 110000, credit_score: 715, debt_to_income: 0.43, years_employed: 8, loan_amount: 20000, age: 42 },
  ];

  const samiraConfigs = [
    { income: 58000, credit_score: 615, debt_to_income: 0.28, years_employed: 5, loan_amount: 22000, age: 26 },
    { income: 56000, credit_score: 620, debt_to_income: 0.29, years_employed: 5, loan_amount: 23000, age: 26 },
    { income: 54000, credit_score: 625, debt_to_income: 0.28, years_employed: 6, loan_amount: 22000, age: 26 },
  ];

  const marcusConfigs = [
    { income: 56000, credit_score: 665, debt_to_income: 0.31, years_employed: 6, loan_amount: 49000, age: 38 },
    { income: 58000, credit_score: 660, debt_to_income: 0.31, years_employed: 6, loan_amount: 49000, age: 38 },
    { income: 54000, credit_score: 670, debt_to_income: 0.30, years_employed: 7, loan_amount: 49000, age: 38 },
  ];

  const elenaConfigs = [
    { income: 52000, credit_score: 650, debt_to_income: 0.30, years_employed: 0, loan_amount: 23000, age: 27 },
    { income: 50000, credit_score: 655, debt_to_income: 0.30, years_employed: 0, loan_amount: 22000, age: 27 },
    { income: 53000, credit_score: 648, debt_to_income: 0.31, years_employed: 0, loan_amount: 24000, age: 27 },
  ];

  // Train one baseline dataset and model
  const rng = new SeededRandom(7);
  const dummyCurated = [maria];
  const data: Applicant[] = [...dummyCurated];

  const eastPenalty = -1.45;
  const baseHist = 0.75;

  for (let i = 1; i < 2000; i++) {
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

    const latent = 0.95 * credit_norm - 0.85 * dti_norm + 0.35 * income_norm + 0.28 * emp_norm - 0.22 * loan_norm;

    const repaid: 0 | 1 = (latent + 0.42 + rng.normal(0, 0.44) > 0) ? 1 : 0;
    const pen = isEast ? eastPenalty : 0.0;
    const historical_decision: 0 | 1 = (latent + baseHist + pen + rng.normal(0, 0.44) > 0) ? 1 : 0;

    data.push({
      id: `app-${i}`,
      name: `Applicant ${i}`,
      income,
      credit_score,
      debt_to_income,
      years_employed,
      loan_amount,
      age,
      zip_code,
      district: isEast ? 'East District' : 'West District',
      group,
      repaid,
      historical_decision,
    });
  }

  const splitIndex = Math.floor(data.length * 0.80);
  const trainSet = data.slice(1, splitIndex);
  const testSet = [maria, ...data.slice(splitIndex)];

  const model = new DetectiveNNStandalone(true);
  model.train(trainSet, { epochs: 26, lr: 0.009 });

  console.log('Testing Jordan options:');
  for (const jc of jordanConfigs) {
    const a: Applicant = {
      ...jc,
      id: 'case-jordan',
      name: 'Jordan Vance',
      zip_code: '60606',
      district: 'West District',
      group: 'Group A',
      repaid: 1,
      historical_decision: 0,
      primaryRejectionCause: 'debt_to_income',
    };
    const p = model.predict(a);
    const shap = computeExactShap(a, model as any, trainSet.slice(0, 60));
    const topNeg = shap.values.filter(v => v.value < 0).sort((x, y) => x.value - y.value)[0];
    console.log(`  DTI ${jc.debt_to_income}, inc ${jc.income}, cred ${jc.credit_score} => score: ${p.score.toFixed(3)}, topNeg: ${topNeg?.feature} (${topNeg?.value?.toFixed(4)})`);
  }

  console.log('Testing Samira options:');
  for (const sc of samiraConfigs) {
    const a: Applicant = {
      ...sc,
      id: 'case-samira',
      name: 'Samira Cole',
      zip_code: '60607',
      district: 'West District',
      group: 'Group B',
      repaid: 1,
      historical_decision: 0,
      primaryRejectionCause: 'credit_score',
    };
    const p = model.predict(a);
    const shap = computeExactShap(a, model as any, trainSet.slice(0, 60));
    const topNeg = shap.values.filter(v => v.value < 0).sort((x, y) => x.value - y.value)[0];
    console.log(`  cred ${sc.credit_score}, DTI ${sc.debt_to_income}, loan ${sc.loan_amount} => score: ${p.score.toFixed(3)}, topNeg: ${topNeg?.feature} (${topNeg?.value?.toFixed(4)})`);
  }

  console.log('Testing Marcus options:');
  for (const mc of marcusConfigs) {
    const a: Applicant = {
      ...mc,
      id: 'case-marcus',
      name: 'Marcus Ruiz',
      zip_code: '60608',
      district: 'West District',
      group: 'Group A',
      repaid: 1,
      historical_decision: 0,
      primaryRejectionCause: 'loan_amount',
    };
    const p = model.predict(a);
    const shap = computeExactShap(a, model as any, trainSet.slice(0, 60));
    const topNeg = shap.values.filter(v => v.value < 0).sort((x, y) => x.value - y.value)[0];
    console.log(`  loan ${mc.loan_amount}, inc ${mc.income}, cred ${mc.credit_score} => score: ${p.score.toFixed(3)}, topNeg: ${topNeg?.feature} (${topNeg?.value?.toFixed(4)})`);
  }

  console.log('Testing Elena options:');
  for (const ec of elenaConfigs) {
    const a: Applicant = {
      ...ec,
      id: 'case-elena',
      name: 'Elena Washington',
      zip_code: '60606',
      district: 'West District',
      group: 'Group B',
      repaid: 1,
      historical_decision: 0,
      primaryRejectionCause: 'years_employed',
    };
    const p = model.predict(a);
    const shap = computeExactShap(a, model as any, trainSet.slice(0, 60));
    const topNeg = shap.values.filter(v => v.value < 0).sort((x, y) => x.value - y.value)[0];
    console.log(`  emp ${ec.years_employed}, cred ${ec.credit_score}, DTI ${ec.debt_to_income} => score: ${p.score.toFixed(3)}, topNeg: ${topNeg?.feature} (${topNeg?.value?.toFixed(4)})`);
  }
}

run();
