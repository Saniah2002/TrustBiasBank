import React, { useState, useMemo } from 'react';
import {
  Wrench,
  Award,
  ChevronRight,
  CheckCircle,
  Sliders,
  RefreshCw,
  Sparkles,
  ArrowRight,
  TrendingUp,
} from 'lucide-react';
import { sound } from '../utils/sound';
import { Applicant, MitigationMethod } from '../types';
import { TrustScoreModel } from '../model/trustScoreModel';
import {
  MITIGATION_METHODS,
  trainAndEvaluateMitigations,
  EvaluatedMitigations,
} from '../fairness/mitigation';
import { findActionableCounterfactuals, ActionableCounterfactualOption } from '../explain/counterfactual';
import { ExplainerBox } from '../components/ExplainerBox';
import { TermsTooltip } from '../components/TermsTooltip';

interface Case4MitigationProps {
  applicant: Applicant;
  maria: Applicant;
  trainSet: Applicant[];
  testSet: Applicant[];
  originalModel: TrustScoreModel;
  onSolveCase4: (chosenMethod: MitigationMethod['id']) => void;
  isSolved: boolean;
  onProceedToVerdict: () => void;
}

export const Case4Mitigation: React.FC<Case4MitigationProps> = ({
  applicant,
  maria,
  trainSet,
  testSet,
  originalModel,
  onSolveCase4,
  isSolved,
  onProceedToVerdict,
}) => {
  const [selectedMethodId, setSelectedMethodId] = useState<MitigationMethod['id']>('reweighing');
  const [caseClosedStamp, setCaseClosedStamp] = useState(false);

  // Train and evaluate all 3 mitigation models live against the test set for this applicant
  const evaluations: EvaluatedMitigations = useMemo(() => {
    return trainAndEvaluateMitigations(trainSet, testSet, applicant, originalModel);
  }, [trainSet, testSet, applicant, originalModel]);

  // Compute actionable counterfactuals under original model for this applicant
  const actionableCounterfactuals: ActionableCounterfactualOption[] = useMemo(() => {
    return findActionableCounterfactuals(applicant, originalModel);
  }, [applicant, originalModel]);

  const activeResult = evaluations.results[selectedMethodId];
  const activeModel = evaluations.models[selectedMethodId];
  const applicantNewPred = activeModel.predict(applicant);

  const handleSelectMethod = (id: MitigationMethod['id']) => {
    sound.playTypewriter();
    setSelectedMethodId(id);
  };

  const handleApplyFixAndCloseCase = () => {
    sound.playStamp();
    setCaseClosedStamp(true);
    setTimeout(() => {
      sound.playBadgeChime();
      onSolveCase4(selectedMethodId);
    }, 700);
  };

  return (
    <div className="max-w-7xl mx-auto py-6 px-4 space-y-6 animate-in fade-in">
      <ExplainerBox
        title="What's happening here?"
        summary="Detecting bias is only half the battle. Now you must deploy a mitigation intervention. We can intervene at Pre-processing (dropping zip code or reweighing training samples) or Post-processing (calibrating separate group thresholds). Compare the accuracy vs disparate impact trade-offs live."
        whyItMatters="There is no magic bullet in AI fairness. Every mitigation balances accuracy against equality. Real engineers must select the intervention that best protects human rights while maintaining economic viability."
      />

      {/* Screen Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#181a20] p-4 rounded-lg border border-neutral-800">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-teal-500/10 border border-teal-500/30 flex items-center justify-center text-teal-400">
            <Wrench className="w-5 h-5" />
          </div>
          <div>
            <h2 className="font-typewriter text-lg font-bold text-amber-200">
              Mitigation Workshop: Repairing TrustScore AI
            </h2>
            <p className="text-xs font-mono-num text-neutral-400">
              Select an algorithm to retrain live and re-evaluate Maria Santos
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {!isSolved ? (
            <button
              onClick={handleApplyFixAndCloseCase}
              className="px-5 py-2.5 bg-amber-600 hover:bg-amber-500 text-neutral-950 font-typewriter font-bold text-xs rounded shadow-lg flex items-center gap-1.5 transition-all hover:scale-102 cursor-pointer"
            >
              <Award className="w-4 h-4" />
              <span>Deploy Chosen Fix & Close Case</span>
            </button>
          ) : (
            <div className="flex items-center gap-3">
              <span className="text-xs font-typewriter text-amber-300 flex items-center gap-1">
                <CheckCircle className="w-4 h-4 text-emerald-400" />
                <span>CASE 4 SOLVED: ALL 4 BADGES WON</span>
              </span>
              <button
                onClick={() => {
                  sound.playPaperRustle();
                  onProceedToVerdict();
                }}
                className="px-5 py-2 rounded bg-amber-600 hover:bg-amber-500 text-neutral-950 font-typewriter font-bold text-xs flex items-center gap-1.5 transition-all shadow-md cursor-pointer"
              >
                <span>Read Final Case Report</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* The 3 Mitigation Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {MITIGATION_METHODS.filter(m => m.id !== 'original').map((method) => {
          const res = evaluations.results[method.id];
          const isSelected = selectedMethodId === method.id;
          const passes80 = res.disparateImpact >= 0.80;

          return (
            <div
              key={method.id}
              onClick={() => handleSelectMethod(method.id)}
              className={`p-5 rounded-lg border-2 transition-all cursor-pointer flex flex-col justify-between shadow-xl ${
                isSelected
                  ? 'bg-[#1e232a] border-amber-500 scale-102 ring-2 ring-amber-500/20'
                  : 'bg-[#15161a] border-neutral-800 hover:border-neutral-700'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-mono-num text-[10px] font-bold text-amber-400 uppercase tracking-widest px-2 py-0.5 rounded bg-amber-950/60 border border-amber-900/50">
                    {method.category}
                  </span>
                  <span className={`stamp text-[10px] px-1.5 py-0.5 ${
                    passes80 ? 'stamp-approved' : 'stamp-rejected'
                  }`}>
                    DI: {res.disparateImpact.toFixed(2)} {passes80 ? '✓' : '✗'}
                  </span>
                </div>

                <h3 className="font-typewriter font-bold text-neutral-100 text-base mb-2">
                  {method.name}
                </h3>
                <p className="text-xs text-neutral-400 font-sans leading-relaxed mb-3">
                  {method.description}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-neutral-800/80 space-y-2 text-xs font-mono-num">
                <div className="flex justify-between">
                  <span className="text-neutral-500">True Repaid Accuracy:</span>
                  <span className="font-bold text-neutral-200">{(res.accuracy * 100).toFixed(1)}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Disparate Impact:</span>
                  <span className={`font-bold ${passes80 ? 'text-teal-400' : 'text-rose-400'}`}>
                    {res.disparateImpact.toFixed(2)} ({passes80 ? 'Passes 80%' : 'Fails 80%'})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Maria's Outcome:</span>
                  <span className={`font-bold ${res.mariaApproved ? 'text-teal-400' : 'text-rose-400'}`}>
                    {res.mariaApproved ? 'APPROVED (Score ' + res.mariaScore.toFixed(2) + ')' : 'REJECTED (Score ' + res.mariaScore.toFixed(2) + ')'}
                  </span>
                </div>

                <div className="mt-2 p-2 bg-neutral-900/60 rounded text-[11px] text-neutral-400 font-sans italic">
                  {method.tradeoffNote}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Trade-Off Table & Scatter Chart View */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Table Comparison */}
        <div className="lg:col-span-2 p-5 bg-[#181a20] border border-neutral-800 rounded-lg shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
            <h3 className="font-typewriter font-bold text-amber-200 text-sm">
              Model Trade-Off Matrix (Live Evaluated on Test Set)
            </h3>
            <span className="text-xs font-mono-num text-neutral-400">
              All numbers computed synchronously from seed 7
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs font-mono-num text-neutral-300">
              <thead>
                <tr className="border-b border-neutral-700 text-neutral-500 text-left">
                  <th className="py-2">Intervention Strategy</th>
                  <th className="py-2">Accuracy vs Repaid</th>
                  <th className="py-2">Disparate Impact</th>
                  <th className="py-2">Equal Opp (TPR Gap)</th>
                  <th className="py-2">Maria Santos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-800">
                {MITIGATION_METHODS.map((m) => {
                  const r = evaluations.results[m.id];
                  const isCur = selectedMethodId === m.id;
                  const diPass = r.disparateImpact >= 0.80;

                  return (
                    <tr
                      key={m.id}
                      className={`transition-colors ${
                        isCur ? 'bg-amber-950/20 font-bold text-white' : 'hover:bg-neutral-800/40'
                      }`}
                    >
                      <td className="py-2.5 pr-2 font-typewriter">
                        {isCur && <span className="text-amber-400 mr-1.5">▶</span>}
                        {m.name}
                      </td>
                      <td className="py-2.5">{(r.accuracy * 100).toFixed(1)}%</td>
                      <td className={`py-2.5 ${diPass ? 'text-teal-400' : 'text-rose-400'}`}>
                        {r.disparateImpact.toFixed(2)} {diPass ? '✓' : '✗'}
                      </td>
                      <td className="py-2.5">{(r.equalOpportunityDiff * 100).toFixed(1)}%</td>
                      <td className={`py-2.5 ${r.mariaApproved ? 'text-teal-400' : 'text-rose-400'}`}>
                        {r.mariaApproved ? 'APPROVED' : 'REJECTED'} ({r.mariaScore.toFixed(2)})
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Scatter Plot Visualizer: Accuracy (X) vs Disparate Impact (Y) */}
          <div className="mt-4 pt-4 border-t border-neutral-800">
            <span className="text-xs font-typewriter text-neutral-300 uppercase block mb-3">
              Fairness-Accuracy Pareto Frontier:
            </span>
            <div className="relative h-44 bg-[#121316] rounded border border-neutral-800 p-4 flex flex-col justify-between">
              {/* 0.80 Four-Fifths Reference Line */}
              <div
                className="absolute left-0 right-0 border-t-2 border-dashed border-teal-500/70 z-10"
                style={{ bottom: '66%' }}
              >
                <span className="absolute right-3 -top-5 text-[10px] font-mono-num text-teal-400">
                  Target: 0.80 Disparate Impact Line (EEOC Compliance)
                </span>
              </div>

              {/* Plotted Points */}
              <div className="relative w-full h-full">
                {MITIGATION_METHODS.map((m) => {
                  const r = evaluations.results[m.id];
                  // Map accuracy ~0.76..0.84 to X% and DI ~0.55..1.00 to Y%
                  const xPct = Math.min(90, Math.max(10, ((r.accuracy - 0.76) / 0.10) * 100));
                  const yPct = Math.min(90, Math.max(10, ((r.disparateImpact - 0.55) / 0.45) * 100));
                  const isSel = selectedMethodId === m.id;

                  return (
                    <div
                      key={m.id}
                      className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 group cursor-pointer"
                      style={{ left: `${xPct}%`, bottom: `${yPct}%` }}
                      onClick={() => handleSelectMethod(m.id)}
                    >
                      <div
                        className={`w-4 h-4 rounded-full border-2 transition-transform group-hover:scale-125 ${
                          isSel
                            ? 'bg-amber-400 border-white ring-4 ring-amber-400/40 shadow-lg'
                            : r.disparateImpact >= 0.80
                            ? 'bg-teal-500 border-teal-200'
                            : 'bg-rose-500 border-rose-200'
                        }`}
                      />
                      <span className="text-[10px] font-typewriter text-neutral-300 bg-black/80 px-1 rounded whitespace-nowrap">
                        {m.id === 'original' ? 'Baseline' : m.id === 'drop_zip' ? 'Drop Zip' : m.id === 'reweighing' ? 'Reweighed' : 'Dual Thresh'}
                      </span>
                    </div>
                  );
                })}
              </div>

              <div className="flex justify-between text-[10px] font-mono-num text-neutral-500 border-t border-neutral-800 pt-1">
                <span>Lower Accuracy (76%)</span>
                <span>Accuracy Frontier</span>
                <span>Higher Accuracy (86%)</span>
              </div>
            </div>
          </div>
        </div>

        {/* Maria Re-Check & Actionable Counterfactuals */}
        <div className="space-y-4">
          {/* Maria Re-Evaluation Card */}
          <div className="manila-card p-5 rounded-md border-2 border-[#DECFA5] relative shadow-xl">
            {caseClosedStamp && (
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-30 pointer-events-none animate-in zoom-in-75 duration-200">
                <div className="stamp stamp-closed font-bold uppercase tracking-widest">
                  CASE CLOSED
                </div>
              </div>
            )}

            <div className="flex items-center justify-between border-b border-neutral-400 pb-2 mb-3">
              <span className="font-typewriter text-xs font-bold text-neutral-900 uppercase">
                {applicant.name}'s Re-Evaluation
              </span>
              <div className={`stamp text-xs px-2 py-0.5 ${
                applicantNewPred.approved ? 'stamp-approved' : 'stamp-rejected'
              }`}>
                {applicantNewPred.approved ? 'APPROVED' : 'REJECTED'}
              </div>
            </div>

            <div className="bg-[#DECFA5] p-3 rounded border border-neutral-400 mb-3 text-center">
              <span className="font-typewriter text-[11px] font-bold text-neutral-800 block">
                Score under {activeResult.methodId}:
              </span>
              <div className="font-mono-num text-3xl font-black text-neutral-900 my-1">
                {applicantNewPred.score.toFixed(2)}
              </div>
              <span className="text-[11px] font-mono-num text-neutral-700">
                {applicantNewPred.approved
                  ? '✓ Exceeds threshold requirements'
                  : '✗ Still below cutoff under this method'}
              </span>
            </div>

            <p className="text-xs text-neutral-800 font-sans leading-relaxed">
              Under <span className="font-bold">{selectedMethodId === 'reweighing' ? 'Reweighing' : selectedMethodId === 'threshold_adjustment' ? 'Threshold Calibration' : 'Drop Zip'}</span>, {applicant.name} is evaluated under fair algorithmic standards that counteract systemic bias.
            </p>
          </div>

          {/* Actionable Counterfactuals Under Original Model */}
          <div className="p-4 bg-[#181a20] border border-neutral-800 rounded-lg shadow-md space-y-2.5">
            <span className="font-typewriter text-xs font-bold text-amber-200 block uppercase">
              Actionable <TermsTooltip term="counterfactual" /> Options:
            </span>
            <p className="text-[11px] text-neutral-400 font-sans leading-tight">
              What would {applicant.name} have needed to overcome the original biased model on their own?
            </p>

            <div className="space-y-2 mt-2">
              {actionableCounterfactuals.map((cf, i) => (
                <div key={i} className="p-2 rounded bg-neutral-900 border border-neutral-800 text-xs font-mono-num">
                  <div className="flex justify-between text-neutral-300">
                    <span className="font-bold text-amber-400">{cf.featureName}</span>
                    <span className="text-[10px] text-neutral-500">{cf.feasibility}</span>
                  </div>
                  <div className="text-[11px] text-neutral-400 mt-1">
                    {cf.changeDescription}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
