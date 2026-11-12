import React, { useState, useEffect, useRef } from 'react';
import { X, Send, Bot, Sparkles, Loader2 } from 'lucide-react';
import { sound } from '../utils/sound';
import { WatsonChatMessage } from '../types';

interface AskWatsonDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentScreen: string;
  screenContextData: Record<string, any>;
}

export const AskWatsonDrawer: React.FC<AskWatsonDrawerProps> = ({
  isOpen,
  onClose,
  currentScreen,
  screenContextData,
}) => {
  const [messages, setMessages] = useState<WatsonChatMessage[]>([
    {
      sender: 'watson',
      text: "Investigator Watson at your service! I've reviewed the numbers on your desk. Ask me anything about SHAP, fairness metrics, or Maria's case file.",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const quickPromptsByScreen: Record<string, string[]> = {
    'case0': [
      'Why are Group B applicants getting rejected more?',
      'How does the mobile lineup help our investigation?',
    ],
    'case1': [
      'Why did zip code hurt Maria more than low debt helped her?',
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
      const watsonMsg: WatsonChatMessage = {
        sender: 'watson',
        text: data.answer || "Elementary, investigator! The evidence clearly points toward systemic redlining hidden inside the proxy variables.",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages(prev => [...prev, watsonMsg]);
    } catch (err) {
      // Graceful fallback response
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
            <p className="text-[10px] text-neutral-400 font-mono-num">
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
              <div className="text-[10px] font-mono-num text-neutral-400 mb-1 flex items-center justify-between gap-2">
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
        <span className="text-[10px] uppercase font-typewriter text-neutral-500 block">
          Ask about this clue:
        </span>
        <div className="flex flex-col gap-1">
          {quickPrompts.map((prompt, i) => (
            <button
              key={i}
              onClick={() => handleSend(prompt)}
              className="text-left text-[11px] px-2.5 py-1.5 rounded bg-neutral-800/80 hover:bg-neutral-700 text-neutral-300 hover:text-amber-200 border border-neutral-700/50 transition-colors truncate cursor-pointer"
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

// Fallback logic if server Gemini call is offline
function getSmartLocalFallback(query: string, screen: string, ctx: any): string {
  const q = query.toLowerCase();
  if (q.includes('zip') || q.includes('proxy')) {
    return "Elementary! 80% of Group B lives in East District. By penalizing East zips, the model effectively discriminates against Group B without ever needing to see their protected demographic tag.";
  }
  if (q.includes('shap') || q.includes('lime')) {
    return "SHAP examines all 128 feature coalitions to guarantee fair attribution, while LIME tests 500 local perturbations. Both confirm Maria's zip code is the dominant drag on her score.";
  }
  if (q.includes('80%') || q.includes('disparate')) {
    return `The Four-Fifths rule requires Group B's approval rate to reach at least 80% of Group A's rate. Here it sits at ${(ctx?.disparateImpact || 0.61)}, clearly failing federal standards.`;
  }
  if (q.includes('reweigh') || q.includes('fix')) {
    return "Reweighing boosts the importance of qualified Group B borrowers in the training data, breaking the historical redlining cycle while maintaining strong risk prediction.";
  }
  return "The case data proves that when historical loan officers discriminate, the AI memorizes that prejudice through geographical proxies. Our job is to isolate and mitigate that proxy loop.";
}
