import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Bot,
  Send,
  X,
  RotateCcw,
  Maximize2,
  Loader2,
  AlertCircle,
  BookOpen,
  FileText,
  Trophy,
  Compass,
  GraduationCap,
} from 'lucide-react';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  isError?: boolean;
}

export interface FloatingAiAssistantProps {
  language: 'sw' | 'en';
  activeView: string;
  showCookieConsent: boolean;
  onNavigate: (view: string) => void;
  isLoggedIn: boolean;
}

const SESSION_KEY = 'lupanulla-floating-ai-messages';

function buildWelcomeMessage(isSw: boolean): ChatMessage {
  return {
    id: 'welcome',
    role: 'assistant',
    content: isSw
      ? 'Habari! Mimi ni **Lupanulla AI**. Ninaweza kukusaidia kupata notisi, mitihani ya NECTA, matokeo, uchaguzi, au kukujibu maswali ya masomo hatua kwa hatua. Ungependa nianzie wapi?'
      : 'Hello! I am **Lupanulla AI**. I can help you find study notes, NECTA past papers, results, selections, or answer study questions step by step. How can I help you today?',
  };
}

/**
 * Safe inline markdown renderer (bold **text** and inline code `code`) without raw HTML injection.
 */
function renderInlineFormatting(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((token, idx) => {
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-bold text-slate-900">
          {token.slice(2, -2)}
        </strong>
      );
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 rounded bg-slate-200/70 text-[#0F3D75] font-mono text-[11px]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{token}</React.Fragment>;
  });
}

function SafeMessageBody({ content }: { content: string }) {
  const lines = content.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];
  let listType: 'ul' | 'ol' | null = null;

  const flushList = (keyPrefix: string) => {
    if (!listType || listItems.length === 0) return;
    const ListTag = listType;
    blocks.push(
      <ListTag
        key={`${keyPrefix}-list`}
        className={
          listType === 'ul'
            ? 'list-disc pl-4 space-y-1 my-1.5'
            : 'list-decimal pl-4 space-y-1 my-1.5'
        }
      >
        {listItems.map((item, i) => (
          <li key={i} className="leading-relaxed">
            {renderInlineFormatting(item)}
          </li>
        ))}
      </ListTag>
    );
    listItems = [];
    listType = null;
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(`empty-${index}`);
      return;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
    const numberedMatch = line.match(/^\d+[.)]\s+(.*)$/);

    if (bulletMatch) {
      if (listType !== 'ul') {
        flushList(`switch-${index}`);
        listType = 'ul';
      }
      listItems.push(bulletMatch[1]);
      return;
    }

    if (numberedMatch) {
      if (listType !== 'ol') {
        flushList(`switch-${index}`);
        listType = 'ol';
      }
      listItems.push(numberedMatch[1]);
      return;
    }

    flushList(`line-${index}`);
    if (line.startsWith('### ') || line.startsWith('## ')) {
      blocks.push(
        <p key={`h-${index}`} className="font-bold text-[#0F3D75] mt-2 mb-0.5">
          {renderInlineFormatting(line.replace(/^#{2,3}\s+/, ''))}
        </p>
      );
    } else {
      blocks.push(
        <p key={`p-${index}`} className="leading-relaxed mb-1.5 last:mb-0">
          {renderInlineFormatting(line)}
        </p>
      );
    }
  });

  flushList('end');
  return <div className="text-[13px] text-slate-800 space-y-0.5 break-words">{blocks}</div>;
}

export default function FloatingAiAssistant({
  language,
  activeView,
  showCookieConsent,
  onNavigate,
  isLoggedIn,
}: FloatingAiAssistantProps) {
  const isSw = language === 'sw';
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Ignore storage errors
    }
    return [buildWelcomeMessage(language === 'sw')];
  });

  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Sync welcome message language when user has not started chatting yet
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 'welcome') {
        return [buildWelcomeMessage(isSw)];
      }
      return prev;
    });
  }, [isSw]);

  // Persist conversation within current tab session
  useEffect(() => {
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(messages.slice(-24)));
    } catch {
      // Ignore storage quota issues
    }
  }, [messages]);

  // Scroll to newest message
  useEffect(() => {
    if (isOpen) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, isOpen]);

  // Autofocus input on open & close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 180);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  // Hide on full-screen Reader and full-page AI Assistant views
  if (activeView === 'reader' || activeView === 'fisimaji') {
    return null;
  }

  const starterPrompts = isSw
    ? [
        'Napataje matokeo ya NECTA 2026?',
        'Nisaidie swali la Hisabati Kidato cha 4',
        'Notisi za masomo zinapatikana wapi?',
        'Jinsi ya kuangalia uchaguzi Kidato cha 1 & 5',
      ]
    : [
        'How do I check NECTA Results 2026?',
        'Help me solve a Form 4 Math question',
        'Where can I find study notes?',
        'How do I check Form 1 & 5 selections?',
      ];

  const quickNavLinks = [
    { view: 'masomo', label: isSw ? 'Notisi' : 'Notes', icon: BookOpen },
    { view: 'mitihani', label: isSw ? 'Mitihani' : 'Papers', icon: FileText },
    { view: 'results', label: isSw ? 'Matokeo' : 'Results', icon: Trophy },
    { view: 'selections', label: isSw ? 'Uchaguzi' : 'Selections', icon: Compass },
    { view: 'scholarships', label: isSw ? 'Udhamini' : 'Scholarships', icon: GraduationCap },
  ];

  const hasUserMessages = messages.some((m) => m.role === 'user');

  const sendMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setIsLoading(true);

    // Keep system hint concise (< 400 chars) to align with server-side guardrail limit
    const systemHint = isSw
      ? 'Jibu kwa Kiswahili wazi na kifupi. Msaidie mtumiaji maswali ya masomo/NECTA na mwongozo wa kutumia Lupanulla Elimu Hub (Notisi, Mitihani ya NECTA/Mock, Matokeo 2026, Uchaguzi Kidato cha 1 & 5, Udhamini 240+, Maktaba, Kituo cha Walimu, Mfumo wa Shule). Usibuni taarifa usizokuwa na uhakika nazo.'
      : 'Reply clearly and concisely in English. Help with NECTA/study questions and guide users around Lupanulla Elimu Hub (Study Notes, NECTA/Mock Past Papers, Results 2026, Form 1 & 5 Selections, Scholarships 240+, Library, Teachers Centre, School Portal). Do not invent facts you are unsure of.';

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system: systemHint,
          messages: nextMessages
            .filter((m) => !m.isError)
            .slice(-14)
            .map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok || data?.error || !data?.reply) {
        const fallbackErr =
          data?.message ||
          (isSw
            ? 'Samahani! Lupanulla AI haipatikani kwa sasa. Tafadhali jaribu tena baadaye au tumia viungo vya haraka hapa chini.'
            : 'Sorry! Lupanulla AI is temporarily unavailable. Please try again shortly or use the quick links below.');
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            content: fallbackErr,
            isError: true,
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: String(data.reply),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content: isSw
            ? 'Imeshindikana kuwasiliana na seva. Tafadhali hakikisha intaneti yako inafanya kazi kisha jaribu tena.'
            : 'Could not reach the server. Please check your internet connection and try again.',
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetChat = () => {
    setMessages([buildWelcomeMessage(isSw)]);
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  };

  const bottomOffsetClass = showCookieConsent ? 'bottom-36 md:bottom-48' : 'bottom-6';
  const drawerBottomClass = showCookieConsent ? 'bottom-52 md:bottom-64' : 'bottom-20';

  return (
    <>
      {/* Chat Drawer / Panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            id="floating-ai-panel"
            role="dialog"
            aria-label={isSw ? 'Msaidizi wa Lupanulla AI' : 'Lupanulla AI Assistant'}
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.96 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className={`fixed ${drawerBottomClass} right-3 sm:right-6 left-3 sm:left-auto sm:w-[380px] h-[68vh] max-h-[520px] min-h-[360px] z-50 flex flex-col rounded-2xl bg-white border border-[#EAD98B] shadow-2xl shadow-[#0F3D75]/25 overflow-hidden`}
          >
            {/* Header */}
            <div className="bg-[#0F3D75] text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0 border-b border-[#EAD98B]/40">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0">
                  <Bot size={20} className="text-[#FDEFA4]" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display font-bold text-sm leading-tight truncate">
                    Lupanulla AI
                  </h3>
                  <p className="text-[11px] text-amber-100/90 truncate">
                    {isSw ? 'Msaidizi wa Masomo na Tovuti' : 'Study & Site Assistant'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {isLoggedIn && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsOpen(false);
                      onNavigate('fisimaji');
                    }}
                    title={isSw ? 'Fungua AI Kamili' : 'Open Full AI'}
                    aria-label={isSw ? 'Fungua AI Kamili' : 'Open Full AI'}
                    className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
                  >
                    <Maximize2 size={15} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleResetChat}
                  title={isSw ? 'Anza upya mazungumzo' : 'Start new chat'}
                  aria-label={isSw ? 'Anza upya mazungumzo' : 'Start new chat'}
                  className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
                >
                  <RotateCcw size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  title={isSw ? 'Funga' : 'Close'}
                  aria-label={isSw ? 'Funga' : 'Close'}
                  className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
                >
                  <X size={17} />
                </button>
              </div>
            </div>

            {/* Messages Area */}
            <div className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-3 bg-[#FFFDF2]/60">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[86%] rounded-2xl px-3.5 py-2.5 text-[13px] shadow-xs ${
                      msg.role === 'user'
                        ? 'bg-[#0F3D75] text-white rounded-br-sm'
                        : msg.isError
                        ? 'bg-rose-50 border border-rose-200 text-rose-800 rounded-bl-sm'
                        : 'bg-white border border-slate-200/80 text-slate-800 rounded-bl-sm'
                    }`}
                  >
                    {msg.role === 'user' ? (
                      <p className="leading-relaxed whitespace-pre-wrap break-words">
                        {msg.content}
                      </p>
                    ) : msg.isError ? (
                      <div className="flex items-start gap-2">
                        <AlertCircle size={15} className="shrink-0 mt-0.5 text-rose-600" />
                        <p className="leading-relaxed break-words">{msg.content}</p>
                      </div>
                    ) : (
                      <SafeMessageBody content={msg.content} />
                    )}
                  </div>
                </div>
              ))}

              {/* Starter Prompts & Site Shortcuts (before user sends first message) */}
              {!hasUserMessages && !isLoading && (
                <div className="space-y-3 pt-1">
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 px-0.5">
                      {isSw ? 'Maswali ya Haraka' : 'Quick Questions'}
                    </p>
                    <div className="flex flex-col gap-1.5">
                      {starterPrompts.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => void sendMessage(prompt)}
                          className="text-left text-xs font-medium text-[#0F3D75] bg-white hover:bg-[#FBF4C8]/60 border border-[#EAD98B]/80 rounded-xl px-3 py-2 transition-colors cursor-pointer"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 px-0.5">
                      {isSw ? 'Viungo vya Haraka' : 'Quick Links'}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {quickNavLinks.map(({ view, label, icon: Icon }) => (
                        <button
                          key={view}
                          type="button"
                          onClick={() => {
                            onNavigate(view);
                            setIsOpen(false);
                          }}
                          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700 bg-white hover:bg-[#0F3D75] hover:text-white border border-slate-200 hover:border-[#0F3D75] rounded-lg px-2.5 py-1.5 transition-colors cursor-pointer"
                        >
                          <Icon size={12} />
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Loading Indicator */}
              {isLoading && (
                <div className="flex justify-start">
                  <div className="bg-white border border-slate-200/80 rounded-2xl rounded-bl-sm px-3.5 py-2.5 flex items-center gap-2 text-xs text-slate-600 shadow-xs">
                    <Loader2 size={14} className="animate-spin text-[#0F3D75]" />
                    <span>{isSw ? 'Inaandaa jibu...' : 'Thinking...'}</span>
                  </div>
                </div>
              )}

              <div ref={endRef} />
            </div>

            {/* Composer Footer */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(input);
              }}
              className="p-2.5 bg-white border-t border-slate-200/90 shrink-0"
            >
              <div className="flex items-end gap-2 bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 focus-within:border-[#0F3D75] focus-within:ring-2 focus-within:ring-[#0F3D75]/15 transition-colors">
                <textarea
                  ref={inputRef}
                  rows={1}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={isSw ? 'Andika swali lako hapa...' : 'Ask a question here...'}
                  aria-label={isSw ? 'Andika swali lako' : 'Type your question'}
                  className="flex-1 bg-transparent resize-none max-h-24 text-[13px] text-slate-900 placeholder:text-slate-400 py-1 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!input.trim() || isLoading}
                  aria-label={isSw ? 'Tuma swali' : 'Send message'}
                  className="w-8 h-8 rounded-lg bg-[#0F3D75] hover:bg-[#0B2D57] disabled:opacity-40 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <Send size={14} />
                </button>
              </div>
              <p className="mt-1.5 px-1 text-[10px] text-slate-400 flex items-center justify-between gap-2">
                <span>
                  {isSw ? 'Majibu ya AI yanaweza kuhitaji uhakiki.' : 'AI answers may need verification.'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onNavigate('contact');
                    setIsOpen(false);
                  }}
                  className="text-[#0F3D75] hover:underline font-semibold shrink-0 cursor-pointer"
                >
                  {isSw ? 'Wasiliana nasi' : 'Contact us'}
                </button>
              </p>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Toggle Button (Bottom Right, opposite WhatsApp button) */}
      <motion.button
        id="floating-ai-btn"
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        initial={{ opacity: 0, y: 40, scale: 0.85 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 20, delay: 0.35 }}
        aria-expanded={isOpen}
        aria-controls="floating-ai-panel"
        aria-label={isOpen ? (isSw ? 'Funga Lupanulla AI' : 'Close Lupanulla AI') : (isSw ? 'Uliza Lupanulla AI' : 'Ask Lupanulla AI')}
        title={isSw ? 'Uliza Lupanulla AI' : 'Ask Lupanulla AI'}
        className={`fixed ${bottomOffsetClass} right-3 sm:right-6 z-40 flex items-center gap-2 rounded-full bg-[#0F3D75] hover:bg-[#0B2D57] text-white border border-[#EAD98B]/90 shadow-2xl shadow-[#0F3D75]/35 p-3 sm:px-4 sm:py-2.5 transition-all duration-300 cursor-pointer`}
      >
        {isOpen ? (
          <X size={20} className="text-[#FDEFA4] shrink-0" />
        ) : (
          <span className="relative flex items-center justify-center shrink-0">
            <Bot size={20} className="text-[#FDEFA4]" />
            <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-400 ring-2 ring-[#0F3D75]" />
          </span>
        )}
        <span className="hidden sm:inline-block text-xs font-extrabold tracking-tight whitespace-nowrap">
          {isOpen ? (isSw ? 'Funga AI' : 'Close AI') : (isSw ? 'Uliza AI' : 'Ask AI')}
        </span>
      </motion.button>
    </>
  );
}
