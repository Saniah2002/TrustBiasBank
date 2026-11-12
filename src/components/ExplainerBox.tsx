import React, { useState } from 'react';
import { HelpCircle, ChevronDown, ChevronUp, AlertCircle } from 'lucide-react';
import { sound } from '../utils/sound';

interface ExplainerBoxProps {
  title?: string;
  summary: string;
  whyItMatters: string;
  defaultOpen?: boolean;
}

export const ExplainerBox: React.FC<ExplainerBoxProps> = ({
  title = "What's happening here?",
  summary,
  whyItMatters,
  defaultOpen = true,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  const toggle = () => {
    sound.playTypewriter();
    setIsOpen(!isOpen);
  };

  return (
    <div className="border border-amber-900/50 bg-[#1e1c18]/90 rounded-lg overflow-hidden shadow-lg mb-6 backdrop-blur-sm">
      <button
        onClick={toggle}
        className="w-full px-4 py-3 flex items-center justify-between text-left hover:bg-amber-950/30 transition-colors cursor-pointer"
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-2">
          <HelpCircle className="w-5 h-5 text-amber-400 shrink-0" />
          <span className="font-typewriter font-semibold text-amber-200 text-sm tracking-wide">
            {title}
          </span>
        </div>
        <div className="flex items-center gap-1 text-xs text-neutral-400">
          <span>{isOpen ? 'Minimize Briefing' : 'Open Briefing'}</span>
          {isOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </div>
      </button>

      {isOpen && (
        <div className="px-4 pb-4 pt-1 text-sm border-t border-amber-900/30 space-y-2.5">
          <p className="text-neutral-200 leading-relaxed font-sans">
            {summary}
          </p>
          <div className="flex items-start gap-2 pt-2 border-t border-neutral-800 text-amber-300/90 text-xs font-mono-num">
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-amber-400 uppercase tracking-wider mr-1">
                Why it matters:
              </span>
              <span>{whyItMatters}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
