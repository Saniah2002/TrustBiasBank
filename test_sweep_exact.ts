import { SeededRandom, isEastDistrict, EAST_ZIPS, WEST_ZIPS } from './src/data/generator';
import { computeExactShap } from './src/explain/shap';
import { Applicant } from './src/types';
import { FixedTrustScoreModel } from './test_targeted';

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
};

for (const eastPenalty of [-0.9, -1.0, -1.1, -1.2, -1.3, -1.4, -1.5, -1.6]) {
  for (const histIntercept of [0.0, 0.1, 0.2, 0.3, 0.4, 0.5]) {
    const rng = new SeededRandom(7);
    const applicants: Applicant[] = [maria];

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

      const logOddsRepaid = 0.45 
        + 1.35 * credit_norm 
        - 1.15 * dti_norm 
        + 0.50 * income_norm 
        + 0.35 * emp_norm 
        - 0.30 * loan_norm;
      const probRepaid = 1 / (1 + Math.exp(-logOddsRepaid));
      const repaid: 0 | 1 = rng.next() < probRepaid ? 1 : 0;

      const pen = isEast ? eastPenalty : 0.0;
      const logOddsHist = histIntercept
        + 1.35 * credit_norm 
        - 1.15 * dti_norm 
        + 0.50 * income_norm 
        + 0.35 * emp_norm 
        - 0.30 * loan_norm
        + pen;
      const probHist = 1 / (1 + Math.exp(-logOddsHist));
      const historical_decision: 0 | 1 = rng.next() < probHist ? 1 : 0;

      applicants.push({
        id: `app-${i}`,
        name: `App ${i}`,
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
        historical_decision
      });
    }

    const splitIndex = Math.floor(applicants.length * 0.80);
    const trainSet = applicants.slice(1, splitIndex);
    const testSet = [maria, ...applicants.slice(splitIndex)];

    const model = new FixedTrustScoreModel(true);
    model.train(trainSet, { epochs: 26, lr: 0.009 });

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
    const mariaScore = model.predictProbability(maria);

    if (Math.abs(rA - 0.62) <= 0.04 && Math.abs(rB - 0.38) <= 0.04 && Math.abs(mariaScore - 0.44) <= 0.05) {
      console.log(`CANDIDATE: east=${eastPenalty}, inc=${histIntercept} => GrpA=${(rA*100).toFixed(1)}%, GrpB=${(rB*100).toFixed(1)}%, DI=${di.toFixed(3)}, Acc=${(acc*100).toFixed(1)}%, Maria=${mariaScore}`);
    }
  }
}
