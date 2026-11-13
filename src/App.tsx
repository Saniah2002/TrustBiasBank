/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { Navbar, ScreenId } from './components/Navbar';
import { IntroScreen } from './screens/IntroScreen';
import { Case0Lineup } from './screens/Case0Lineup';
import { Case1LocalExplanation } from './screens/Case1LocalExplanation';
import { Case2FairnessMetrics } from './screens/Case2FairnessMetrics';
import { Case3ProxiesAndGlobal } from './screens/Case3ProxiesAndGlobal';
import { Case4Mitigation } from './screens/Case4Mitigation';
import { VerdictReport } from './screens/VerdictReport';
import { MobileApplyView } from './screens/MobileApplyView';
import { CorkboardModal, ClueDetail } from './components/CorkboardModal';
import { AskWatsonDrawer } from './components/AskWatsonDrawer';
import { HowToPlayModal } from './components/HowToPlayModal';
import { getCachedDataset } from './data/generator';
import { getBaselineModel } from './model/trustScoreModel';
import { runModelSelfCheck } from './model/selfCheck';
import { trainAndEvaluateMitigations, getMethodShortName } from './fairness/mitigation';
import { evaluateFairness } from './fairness/metrics';
import { computeProxyStats } from './fairness/proxy';
import { getRejectionCause, featureLabel } from './explain/caseCause';
import { getHypothesisExperiments } from './explain/counterfactual';
import { sound } from './utils/sound';
import { Applicant, MitigationMethod } from './types';

const SCREEN_ORDER: ScreenId[] = ['intro', 'case0', 'case1', 'case2', 'case3', 'case4', 'verdict'];

function isApplyRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const { pathname, search, hash } = window.location;
  return pathname.startsWith('/apply') || search.includes('view=apply') || hash.includes('apply');
}

export default function App() {
  // Mobile router detection (supports /apply, ?view=apply, and #/apply)
  const [isApplyView, setIsApplyView] = useState(isApplyRoute);

  useEffect(() => {
    const checkRoute = () => setIsApplyView(isApplyRoute());
    window.addEventListener('popstate', checkRoute);
    window.addEventListener('hashchange', checkRoute);
    return () => {
      window.removeEventListener('popstate', checkRoute);
      window.removeEventListener('hashchange', checkRoute);
    };
  }, []);

  return isApplyView ? <MobileApplyView /> : <DetectiveGame />;
}

function DetectiveGame() {
  // Consistent Dataset & Model (Seed 7)
  const { trainSet, testSet, maria, curatedCases } = useMemo(() => getCachedDataset(), []);
  const model = useMemo(() => getBaselineModel(trainSet), [trainSet]);

  // App Navigation & State
  const [currentScreen, setCurrentScreen] = useState<ScreenId>('intro');
  const [solvedCases, setSolvedCases] = useState<boolean[]>([false, false, false, false]); // 4 badges
  const [selectedApplicant, setSelectedApplicant] = useState<Applicant>(maria);
  const [chosenMitigation, setChosenMitigation] = useState<MitigationMethod['id'] | null>(null);

  // UI Modals & Settings
  const [presentationMode, setPresentationMode] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [corkboardOpen, setCorkboardOpen] = useState<boolean>(false);
  const [watsonOpen, setWatsonOpen] = useState<boolean>(false);
  const [howToPlayOpen, setHowToPlayOpen] = useState<boolean>(false);

  // Development-only check that the 5 curated riddles still hold under the trained model
  useEffect(() => {
    if (import.meta.env.DEV) {
      runModelSelfCheck(model, curatedCases, trainSet, testSet);
    }
  }, [model, curatedCases, trainSet, testSet]);

  // Live evidence shared by several screens, always for the selected applicant
  const fairnessReport = useMemo(() => evaluateFairness(model, testSet), [model, testSet]);
  const proxyStats = useMemo(() => computeProxyStats(testSet), [testSet]);
  const mitigationData = useMemo(
    () => trainAndEvaluateMitigations(trainSet, testSet, selectedApplicant, model),
    [trainSet, testSet, selectedApplicant, model]
  );
  const rejectionCause = useMemo(
    () => getRejectionCause(selectedApplicant, model, trainSet),
    [selectedApplicant, model, trainSet]
  );
  const selectedPrediction = useMemo(() => model.predict(selectedApplicant), [model, selectedApplicant]);

  // Presentation (projector) mode scales the whole interface through the root font size
  useEffect(() => {
    const root = document.documentElement;
    root.style.fontSize = presentationMode ? '125%' : '';
    return () => {
      root.style.fontSize = '';
    };
  }, [presentationMode]);

  // Keyboard navigation: arrow keys move between screens in presentation mode, Escape closes overlays
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;

      if (e.key === 'Escape') {
        setCorkboardOpen(false);
        setWatsonOpen(false);
        setHowToPlayOpen(false);
        return;
      }
      if (!presentationMode) return;

      const idx = SCREEN_ORDER.indexOf(currentScreen);
      if (e.key === 'ArrowRight' && idx < SCREEN_ORDER.length - 1) {
        sound.playPaperRustle();
        setCurrentScreen(SCREEN_ORDER[idx + 1]);
      } else if (e.key === 'ArrowLeft' && idx > 0) {
        sound.playPaperRustle();
        setCurrentScreen(SCREEN_ORDER[idx - 1]);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentScreen, presentationMode]);

  // Context passed to Ask Watson: the key numbers for the selected applicant
  const screenContext = useMemo(() => {
    const chosen = chosenMitigation ? mitigationData.results[chosenMitigation] : null;
    return {
      currentScreen,
      applicantName: selectedApplicant.name,
      applicantGroup: selectedApplicant.group,
      applicantDistrict: selectedApplicant.district,
      score: selectedPrediction.score,
      decision: selectedPrediction.decision,
      topNegativeShapFactor: rejectionCause ? featureLabel(rejectionCause.featureKey as string) : null,
      topNegativeShapValue: rejectionCause ? rejectionCause.value : null,
      groupAApprovalRate: fairnessReport.groupAApprovalRate,
      groupBApprovalRate: fairnessReport.groupBApprovalRate,
      disparateImpact: fairnessReport.disparateImpact,
      equalOpportunityDiff: fairnessReport.equalOpportunityDiff,
      zipPredictsGroupAccuracy: Math.round(proxyStats.zipPredictsGroupAccuracy * 1000) / 1000,
      chosenFix: chosenMitigation ? getMethodShortName(chosenMitigation) : 'not chosen yet',
      chosenFixResults: chosen
        ? {
            disparateImpact: chosen.disparateImpact,
            accuracy: chosen.accuracy,
            applicantScore: chosen.subjectScore,
            applicantDecision: chosen.subjectApproved ? 'APPROVED' : 'REJECTED',
          }
        : null,
      solvedBadges: solvedCases.filter(Boolean).length,
    };
  }, [currentScreen, selectedApplicant, selectedPrediction, rejectionCause, fairnessReport, proxyStats, chosenMitigation, mitigationData, solvedCases]);

  // Corkboard clues written from the live evidence
  const clueDetails: ClueDetail[] = useMemo(() => {
    const first = selectedApplicant.name.split(' ')[0];
    const causeName = rejectionCause ? featureLabel(rejectionCause.featureKey as string) : 'No single factor';
    const chosen = chosenMitigation ? mitigationData.results[chosenMitigation] : null;
    const original = mitigationData.results.original;
    const gun = getHypothesisExperiments(selectedApplicant, model, (rejectionCause?.featureKey as string) ?? null)
      .find(h => h.isTrueSmokingGun);
    const gunText = gun
      ? gun.flipped
        ? ` The smoking gun: "${gun.label.replace(/^Hypothesis [A-F]: /, '')}" alone flips ${first} to APPROVED (${gun.originalScore.toFixed(2)} → ${gun.newScore.toFixed(2)}).`
        : ` Fixing ${causeName} alone moves ${first} from ${gun.originalScore.toFixed(2)} to ${gun.newScore.toFixed(2)}, not quite enough to flip the decision.`
      : '';
    return [
      {
        title: `${causeName} hurt ${first} the most`,
        desc: rejectionCause
          ? `SHAP put ${causeName} at ${rejectionCause.value.toFixed(3)}, the biggest push toward rejection for ${selectedApplicant.name} (score ${selectedPrediction.score.toFixed(2)}).`
          : `SHAP found no negative factor for ${selectedApplicant.name}.`,
      },
      {
        title: fairnessReport.disparateImpactPassed ? 'Passes the 80% rule' : 'Fails the 80% rule',
        desc: `On ${fairnessReport.totalEvaluated} held-out applicants, Group B was approved ${(fairnessReport.groupBApprovalRate * 100).toFixed(1)}% of the time vs ${(fairnessReport.groupAApprovalRate * 100).toFixed(1)}% for Group A: disparate impact ${fairnessReport.disparateImpact.toFixed(2)}.`,
      },
      {
        title: 'Zip code is a group proxy',
        desc: `District alone guesses an applicant's group correctly ${(proxyStats.zipPredictsGroupAccuracy * 100).toFixed(0)}% of the time.${gunText}`,
      },
      {
        title: chosen ? `Deployed: ${getMethodShortName(chosenMitigation!)}` : 'No fix deployed yet',
        desc: chosen
          ? `Disparate impact ${original.disparateImpact.toFixed(2)} → ${chosen.disparateImpact.toFixed(2)} (${chosen.disparateImpact >= 0.8 ? 'passes' : 'still fails'} the 80% rule); accuracy ${(original.accuracy * 100).toFixed(1)}% → ${(chosen.accuracy * 100).toFixed(1)}%; ${first} is ${chosen.subjectApproved ? 'APPROVED' : 'still REJECTED'}.`
          : 'Deploy bias mitigation in Case 4 to officially close the investigation.',
      },
    ];
  }, [selectedApplicant, selectedPrediction, rejectionCause, fairnessReport, proxyStats, chosenMitigation, mitigationData, model]);

  // Handlers for solving cases and pinning badges
  const handleSolveCase1 = () => {
    setSolvedCases(prev => [true, prev[1], prev[2], prev[3]]);
  };

  const handleSolveCase2 = () => {
    setSolvedCases(prev => [prev[0], true, prev[2], prev[3]]);
  };

  const handleSolveCase3 = () => {
    setSolvedCases(prev => [prev[0], prev[1], true, prev[3]]);
  };

  // Deploying a fix awards Badge 4 only
  const handleSolveCase4 = (method: MitigationMethod['id']) => {
    setChosenMitigation(method);
    setSolvedCases(prev => [prev[0], prev[1], prev[2], true]);
  };

  const resetInvestigation = () => {
    setSolvedCases([false, false, false, false]);
    setChosenMitigation(null);
  };

  const handleRestart = () => {
    resetInvestigation();
    setSelectedApplicant(maria);
    setCurrentScreen('intro');
  };

  return (
    <div className="min-h-screen bg-[#15161A] text-neutral-100 flex flex-col text-sm selection:bg-[#C0392B] selection:text-white">
      {/* Top Noir Bar */}
      <Navbar
        currentScreen={currentScreen}
        onSelectScreen={setCurrentScreen}
        solvedCases={solvedCases}
        applicantFirstName={selectedApplicant.name.split(' ')[0]}
        presentationMode={presentationMode}
        onTogglePresentationMode={() => setPresentationMode(!presentationMode)}
        onOpenWatson={() => setWatsonOpen(true)}
        onOpenCorkboard={() => setCorkboardOpen(true)}
        isMuted={isMuted}
        onToggleMute={() => setIsMuted(sound.toggleMute())}
      />

      {/* Main Investigation Stage */}
      <main className="flex-1 pb-16 pt-2">
        {currentScreen === 'intro' && (
          <IntroScreen
            onStartGame={() => setCurrentScreen('case0')}
            onOpenHowToPlay={() => setHowToPlayOpen(true)}
          />
        )}

        {currentScreen === 'case0' && (
          <Case0Lineup
            model={model}
            backgroundSet={trainSet}
            selectedApplicant={selectedApplicant}
            onSelectApplicantForCase1={(app) => {
              if (app.id !== selectedApplicant.id) {
                resetInvestigation();
              }
              setSelectedApplicant(app);
              setCurrentScreen('case1');
            }}
            onProceedToCase1={() => {
              setCurrentScreen('case1');
            }}
          />
        )}

        {currentScreen === 'case1' && (
          <Case1LocalExplanation
            applicant={selectedApplicant}
            maria={maria}
            model={model}
            backgroundSet={trainSet}
            onSolveCase1={handleSolveCase1}
            isSolved={solvedCases[0]}
            onProceedToCase2={() => setCurrentScreen('case2')}
            onResetToMaria={() => {
              setSelectedApplicant(maria);
              resetInvestigation();
            }}
            onChangeCase={() => setCurrentScreen('case0')}
          />
        )}

        {currentScreen === 'case2' && (
          <Case2FairnessMetrics
            applicant={selectedApplicant}
            model={model}
            testSet={testSet}
            onSolveCase2={handleSolveCase2}
            isSolved={solvedCases[1]}
            onProceedToCase3={() => setCurrentScreen('case3')}
          />
        )}

        {currentScreen === 'case3' && (
          <Case3ProxiesAndGlobal
            applicant={selectedApplicant}
            model={model}
            testSet={testSet}
            backgroundSet={trainSet}
            onSolveCase3={handleSolveCase3}
            isSolved={solvedCases[2]}
            onProceedToCase4={() => setCurrentScreen('case4')}
          />
        )}

        {currentScreen === 'case4' && (
          <Case4Mitigation
            applicant={selectedApplicant}
            evaluations={mitigationData}
            originalModel={model}
            onSolveCase4={handleSolveCase4}
            isSolved={solvedCases[3]}
            deployedMethod={chosenMitigation}
            onProceedToVerdict={() => setCurrentScreen('verdict')}
          />
        )}

        {currentScreen === 'verdict' && (
          <VerdictReport
            applicant={selectedApplicant}
            rejectionCause={rejectionCause}
            chosenMethod={chosenMitigation}
            results={mitigationData.results}
            solvedCases={solvedCases}
            testSetSize={testSet.length}
            onGoToCase4={() => setCurrentScreen('case4')}
            onRestart={handleRestart}
          />
        )}
      </main>

      {/* Slide-out Ask Watson Drawer */}
      <AskWatsonDrawer
        isOpen={watsonOpen}
        onClose={() => setWatsonOpen(false)}
        currentScreen={currentScreen}
        applicantName={selectedApplicant.name}
        screenContextData={screenContext}
      />

      {/* Evidence Corkboard Modal with Red String Connections */}
      <CorkboardModal
        isOpen={corkboardOpen}
        onClose={() => setCorkboardOpen(false)}
        unlockedClues={solvedCases}
        clueDetails={clueDetails}
      />

      {/* How to Play 3-Step Field Guide Modal */}
      <HowToPlayModal
        isOpen={howToPlayOpen}
        onClose={() => setHowToPlayOpen(false)}
      />

      {/* Footer Desk Plate */}
      <footer className="bg-[#111215] border-t border-neutral-900 py-3 px-4 text-center text-xs font-mono-num text-neutral-500">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>TrustBank Algorithmic Forensics File #7702 • Seed 7 Deterministic ML</span>
          <span>Use ← → Arrow Keys in Presentation Mode • University Special Topics in AI</span>
        </div>
      </footer>
    </div>
  );
}
