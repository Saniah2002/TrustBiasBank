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
import { CorkboardModal } from './components/CorkboardModal';
import { AskWatsonDrawer } from './components/AskWatsonDrawer';
import { HowToPlayModal } from './components/HowToPlayModal';
import { getCachedDataset } from './data/generator';
import { getBaselineModel } from './model/trustScoreModel';
import { trainAndEvaluateMitigations } from './fairness/mitigation';
import { sound } from './utils/sound';
import { Applicant, MitigationMethod } from './types';

export default function App() {
  // Mobile router detection (supports /apply, ?view=apply, and #/apply)
  const [isApplyView, setIsApplyView] = useState(() => {
    if (typeof window === 'undefined') return false;
    const path = window.location.pathname;
    const search = window.location.search;
    const hash = window.location.hash;
    return path.startsWith('/apply') || search.includes('view=apply') || hash.includes('apply');
  });

  useEffect(() => {
    const checkRoute = () => {
      const path = window.location.pathname;
      const search = window.location.search;
      const hash = window.location.hash;
      setIsApplyView(path.startsWith('/apply') || search.includes('view=apply') || hash.includes('apply'));
    };

    window.addEventListener('popstate', checkRoute);
    window.addEventListener('hashchange', checkRoute);
    return () => {
      window.removeEventListener('popstate', checkRoute);
      window.removeEventListener('hashchange', checkRoute);
    };
  }, []);

  if (isApplyView) {
    return <MobileApplyView />;
  }

  // Consistent Dataset & Model (Seed 7)
  const { trainSet, testSet, maria } = useMemo(() => getCachedDataset(), []);
  const model = useMemo(() => getBaselineModel(trainSet), [trainSet]);

  // Precompute mitigation benchmarks for before/after comparisons
  const mitigationData = useMemo(() => {
    return trainAndEvaluateMitigations(trainSet, testSet, maria, model);
  }, [trainSet, testSet, maria, model]);

  // App Navigation & State
  const [currentScreen, setCurrentScreen] = useState<ScreenId>('intro');
  const [solvedCases, setSolvedCases] = useState<boolean[]>([false, false, false, false]); // 4 badges
  const [selectedApplicant, setSelectedApplicant] = useState<Applicant>(maria);
  const [chosenMitigation, setChosenMitigation] = useState<MitigationMethod['id']>('reweighing');

  // UI Modals & Settings
  const [presentationMode, setPresentationMode] = useState<boolean>(false);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [corkboardOpen, setCorkboardOpen] = useState<boolean>(false);
  const [watsonOpen, setWatsonOpen] = useState<boolean>(false);
  const [howToPlayOpen, setHowToPlayOpen] = useState<boolean>(false);

  // Keyboard navigation for presentation mode (ArrowLeft / ArrowRight)
  const SCREEN_ORDER: ScreenId[] = ['intro', 'case0', 'case1', 'case2', 'case3', 'case4', 'verdict'];

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if user is typing in an input
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) return;

      const idx = SCREEN_ORDER.indexOf(currentScreen);
      if (e.key === 'ArrowRight' && idx < SCREEN_ORDER.length - 1) {
        sound.playPaperRustle();
        setCurrentScreen(SCREEN_ORDER[idx + 1]);
      } else if (e.key === 'ArrowLeft' && idx > 0) {
        sound.playPaperRustle();
        setCurrentScreen(SCREEN_ORDER[idx - 1]);
      } else if (e.key === 'Escape') {
        setCorkboardOpen(false);
        setWatsonOpen(false);
        setHowToPlayOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentScreen]);

  // Context passed to Ask Watson
  const screenContext = useMemo(() => {
    return {
      currentScreen,
      mariaScore: model.predictProbability(maria),
      disparateImpact: mitigationData.results.original.disparateImpact,
      chosenMitigation,
      solvedBadges: solvedCases.filter(Boolean).length,
    };
  }, [currentScreen, model, maria, mitigationData, chosenMitigation, solvedCases]);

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

  const handleSolveCase4 = (method: MitigationMethod['id']) => {
    setChosenMitigation(method);
    setSolvedCases([true, true, true, true]);
  };

  const handleRestart = () => {
    setSolvedCases([false, false, false, false]);
    setSelectedApplicant(maria);
    setChosenMitigation('reweighing');
    setCurrentScreen('intro');
  };

  return (
    <div
      className={`min-h-screen bg-[#15161A] text-neutral-100 flex flex-col selection:bg-[#C0392B] selection:text-white ${
        presentationMode ? 'text-base lg:text-lg' : 'text-sm'
      }`}
    >
      {/* Top Noir Bar */}
      <Navbar
        currentScreen={currentScreen}
        onSelectScreen={setCurrentScreen}
        solvedCases={solvedCases}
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
            selectedApplicant={selectedApplicant}
            onSelectApplicantForCase1={(app) => {
              if (app.id !== selectedApplicant.id) {
                setSolvedCases([false, false, false, false]);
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
              setSolvedCases([false, false, false, false]);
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
            maria={maria}
            model={model}
            testSet={testSet}
            onSolveCase3={handleSolveCase3}
            isSolved={solvedCases[2]}
            onProceedToCase4={() => setCurrentScreen('case4')}
          />
        )}

        {currentScreen === 'case4' && (
          <Case4Mitigation
            applicant={selectedApplicant}
            maria={maria}
            trainSet={trainSet}
            testSet={testSet}
            originalModel={model}
            onSolveCase4={handleSolveCase4}
            isSolved={solvedCases[3]}
            onProceedToVerdict={() => setCurrentScreen('verdict')}
          />
        )}

        {currentScreen === 'verdict' && (
          <VerdictReport
            applicant={selectedApplicant}
            maria={maria}
            chosenMethod={chosenMitigation}
            beforeResult={mitigationData.results.original}
            afterResult={mitigationData.results[chosenMitigation]}
            solvedCount={solvedCases.filter(Boolean).length}
            onRestart={handleRestart}
          />
        )}
      </main>

      {/* Slide-out Ask Watson Drawer */}
      <AskWatsonDrawer
        isOpen={watsonOpen}
        onClose={() => setWatsonOpen(false)}
        currentScreen={currentScreen}
        screenContextData={screenContext}
      />

      {/* Evidence Corkboard Modal with Red String Connections */}
      <CorkboardModal
        isOpen={corkboardOpen}
        onClose={() => setCorkboardOpen(false)}
        unlockedClues={solvedCases}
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
