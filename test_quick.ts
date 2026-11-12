import { SeededRandom, isEastDistrict } from './src/data/generator';
import { FixedTrustScoreModel } from './test_search';

const EAST_ZIPS = ['60601', '60602', '60603', '60604'];
const WEST_ZIPS = ['60605', '60606', '60607', '60608'];

function runSearch() {
  for (const baseHist of [0.4, 0.6, 0.8]) {
    for (const eastPen of [-0.9, -1.2, -1.5]) {
      const r = new SeededRandom(7);
      const data: any[] = [];
      for (let i = 0; i < 2000; i++) {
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

        const repaid = (latent + 0.42 + r.normal(0, 0.45) > 0) ? 1 : 0;
        const east = isEast ? eastPen : 0.0;
        const historical_decision = (latent + baseHist + east + r.normal(0, 0.45) > 0) ? 1 : 0;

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
      const trainSet = data.slice(5, splitIndex);
      const testSet = data.slice(splitIndex);

      const model = new FixedTrustScoreModel(true);
      model.train(trainSet, { epochs: 28, lr: 0.009 });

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

      console.log(`baseHist=${baseHist}, eastPen=${eastPen} => rA=${(rA*100).toFixed(1)}%, rB=${(rB*100).toFixed(1)}%, DI=${di.toFixed(3)}, Acc=${(acc*100).toFixed(1)}%, Maria=${mariaScore}`);
    }
  }
}

runSearch();
