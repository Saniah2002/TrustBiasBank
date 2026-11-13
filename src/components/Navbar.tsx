import React from 'react';
import {
  ShieldAlert,
  Award,
  Volume2,
  VolumeX,
  Presentation,
  Bot,
  Layers,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { sound } from '../utils/sound';

export type ScreenId = 'intro' | 'case0' | 'case1' | 'case2' | 'case3' | 'case4' | 'verdict';

interface NavbarProps {
  currentScreen: ScreenId;
  onSelectScreen: (screen: ScreenId) => void;
  solvedCases: boolean[]; // [case1, case2, case3, case4]
  applicantFirstName: string;
  presentationMode: boolean;
  onTogglePresentationMode: () => void;
  onOpenWatson: () => void;
  onOpenCorkboard: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
}

const SCREEN_ORDER: ScreenId[] = ['intro', 'case0', 'case1', 'case2', 'case3', 'case4', 'verdict'];

export const Navbar: React.FC<NavbarProps> = ({
  currentScreen,
  onSelectScreen,
  solvedCases,
  applicantFirstName,
  presentationMode,
  onTogglePresentationMode,
  onOpenWatson,
  onOpenCorkboard,
  isMuted,
  onToggleMute,
}) => {
  const solvedCount = solvedCases.filter(Boolean).length;
  const currentIndex = SCREEN_ORDER.indexOf(currentScreen);

  const handlePrev = () => {
    if (currentIndex > 0) {
      sound.playPaperRustle();
      onSelectScreen(SCREEN_ORDER[currentIndex - 1]);
    }
  };

  const handleNext = () => {
    if (currentIndex < SCREEN_ORDER.length - 1) {
      sound.playPaperRustle();
      onSelectScreen(SCREEN_ORDER[currentIndex + 1]);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#121317]/95 border-b border-amber-900/40 backdrop-blur-md px-4 py-2.5 shadow-xl">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
        {/* Game Title & Badge */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              sound.playStamp();
              onSelectScreen('intro');
            }}
            className="flex items-center gap-2.5 text-left group cursor-pointer"
          >
            <div className="w-9 h-9 rounded bg-amber-500/10 border border-amber-500/40 flex items-center justify-center text-amber-400 group-hover:scale-105 transition-transform shadow-[0_0_15px_rgba(201,162,39,0.2)]">
              <ShieldAlert className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <span className="block font-typewriter font-bold tracking-wider text-amber-200 text-sm md:text-base leading-tight group-hover:text-amber-100">
                BIAS DETECTIVE
              </span>
              <span className="block text-[0.625rem] text-neutral-400 font-mono-num uppercase tracking-widest">
                The TrustBank Case • Dept of AI Forensics
              </span>
            </div>
          </button>

          {/* Stepper Arrow Navigation */}
          <div className="hidden lg:flex items-center gap-1 ml-4 pl-4 border-l border-neutral-800">
            <button
              onClick={handlePrev}
              disabled={currentIndex === 0}
              className="p-1 rounded hover:bg-neutral-800 text-neutral-400 hover:text-white disabled:opacity-20 cursor-pointer"
              title="Previous Screen (← in Projector mode)"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <span className="font-mono-num text-xs text-neutral-400 px-1">
              {currentIndex + 1}/{SCREEN_ORDER.length}
            </span>
            <button
              onClick={handleNext}
              disabled={currentIndex === SCREEN_ORDER.length - 1}
              className="p-1 rounded hover:bg-neutral-800 text-neutral-400 hover:text-white disabled:opacity-20 cursor-pointer"
              title="Next Screen (→ in Projector mode)"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Center Case Badges Progress */}
        <div className="flex items-center gap-3 bg-[#181a20] px-3 py-1.5 rounded-lg border border-neutral-800">
          <div className="flex items-center gap-1.5 font-typewriter text-xs text-neutral-300">
            <span>Cases Solved:</span>
            <span className="font-mono-num font-bold text-amber-400">
              {solvedCount}/4
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {[0, 1, 2, 3].map((badgeIdx) => {
              const isSolved = solvedCases[badgeIdx];
              return (
                <div
                  key={badgeIdx}
                  title={`Case ${badgeIdx + 1}: ${isSolved ? 'Solved' : 'Unsolved'}`}
                  className={`w-6 h-6 rounded-full flex items-center justify-center border transition-all ${
                    isSolved
                      ? 'bg-amber-500/20 border-amber-400 text-amber-400 shadow-[0_0_10px_rgba(201,162,39,0.5)]'
                      : 'bg-neutral-900 border-neutral-700 text-neutral-600'
                  }`}
                >
                  <Award className={`w-3.5 h-3.5 ${isSolved ? 'animate-pulse' : ''}`} />
                </div>
              );
            })}
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2">
          {/* Evidence Corkboard Button */}
          <button
            onClick={() => {
              sound.playPushpin();
              onOpenCorkboard();
            }}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-neutral-800/80 hover:bg-neutral-700 text-neutral-200 hover:text-amber-200 border border-neutral-700 text-xs font-mono-num transition-all cursor-pointer"
            title="Open Evidence Corkboard with Red String"
          >
            <Layers className="w-3.5 h-3.5 text-red-400" />
            <span className="hidden sm:inline">Evidence Board</span>
          </button>

          {/* Presentation Mode Toggle */}
          <button
            onClick={() => {
              sound.playTypewriter();
              onTogglePresentationMode();
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded text-xs font-mono-num transition-all cursor-pointer border ${
              presentationMode
                ? 'bg-amber-500/20 border-amber-500 text-amber-300 shadow-[0_0_12px_rgba(201,162,39,0.3)]'
                : 'bg-neutral-800/80 border-neutral-700 text-neutral-300 hover:bg-neutral-700'
            }`}
            title={presentationMode ? 'Projector mode ON: larger text, ← → keys change screens' : 'Turn on Projector mode (larger text, ← → keys change screens)'}
          >
            <Presentation className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Projector</span>
          </button>

          {/* Sound FX Toggle */}
          <button
            onClick={() => {
              onToggleMute();
              if (isMuted) sound.playTypewriter();
            }}
            className={`p-1.5 rounded text-xs transition-all cursor-pointer border ${
              isMuted
                ? 'bg-neutral-900 border-neutral-800 text-neutral-500'
                : 'bg-neutral-800 border-neutral-700 text-amber-400 hover:text-amber-300'
            }`}
            title={isMuted ? 'Unmute Sound Effects' : 'Mute Sound Effects'}
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          {/* Ask Watson AI Helper */}
          <button
            onClick={() => {
              sound.playTypewriter();
              onOpenWatson();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-neutral-950 font-bold text-xs font-mono-num transition-all shadow-[0_0_15px_rgba(201,162,39,0.3)] cursor-pointer"
          >
            <Bot className="w-4 h-4" />
            <span>Ask Watson</span>
          </button>
        </div>
      </div>

      {/* Screen Navigation Tabs */}
      <div className="max-w-7xl mx-auto mt-2 pt-2 border-t border-neutral-800/80 flex items-center justify-between gap-1 overflow-x-auto text-[0.6875rem] font-typewriter uppercase tracking-wider text-neutral-400">
        <button
          onClick={() => { sound.playPaperRustle(); onSelectScreen('intro'); }}
          className={`px-2.5 py-1 rounded transition-colors whitespace-nowrap cursor-pointer ${
            currentScreen === 'intro' ? 'text-amber-400 bg-amber-950/40 font-bold' : 'hover:text-neutral-200'
          }`}
        >
          Intro: The Complaint
        </button>
        <button
          onClick={() => { sound.playPaperRustle(); onSelectScreen('case0'); }}
          className={`px-2.5 py-1 rounded transition-colors whitespace-nowrap cursor-pointer ${
            currentScreen === 'case0' ? 'text-amber-400 bg-amber-950/40 font-bold' : 'hover:text-neutral-200'
          }`}
        >
          Case 0: The Lineup
        </button>
        <button
          onClick={() => { sound.playPaperRustle(); onSelectScreen('case1'); }}
          className={`px-2.5 py-1 rounded transition-colors whitespace-nowrap cursor-pointer ${
            currentScreen === 'case1' ? 'text-amber-400 bg-amber-950/40 font-bold' : 'hover:text-neutral-200'
          }`}
        >
          Case 1: {applicantFirstName}'s File (Local XAI)
        </button>
        <button
          onClick={() => { sound.playPaperRustle(); onSelectScreen('case2'); }}
          className={`px-2.5 py-1 rounded transition-colors whitespace-nowrap cursor-pointer ${
            currentScreen === 'case2' ? 'text-amber-400 bg-amber-950/40 font-bold' : 'hover:text-neutral-200'
          }`}
        >
          Case 2: Fairness Metrics
        </button>
        <button
          onClick={() => { sound.playPaperRustle(); onSelectScreen('case3'); }}
          className={`px-2.5 py-1 rounded transition-colors whitespace-nowrap cursor-pointer ${
            currentScreen === 'case3' ? 'text-amber-400 bg-amber-950/40 font-bold' : 'hover:text-neutral-200'
          }`}
        >
          Case 3: The Hidden Accomplice
        </button>
        <button
          onClick={() => { sound.playPaperRustle(); onSelectScreen('case4'); }}
          className={`px-2.5 py-1 rounded transition-colors whitespace-nowrap cursor-pointer ${
            currentScreen === 'case4' ? 'text-amber-400 bg-amber-950/40 font-bold' : 'hover:text-neutral-200'
          }`}
        >
          Case 4: Fix the AI
        </button>
        <button
          onClick={() => { sound.playPaperRustle(); onSelectScreen('verdict'); }}
          className={`px-2.5 py-1 rounded transition-colors whitespace-nowrap cursor-pointer ${
            currentScreen === 'verdict' ? 'text-amber-400 bg-amber-950/40 font-bold' : 'hover:text-neutral-200'
          }`}
        >
          Verdict: Case Report
        </button>
      </div>
    </header>
  );
};
