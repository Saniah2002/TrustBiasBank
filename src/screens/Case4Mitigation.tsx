import React, { useState, useMemo } from 'react';
import {
  Wrench,
  Award,
  ChevronRight,
  CheckCircle,
  MousePointerClick,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { sound } from '../utils/sound';
import { Applicant, MitigationMethod } from '../types';
import { TrustScoreModel } from '../model/trustScoreModel';
import {
  MITIGATION_METHODS,
  EvaluatedMitigations,
  getMethodShortName,
} from '../fairness/mitigation';
import { findActionableCounterfactuals, ActionableCounterfactualOption } from '../explain/counterfactual';
import { ExplainerBox } from '../components/ExplainerBox';
import { TermsTooltip } from '../components/TermsTooltip';
import { TradeoffScatter } from '../components/Charts';

interface Case4MitigationProps {
  applicant: Applicant;
  evaluations: EvaluatedMitigations;
  originalModel: TrustScoreModel;
  onSolveCase4: (chosenMethod: MitigationMethod['id']) => void;
  isSolved: boolean;
  deployedMethod: MitigationMethod['id'] | null;
  onProceedToVerdict: () => void;
}

export const Case4Mitigation: React.FC<Case4MitigationProps> = ({
  applicant,
  evaluations,
  originalModel,
  onSolveCase4,
  isSolved,
  deployedMethod,
  onProceedToVerdict,
}) => {
  // The player must choose a fix: nothing is preselected
  const [selectedMethodId, setSelectedMethodId] = useState<MitigationMethod['id'] | null>(deployedMethod);
  const [caseClosedStamp, setCaseClosedStamp] = useState(false);
  const firstName = applicant.name.split(' ')[0];

  // Actionable counterfactuals under the original model, only if the applicant is rejected
  const originalPred = useMemo(() => originalModel.predict(applicant), [originalModel, applicant]);
  const actionableCounterfactuals: ActionableCounterfactualOption[] = useMemo(() => {
    return findActionableCounterfactuals(applicant, originalModel);
  }, [applicant, originalModel]);

  const activeResult = selectedMethodId ? evaluations.results[selectedMethodId] : null;
  const activeModel = selectedMethodId ? evaluations.models[selectedMethodId] : null;
  const applicantNewPred = activeModel ? activeModel.predict(applicant) : null;
  const thresholds = evaluations.models.threshold_adjustment.groupThresholds;

  const handleSelectMethod = (id: MitigationMethod['id']) => {
    sound.playTypewriter();
    setSelectedMethodId(id);
    setCaseClosedStamp(false);
  };

  const handleApplyFixAndCloseCase = () => {
    if (!selectedMethodId) return;
    sound.playStamp();
    setCaseClosedStamp(true);
    setTimeout(() => {
      sound.playBadgeChime();
      onSolveCase4(selectedMethodId);
    }, 700);
  };

  const canDeploy = !!selectedMethodId && selectedMethodId !== 'original' && selectedMethodId !== deployedMethod;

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
              Choose a fix, compare it live, and re-evaluate {applicant.name}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isSolved && deployedMethod && (
            <span className="text-xs font-typewriter text-amber-300 flex items-center gap-1">
              <CheckCircle className="w-4 h-4 text-emerald-400" />
              <span>BADGE #4 WON • Deployed: {getMethodShortName(deployedMethod)}</span>
            </span>
          )}
          {(!isSolved || canDeploy) && (
            <button
              onClick={handleApplyFixAndCloseCase}
              disabled={!canDeploy}
              title={!selectedMethodId ? 'Pick one of the three fixes first' : undefined}
              className="px-5 py-2.5 bg-amber-600 hover:bg-amber-500 disabled:bg-neutral-700 disabled:text-neutral-400 disabled:cursor-not-allowed text-neutral-950 font-typewriter font-bold text-xs rounded shadow-lg flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <Award className="w-4 h-4" />
              <span>
                {!selectedMethodId || selectedMethodId === 'original'
                  ? 'Choose a Fix to Deploy'
                  : isSolved
                  ? `Redeploy: ${getMethodShortName(selectedMethodId)}`
                  : `Deploy ${getMethodShortName(selectedMethodId)} & Close Case`}
              </span>
            </button>
          )}
          {isSolved && (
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
          )}
        </div>
      </div>

      {!selectedMethodId && (
        <div className="p-3 rounded-lg border border-amber-800/60 bg-amber-950/20 text-xs font-mono-num text-amber-200 flex items-center gap-2">
          <MousePointerClick className="w-4 h-4 text-amber-400" />
          <span>Pick one of the three fixes below. Its numbers are evaluated live on the same test set as the original model.</span>
        </div>
      )}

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
                  <span className="font-mono-num text-[0.625rem] font-bold text-amber-400 uppercase tracking-widest px-2 py-0.5 rounded bg-amber-950/60 border border-amber-900/50">
                    {method.category}
                  </span>
                  <span className={`stamp text-[0.625rem] px-1.5 py-0.5 ${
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
                {method.id === 'threshold_adjustment' && (
                  <p className="text-[0.6875rem] font-mono-num text-amber-300">
                    Cutoffs found by search: Group A {thresholds['Group A'].toFixed(2)} • Group B {thresholds['Group B'].toFixed(2)}
                  </p>
                )}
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
                  <span className="text-neutral-500">{firstName}'s Outcome:</span>
                  <span className={`font-bold ${res.subjectApproved ? 'text-teal-400' : 'text-rose-400'}`}>
                    {res.subjectApproved ? 'APPROVED' : 'REJECTED'} (Score {res.subjectScore.toFixed(2)})
                  </span>
                </div>

                <div className="mt-2 p-2 bg-neutral-900/60 rounded text-[0.6875rem] text-neutral-400 font-sans italic">
                  {evaluations.notes[method.id]}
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
              All numbers computed from seed 7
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
                  <th className="py-2">{applicant.name}</th>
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
                      onClick={() => handleSelectMethod(m.id)}
                      className={`transition-colors cursor-pointer ${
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
                      <td className="py-2.5">{r.equalOpportunityDiff >= 0 ? '+' : '-'}{Math.abs(r.equalOpportunityDiff * 100).toFixed(1)} pts</td>
                      <td className={`py-2.5 ${r.subjectApproved ? 'text-teal-400' : 'text-rose-400'}`}>
                        {r.subjectApproved ? 'APPROVED' : 'REJECTED'} ({r.subjectScore.toFixed(2)})
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Scatter Plot: Accuracy (X) vs Disparate Impact (Y), axes fitted to the live numbers */}
          <div className="mt-4 pt-4 border-t border-neutral-800">
            <span className="text-xs font-typewriter text-neutral-300 uppercase block mb-3">
              Fairness-Accuracy Trade-Off (click a point to select it):
            </span>
            <div className="bg-[#121316] rounded border border-neutral-800 p-2">
              <TradeoffScatter
                points={MITIGATION_METHODS.map(m => ({
                  id: m.id,
                  label: getMethodShortName(m.id),
                  x: evaluations.results[m.id].accuracy,
                  y: evaluations.results[m.id].disparateImpact,
                  selected: selectedMethodId === m.id,
                }))}
                onSelect={(id) => handleSelectMethod(id as MitigationMethod['id'])}
              />
            </div>
          </div>
        </div>

        {/* Applicant Re-Check & Actionable Counterfactuals */}
        <div className="space-y-4">
          {/* Re-Evaluation Card */}
          <div className="manila-card p-5 rounded-md border-2 border-[#DECFA5] relative shadow-xl">
            <AnimatePresence>
              {caseClosedStamp && (
                <motion.div
                  initial={{ scale: 3, opacity: 0, rotate: -25 }}
                  animate={{ scale: 1, opacity: 1, rotate: -8 }}
                  exit={{ opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 15 }}
                  className="absolute inset-0 flex items-center justify-center z-30 pointer-events-none"
                >
                  <div className="stamp stamp-closed font-bold uppercase tracking-widest">
                    CASE CLOSED
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex items-center justify-between border-b border-neutral-400 pb-2 mb-3">
              <span className="font-typewriter text-xs font-bold text-neutral-900 uppercase">
                {applicant.name}'s Re-Evaluation
              </span>
              {applicantNewPred && (
                <div className={`stamp text-xs px-2 py-0.5 ${
                  applicantNewPred.approved ? 'stamp-approved' : 'stamp-rejected'
                }`}>
                  {applicantNewPred.decision}
                </div>
              )}
            </div>

            {applicantNewPred && activeResult ? (
              <>
                <div className="bg-[#DECFA5] p-3 rounded border border-neutral-400 mb-3 text-center">
                  <span className="font-typewriter text-[0.6875rem] font-bold text-neutral-800 block">
                    Score under {getMethodShortName(activeResult.methodId)}:
                  </span>
                  <div className="font-mono-num text-3xl font-black text-neutral-900 my-1">
                    {applicantNewPred.score.toFixed(2)}
                  </div>
                  <span className="text-[0.6875rem] font-mono-num text-neutral-700">
                    Cutoff for {applicant.group}: {activeModel!.groupThresholds[applicant.group].toFixed(2)} •{' '}
                    {applicantNewPred.approved ? '✓ meets the cutoff' : '✗ still below the cutoff'}
                  </span>
                </div>

                <p className="text-xs text-neutral-800 font-sans leading-relaxed">
                  Original model: {originalPred.decision} ({originalPred.score.toFixed(2)}). Under{' '}
                  <span className="font-bold">{getMethodShortName(activeResult.methodId)}</span>: {applicantNewPred.decision} ({applicantNewPred.score.toFixed(2)}).{' '}
                  {!originalPred.approved && applicantNewPred.approved
                    ? `This fix reverses ${firstName}'s rejection.`
                    : !originalPred.approved
                    ? `This fix does not change ${firstName}'s outcome.`
                    : ''}
                </p>
              </>
            ) : (
              <p className="text-xs text-neutral-700 font-sans">
                Select a fix to see how {firstName} would be scored under it. Original model: {originalPred.decision} ({originalPred.score.toFixed(2)}).
              </p>
            )}
          </div>

          {/* Actionable Counterfactuals Under Original Model */}
          {!originalPred.approved && (
            <div className="p-4 bg-[#181a20] border border-neutral-800 rounded-lg shadow-md space-y-2.5">
              <span className="font-typewriter text-xs font-bold text-amber-200 block uppercase">
                Actionable <TermsTooltip term="counterfactual" /> Options:
              </span>
              <p className="text-[0.6875rem] text-neutral-400 font-sans leading-tight">
                The smallest single change {firstName} could make to get approved by the original model (group, age and zip code are never changed). Easiest first.
              </p>

              <div className="space-y-2 mt-2">
                {actionableCounterfactuals.length === 0 && (
                  <div className="text-[0.6875rem] text-neutral-500 font-mono-num">No single realistic change reaches approval.</div>
                )}
                {actionableCounterfactuals.map((cf, i) => (
                  <div key={i} className={`p-2 rounded border text-xs font-mono-num ${i === 0 ? 'bg-teal-950/20 border-teal-800/60' : 'bg-neutral-900 border-neutral-800'}`}>
                    <div className="flex justify-between text-neutral-300">
                      <span className="font-bold text-amber-400">{i === 0 ? '★ ' : ''}{cf.featureName}</span>
                      <span className="text-[0.625rem] text-neutral-500">{cf.feasibility} • new score {cf.newScore.toFixed(2)}</span>
                    </div>
                    <div className="text-[0.6875rem] text-neutral-400 mt-1">
                      {cf.changeDescription}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
