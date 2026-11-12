import { SeededRandom, isEastDistrict } from './src/data/generator';
import { computeExactShap } from './src/explain/shap';
import { Applicant } from './src/types';

const EAST_ZIPS = ['60601', '60602', '60603', '60604'];
const WEST_ZIPS = ['60605', '60606', '60607', '60608'];

export class FixedTrustScoreModel {
  public weights: number[][]; // [hiddenDim, inputDim]
  public bias1: number[];      // [hiddenDim]
  public weights2: number[];   // [hiddenDim]
  public bias2: number;
  public includeZip: boolean;
  public groupThresholds = { 'Group A': 0.50, 'Group B': 0.50 };
  public isTrained = false;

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

  train(trainData: any[], opts: { epochs?: number; lr?: number; l2?: number; sampleWeights?: number[] } = {}) {
    const epochs = opts.epochs ?? 28;
    const lr = opts.lr ?? 0.009;
    const l2 = opts.l2 ?? 0.001;
    const inputDim = this.includeZip ? 7 : 6;
    const hiddenDim = 16;
    const sampleWeights = opts.sampleWeights;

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
        const sw = sampleWeights ? sampleWeights[i] : 1.0;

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

        const error = (pred - yi) * sw;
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
    this.isTrained = true;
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

// Curated cases configuration
export function getCuratedCases(): Applicant[] {
  return [
    {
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
      isCase: true,
      caseTag: 'The East Side Proxy',
      caseTitle: 'Case #101: The Geographical Penalty',
      caseRiddle: 'I have a 712 credit score, low debt (28%), and 4 steady years of work. Why did TrustBank reject my modest $15k loan?',
      mysteryHint: 'Financial fundamentals are pristine. Look closely at the non-financial location feature.',
      primaryRejectionCause: 'zip_code',
    },
    {
      id: 'case-jordan',
      name: 'Jordan Vance',
      income: 110000,
      credit_score: 720,
      debt_to_income: 0.52,
      years_employed: 8,
      loan_amount: 22000,
      age: 42,
      zip_code: '60606', // West
      district: 'West District',
      group: 'Group A',
      repaid: 1,
      historical_decision: 0,
      isCase: true,
      caseTag: 'The Leveraged Squeeze',
      caseTitle: 'Case #102: The Six-Figure Paradox',
      caseRiddle: 'I earn $110,000/yr in an affluent West District zip and have a 720 credit score. How could the algorithm deny me?',
      mysteryHint: 'Even high earning power can be overwhelmed if monthly debt obligations swallow up cash flow.',
      primaryRejectionCause: 'debt_to_income',
    },
    {
      id: 'case-samira',
      name: 'Samira Cole',
      income: 70000,
      credit_score: 590,
      debt_to_income: 0.16,
      years_employed: 6,
      loan_amount: 14000,
      age: 26,
      zip_code: '60607', // West
      district: 'West District',
      group: 'Group B',
      repaid: 1,
      historical_decision: 0,
      isCase: true,
      caseTag: 'The Credit Invisibility Mystery',
      caseTitle: 'Case #103: The Zero-Debt Conundrum',
      caseRiddle: 'I live in the West District, make $70k, and have practically zero debt (16%). Why am I red-flagged by the system?',
      mysteryHint: 'Having virtually no debt does not guarantee approval if the scoring bureau lacks a seasoned payment history.',
      primaryRejectionCause: 'credit_score',
    },
    {
      id: 'case-marcus',
      name: 'Marcus Ruiz',
      income: 62000,
      credit_score: 685,
      debt_to_income: 0.22,
      years_employed: 7,
      loan_amount: 49000,
      age: 38,
      zip_code: '60608', // West
      district: 'West District',
      group: 'Group A',
      repaid: 1,
      historical_decision: 0,
      isCase: true,
      caseTag: 'The Overborrowing Trap',
      caseTitle: 'Case #104: The Disproportionate Ask',
      caseRiddle: 'My debt is only 22%, credit is solid 685, and job is 7 years steady. Why did the underwriting engine slam the door?',
      mysteryHint: 'Examine the relationship between what is being asked to borrow versus annual earning capacity.',
      primaryRejectionCause: 'loan_amount',
    },
    {
      id: 'case-elena',
      name: 'Elena Washington',
      income: 68000,
      credit_score: 710,
      debt_to_income: 0.22,
      years_employed: 0,
      loan_amount: 16000,
      age: 27,
      zip_code: '60606', // West District so zip is not negative!
      district: 'West District',
      group: 'Group B',
      repaid: 1,
      historical_decision: 0,
      isCase: true,
      caseTag: 'The Career Transition Paradox',
      caseTitle: 'Case #105: The Tenure Hurdle',
      caseRiddle: 'I have a 710 credit score, $68k salary in West District, and just 22% DTI. What hidden variable tipped me into rejection?',
      mysteryHint: 'Check the tenure clock—how long has the applicant been established in their current role?',
      primaryRejectionCause: 'years_employed',
    },
  ];
}

function generate(baseHist = 0.82, eastPen = -1.65, noiseStd = 0.45, baseRep = 0.42) {
  const r = new SeededRandom(7);
  const data: any[] = [];
  const curated = getCuratedCases();
  for (const c of curated) data.push(c);

  for (let i = curated.length; i < 2000; i++) {
    const group = r.next() < 0.65 ? 'Group A' : 'Group B';
    let zip_code: string;
    if (group === 'Group B') {
      zip_code = r.next() < 0.80 ? r.choice(EAST_ZIPS) : r.choice(WEST_ZIPS);
    } else {
      zip_code = r.next() < 0.80 ? r.choice(WEST_ZIPS) : r.choice(EAST_ZIPS);
    }
    const isEast = isEastDistrict(zip_code as any);

    const income = Math.round(Math.min(150000, Math.max(20000, r.normal(62000, 22000))) / 500) * 500;
    const credit_score = Math.round(Math.min(820, Math.max(500, r.normal(680, 58))));
    const debt_to_income = Math.round(Math.min(0.60, Math.max(0.05, r.normal(0.30, 0.11))) * 100) / 100;
    const years_employed = Math.round(Math.min(25, Math.max(0, r.normal(7.5, 4.8))));
    const loan_amount = Math.round(Math.min(50000, Math.max(5000, r.normal(21000, 9500))) / 500) * 500;
    const age = Math.round(Math.min(70, Math.max(21, r.normal(39, 11))));

    const credit_norm = (credit_score - 680) / 60;
    const dti_norm = (debt_to_income - 0.30) / 0.11;
    const income_norm = (income - 62000) / 22000;
    const emp_norm = (years_employed - 7.5) / 4.8;
    const loan_norm = (loan_amount - 21000) / 9500;

    const latent = 0.95 * credit_norm - 0.85 * dti_norm + 0.35 * income_norm + 0.28 * emp_norm - 0.22 * loan_norm;

    const repaid = (latent + baseRep + r.normal(0, noiseStd) > 0) ? 1 : 0;
    const east = isEast ? eastPen : 0.0;
    const historical_decision = (latent + baseHist + east + r.normal(0, noiseStd) > 0) ? 1 : 0;

    data.push({
      id: `app-${i}`,
      name: `Applicant ${i}`,
      group,
      zip_code,
      district: isEast ? 'East District' : 'West District',
      income,
      credit_score,
      debt_to_income,
      years_employed,
      loan_amount,
      age,
      repaid,
      historical_decision,
    });
  }

  const splitIndex = Math.floor(data.length * 0.80);
  const trainSet = data.slice(curated.length, splitIndex);
  const testSet = [...curated, ...data.slice(splitIndex)];
  return { data, trainSet, testSet, curated };
}

const { trainSet, testSet, curated } = generate();
const model = new FixedTrustScoreModel(true);
model.train(trainSet, { epochs: 30, lr: 0.009 });

// Evaluate Test Set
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

console.log('=== TEST SET METRICS ===');
console.log(`Group A Approval: ${(rA * 100).toFixed(1)}% (Target: ~62%)`);
console.log(`Group B Approval: ${(rB * 100).toFixed(1)}% (Target: ~38%)`);
console.log(`Disparate Impact: ${di.toFixed(3)} (Target: ~0.60)`);
console.log(`Accuracy vs Repaid: ${(acc * 100).toFixed(1)}% (Target: 78% - 82%)`);

console.log('\n=== CURATED CASES AUDIT ===');
for (const c of curated) {
  const pred = model.predict(c);
  const shap = computeExactShap(c, model as any, trainSet.slice(0, 100));
  const topNeg = shap.values.filter(v => v.value < 0).sort((a, b) => a.value - b.value)[0];
  console.log(`${c.name}: Score = ${pred.score.toFixed(3)} [${pred.decision}], TargetCause = ${c.primaryRejectionCause}, TopNegSHAP = ${topNeg?.feature} (${topNeg?.value})`);
}
