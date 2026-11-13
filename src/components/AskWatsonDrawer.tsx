import React, { useState, useEffect, useRef } from 'react';
import { X, Send, Bot, Sparkles, Loader2, WifiOff } from 'lucide-react';
import { sound } from '../utils/sound';
import { WatsonChatMessage } from '../types';

interface AskWatsonDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentScreen: string;
  applicantName: string;
  screenContextData: Record<string, any>;
}

export const AskWatsonDrawer: React.FC<AskWatsonDrawerProps> = ({
  isOpen,
  onClose,
  currentScreen,
  applicantName,
  screenContextData,
}) => {
  const greeting = (name: string): WatsonChatMessage => ({
    sender: 'watson',
    text: `Investigator Watson at your service! I've reviewed the numbers on your desk. Ask me anything about SHAP, fairness metrics, or ${name}'s case file.`,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  });
  const [messages, setMessages] = useState<WatsonChatMessage[]>(() => [greeting(applicantName)]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const firstName = applicantName.split(' ')[0];
  const cause: string | null = screenContextData?.topNegativeShapFactor ?? null;

  // A new case file starts a fresh conversation
  useEffect(() => {
    setMessages([greeting(applicantName)]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applicantName]);

  // Learn whether the server can reach Gemini, so the drawer never pretends
  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/config')
      .then(r => (r.ok ? r.json() : null))
      .then(cfg => {
        if (cfg && typeof cfg.geminiConnected === 'boolean') setOffline(!cfg.geminiConnected);
      })
      .catch(() => setOffline(true));
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const quickPromptsByScreen: Record<string, string[]> = {
    'case0': [
      'Why are Group B applicants getting rejected more?',
      'How does the mobile lineup help our investigation?',
    ],
    'case1': [
      cause ? `Why did ${cause.toLowerCase()} hurt ${firstName} the most?` : `What drives ${firstName}'s score?`,
      'What is the difference between SHAP and LIME here?',
    ],
    'case2': [
      'What is the 80% rule in plain English?',
      'Why does the Equal Opportunity metric fail?',
    ],
    'case3': [
      'How is zip code acting as a proxy for race/group?',
      'Explain the smoking gun counterfactual simply.',
    ],
    'case4': [
      'Why is simply dropping zip code not enough?',
      'How does reweighing fix historical prejudice?',
    ],
    'verdict': [
      'What are the key ethical takeaways for our final report?',
      'How can human oversight prevent future bias?',
    ],
  };

  const quickPrompts = quickPromptsByScreen[currentScreen] || [
    'Explain what I am looking at right now.',
    'What should I look for next in this case?',
  ];

  const handleSend = async (textToSend?: string) => {
    const query = (textToSend || input).trim();
    if (!query || loading) return;

    sound.playTypewriter();
    const userMsg: WatsonChatMessage = {
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/watson/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: query,
          screen: currentScreen,
          context: screenContextData,
        }),
      });

      if (!res.ok) {
        throw new Error(`Server returned ${res.status}`);
      }

      const data = await res.json();
      setOffline(data.source !== 'gemini');
      const watsonMsg: WatsonChatMessage = {
        sender: 'watson',
        text: data.answer || getSmartLocalFallback(query, currentScreen, screenContextData),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages(prev => [...prev, watsonMsg]);
    } catch (err) {
      // Server unreachable: answer from the live numbers, and say so
      setOffline(true);
      const fallbackMsg: WatsonChatMessage = {
        sender: 'watson',
        text: getSmartLocalFallback(query, currentScreen, screenContextData),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages(prev => [...prev, fallbackMsg]);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full sm:w-96 bg-[#1a1b20] border-l-2 border-amber-800/60 shadow-[0_0_50px_rgba(0,0,0,0.8)] flex flex-col animate-in slide-in-from-right duration-200">
      {/* Header */}
      <div className="bg-[#21232a] px-4 py-3.5 border-b border-amber-900/40 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-typewriter font-bold text-amber-200 text-sm flex items-center gap-1.5">
              <span>Investigator Watson</span>
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            </h3>
            <p className="text-[0.625rem] text-neutral-400 font-mono-num">
              AI Forensic Partner • Live Screen Context
            </p>
          </div>
        </div>
        <button
          onClick={() => {
            sound.playTypewriter();
            onClose();
          }}
          className="p-1.5 hover:bg-white/10 rounded text-neutral-400 hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {offline && (
        <div className="px-4 py-2 bg-amber-950/40 border-b border-amber-800/60 text-[0.6875rem] font-mono-num text-amber-200 flex items-center gap-2">
          <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>Watson is offline: Gemini unavailable. Answers below are short built-in notes using the live case numbers.</span>
        </div>
      )}

      {/* Messages area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5 text-xs">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex flex-col ${
              m.sender === 'user' ? 'items-end' : 'items-start'
            }`}
          >
            <div
              className={`max-w-[85%] rounded-lg p-3 ${
                m.sender === 'user'
                  ? 'bg-amber-600/20 border border-amber-500/40 text-amber-100'
                  : 'bg-[#252830] border border-neutral-700/60 text-neutral-200 shadow-sm'
              }`}
            >
              <div className="text-[0.625rem] font-mono-num text-neutral-400 mb-1 flex items-center justify-between gap-2">
                <span>{m.sender === 'user' ? 'Lead Investigator' : 'Watson (Forensics)'}</span>
                <span>{m.timestamp}</span>
              </div>
              <p className="leading-relaxed font-sans">{m.text}</p>
            </div>
          </div>
        ))}

        {loading && (
          <div className="flex items-center gap-2 text-amber-400/80 p-2 text-xs font-typewriter">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Watson is inspecting the case ledger...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick Prompts */}
      <div className="px-3 py-2 bg-[#15161A] border-t border-neutral-800 space-y-1">
        <span className="text-[0.625rem] uppercase font-typewriter text-neutral-500 block">
          Ask about this clue:
        </span>
        <div className="flex flex-col gap-1">
          {quickPrompts.map((prompt, i) => (
            <button
              key={i}
              onClick={() => handleSend(prompt)}
              className="text-left text-[0.6875rem] px-2.5 py-1.5 rounded bg-neutral-800/80 hover:bg-neutral-700 text-neutral-300 hover:text-amber-200 border border-neutral-700/50 transition-colors truncate cursor-pointer"
            >
              💡 {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* Input bar */}
      <div className="p-3 bg-[#1e2026] border-t border-neutral-800 flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          placeholder="Ask Watson a question..."
          className="flex-1 bg-neutral-900 border border-neutral-700 rounded px-3 py-2 text-xs text-neutral-200 focus:outline-none focus:border-amber-500 font-sans"
        />
        <button
          onClick={() => handleSend()}
          disabled={loading || !input.trim()}
          className="px-3 py-2 bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-neutral-950 font-bold rounded transition-colors flex items-center justify-center cursor-pointer"
        >
          <Send className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

// Offline answers (Gemini unavailable): short notes built only from the live case numbers
function getSmartLocalFallback(query: string, _screen: string, ctx: any): string {
  const q = query.toLowerCase();
  const name = ctx?.applicantName || 'this applicant';
  const di = typeof ctx?.disparateImpact === 'number' ? ctx.disparateImpact.toFixed(2) : 'unknown';
  const proxyPct = typeof ctx?.zipPredictsGroupAccuracy === 'number' ? `${Math.round(ctx.zipPredictsGroupAccuracy * 100)}%` : 'most';
  if (q.includes('zip') || q.includes('proxy')) {
    return `District predicts group correctly ${proxyPct} of the time on the test set, so a penalty on East District zip codes falls mostly on Group B, even though the model never sees "group".`;
  }
  if (q.includes('shap') || q.includes('lime') || q.includes('hurt') || q.includes('drive') || q.includes('reject') || q.includes('why') || q.includes('cause')) {
    return ctx?.topNegativeShapFactor
      ? `For ${name}, SHAP's most negative factor is ${ctx.topNegativeShapFactor} (${Number(ctx.topNegativeShapValue).toFixed(3)}); the score is ${ctx.score} (${ctx.decision}). SHAP compares against typical applicants; LIME fits a simple local model around ${name}.`
      : `SHAP found no negative factor for ${name}; the score is ${ctx?.score} (${ctx?.decision}).`;
  }
  if (q.includes('80%') || q.includes('disparate') || q.includes('rule')) {
    return `The four-fifths rule asks whether Group B's approval rate is at least 80% of Group A's. On the test set it is ${di}, so the model ${Number(ctx?.disparateImpact) >= 0.8 ? 'passes' : 'fails'}.`;
  }
  if (q.includes('reweigh') || q.includes('fix') || q.includes('drop') || q.includes('threshold')) {
    return ctx?.chosenFixResults
      ? `With ${ctx.chosenFix}, disparate impact is ${ctx.chosenFixResults.disparateImpact.toFixed(2)} and accuracy ${(ctx.chosenFixResults.accuracy * 100).toFixed(1)}%; ${name} is ${ctx.chosenFixResults.applicantDecision}.`
      : 'Compare the three fixes in Case 4: each card shows its live disparate impact, accuracy, and what happens to this applicant.';
  }
  const top = ctx?.topNegativeShapFactor ? ` Biggest negative SHAP factor: ${ctx.topNegativeShapFactor}.` : '';
  return `Current file: ${name}, score ${ctx?.score ?? '?'} (${ctx?.decision ?? '?'}).${top} Model-wide disparate impact: ${di}.`;
}
