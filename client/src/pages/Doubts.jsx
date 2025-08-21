import { useEffect, useRef, useState } from 'react';
import Typewriter from 'typewriter-effect/dist/core';
import * as doubts from '../services/doubts';
import toast from 'react-hot-toast';

/**************** UI helpers ****************/
function cx(...arr) { return arr.filter(Boolean).join(' '); }

function TypingDots({ label = 'AI is thinking…' }) {
  return (
    <div className="flex items-center gap-2 text-xs text-slate-400">
      <span className="inline-flex h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.2s]" />
      <span className="inline-flex h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:0s]" />
      <span className="inline-flex h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:0.2s]" />
      <span className="ml-1 italic">{label}</span>
    </div>
  );
}

function Bubble({ role, children }) {
  const isAI = role === 'ai';
  return (
    <div className={cx('flex', isAI ? 'justify-start' : 'justify-end')}>
      <div
        className={cx(
          'max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm leading-relaxed shadow-sm',
          isAI ? 'bg-slate-800 text-slate-100 ring-1 ring-inset ring-white/5' : 'bg-emerald-600 text-white'
        )}
      >
        {children}
      </div>
    </div>
  );
}

export default function DoubtsPage() {
  // ---------- Ask AI ----------
  const [aiInput, setAiInput] = useState('');
  const [aiMessages, setAiMessages] = useState([]);
  const [aiLoading, setAiLoading] = useState(false);
  const chatEndRef = useRef(null);
  const twContainerRef = useRef(null);
  const twInstanceRef = useRef(null);
  const typingSeq = useRef(0);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [aiMessages, aiLoading]);

  useEffect(() => () => {
    if (twInstanceRef.current) {
      try { twInstanceRef.current.stop(); } catch {}
      twInstanceRef.current = null;
    }
  }, []);

  async function submitAI(e) {
    e.preventDefault();
    if (aiLoading) return;
    const question = aiInput.trim();
    if (!question) return;

    setAiMessages((prev) => [...prev, { role: 'user', text: question }]);
    setAiInput('');
    setAiLoading(true);
    typingSeq.current += 1;

    if (twInstanceRef.current) {
      try { twInstanceRef.current.stop(); } catch {}
      twInstanceRef.current = null;
    }

    try {
      const { answer } = await doubts.askAI({ question });
      setAiMessages((prev) => [...prev, { role: 'ai', text: '', html: true }]);
      requestAnimationFrame(() => {
        if (!twContainerRef.current) return;
        const mySeq = typingSeq.current;
        const tw = new Typewriter(twContainerRef.current, { delay: 22 });
        twInstanceRef.current = tw;
        tw.typeString(answer)
          .callFunction(() => {
            if (mySeq !== typingSeq.current) {
              try { tw.stop(); } catch {}
            }
          })
          .start();
      });
    } catch (err) {
      toast.error(err?.response?.data?.message || 'AI failed');
    } finally {
      setAiLoading(false);
    }
  }

  function stopTyping() {
    if (twInstanceRef.current) {
      try { twInstanceRef.current.stop(); } catch {}
      twInstanceRef.current = null;
      typingSeq.current += 1; // invalidate any in-flight seq
    }
  }

  // ---------- Ask Tutor ----------
  const [tutors, setTutors] = useState([]);
  const [selectedTutor, setSelectedTutor] = useState('');
  const [tutorQuestion, setTutorQuestion] = useState('');
  const [relatedTest, setRelatedTest] = useState('');
  const [availableTests, setAvailableTests] = useState([]);

  useEffect(() => {
    (async () => {
      try {
        const [ts, opt] = await Promise.all([
          doubts.listTutors(), // GET /doubts/tutors
          doubts.testsOptions(), // GET /doubts/tests-options
        ]);
        setTutors(ts);
        setAvailableTests([...(opt?.available || []), ...(opt?.completed || [])]);
      } catch (e) {
        toast.error(e?.response?.data?.message || 'Failed to load tutors or test options');
      }
    })();
  }, []);

  async function submitTutor(e) {
    e.preventDefault();
    if (!tutorQuestion.trim()) return;
    try {
      await doubts.askTutor({ tutorId: selectedTutor, testId: relatedTest, question: tutorQuestion });
      toast.success('Doubt sent to tutor');
      setTutorQuestion('');
      setSelectedTutor('');
      setRelatedTest('');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to send doubt');
    }
  }

  const canSendAI = aiInput.trim().length > 0 && !aiLoading;
  const canSendTutor = tutorQuestion.trim().length > 0;

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <h1 className="text-xl font-semibold text-slate-900">Doubts</h1>

      {/* Ask AI */}
      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-slate-900">Ask AI</div>
            <p className="text-xs text-slate-500">Ask anything about your language learning. The AI will reply.</p>
          </div>
          {aiMessages.length > 0 && (
            <button
              type="button"
              onClick={stopTyping}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/20"
            >
              Stop
            </button>
          )}
        </div>

        <div className="mb-3 h-64 overflow-y-auto rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-900 to-slate-800 p-3 text-slate-100 [scrollbar-gutter:stable]">
          {aiMessages.length === 0 && (
            <div className="rounded-lg bg-blue-500/40 p-2 text-sm text-white/90">
              Start by asking a question.
            </div>
          )}

          <div className="space-y-2">
            {aiMessages.map((m, i) => (
              <Bubble key={i} role={m.role}>
                {m.role === 'ai' && m.html ? (
                  <div ref={i === aiMessages.length - 1 ? twContainerRef : null} />
                ) : (
                  m.text
                )}
              </Bubble>
            ))}
            {aiLoading && (
              <div className="flex">
                <TypingDots />
              </div>
            )}
            <div ref={chatEndRef} />
          </div>
        </div>

        <form onSubmit={submitAI} className="flex items-end gap-2">
          <label htmlFor="ai-input" className="sr-only">Ask AI</label>
          <textarea
            id="ai-input"
            rows={1}
            className="min-h-[44px] max-h-40 flex-1 resize-none rounded-2xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500"
            placeholder="Type your doubt for AI…"
            value={aiInput}
            onChange={(e) => setAiInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                submitAI(e);
              }
            }}
          />
          <button
            className={cx(
              'inline-flex h-10 shrink-0 items-center justify-center rounded-2xl px-4 text-sm font-semibold text-white transition focus:outline-none focus-visible:ring-4 disabled:opacity-50',
              canSendAI ? 'bg-emerald-600 hover:bg-emerald-700 focus-visible:ring-emerald-500/25' : 'bg-emerald-400'
            )}
            disabled={!canSendAI}
          >
            {aiLoading ? 'Thinking…' : 'Ask AI'}
          </button>
        </form>
        <p className="mt-1 text-[10px] text-slate-500">Press Enter to send • Shift+Enter for a new line</p>
      </section>

      {/* Ask Tutor */}
      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 text-sm font-semibold text-slate-900">Ask Tutor</div>
        <form onSubmit={submitTutor} className="grid gap-3 md:grid-cols-2">
          <div className="md:col-span-1">
            <label htmlFor="select-tutor" className="mb-1 block text-xs font-medium text-slate-600">Tutor</label>
            <select
              id="select-tutor"
              className="block w-full rounded-2xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/10"
              value={selectedTutor}
              onChange={(e) => setSelectedTutor(e.target.value)}
            >
              <option value="">Select Tutor</option>
              {tutors.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.name} ({t.email})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-1">
            <label htmlFor="select-test" className="mb-1 block text-xs font-medium text-slate-600">Related Test (optional)</label>
            <select
              id="select-test"
              className="block w-full rounded-2xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/10"
              value={relatedTest}
              onChange={(e) => setRelatedTest(e.target.value)}
            >
              <option value="">Select Related Test</option>
              {availableTests.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.title} — {t.language}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="tutor-question" className="mb-1 block text-xs font-medium text-slate-600">Your question</label>
            <textarea
              id="tutor-question"
              className="min-h-[84px] w-full resize-y rounded-2xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-4 focus:ring-emerald-500/10"
              placeholder="Type your doubt for the tutor…"
              value={tutorQuestion}
              onChange={(e) => setTutorQuestion(e.target.value)}
            />
          </div>

          <div className="md:col-span-2">
            <button
              className={cx(
                'w-full rounded-2xl px-4 py-2 text-sm font-semibold text-white shadow-sm transition focus:outline-none focus-visible:ring-4 disabled:opacity-50',
                canSendTutor ? 'bg-emerald-600 hover:bg-emerald-700 focus-visible:ring-emerald-500/25' : 'bg-emerald-400'
              )}
              disabled={!canSendTutor}
            >
              Send to Tutor
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
