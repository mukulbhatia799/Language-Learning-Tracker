import { useEffect, useRef, useState, useMemo } from 'react';
import { listPeers, historyWith, sendMessage } from '../services/chat';
import { getSocket } from '../socket';
import useAuth from '../hooks/useAuth';

/*************************************
 * UI helpers
 *************************************/
function cx(...classes) {
  return classes.filter(Boolean).join(' ');
}

function initials(name = '', email = '') {
  const fromName = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join('');
  if (fromName) return fromName.toUpperCase();
  const at = email.split('@')[0] || '?';
  return at.slice(0, 2).toUpperCase();
}

function formatTime(ts) {
  try {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

function sameDay(a, b) {
  const da = new Date(a);
  const db = new Date(b);
  return da.getFullYear() === db.getFullYear() && da.getMonth() === db.getMonth() && da.getDate() === db.getDate();
}

/*************************************
 * Small UI components
 *************************************/
function Avatar({ name, email, size = 36, className }) {
  return (
    <div
      className={cx(
        'inline-flex select-none items-center justify-center rounded-full bg-gradient-to-br from-slate-200 to-slate-100 text-slate-600 font-semibold ring-1 ring-inset ring-slate-200',
        className
      )}
      style={{ width: size, height: size, fontSize: Math.max(10, Math.floor(size / 2.8)) }}
      aria-hidden
    >
      {initials(name, email)}
    </div>
  );
}

function TypingDots() {
  return (
    <div className="flex items-center gap-1 text-xs text-slate-500">
      <span className="inline-flex h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:-0.2s]" />
      <span className="inline-flex h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:0s]" />
      <span className="inline-flex h-2 w-2 animate-bounce rounded-full bg-slate-400 [animation-delay:0.2s]" />
      <span className="ml-1">Typing…</span>
    </div>
  );
}

function DateDivider({ ts }) {
  const d = new Date(ts);
  const label = d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  return (
    <div className="sticky top-2 z-10 my-2 flex items-center justify-center">
      <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/70 px-3 py-1 text-[11px] font-medium text-slate-500 backdrop-blur">
        <span className="i-heroicons-calendar-days-20-solid" aria-hidden />
        {label}
      </div>
    </div>
  );
}

function PeerItem({ peer, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={cx(
        'group w-full rounded-2xl border p-3 text-left outline-none transition',
        active
          ? 'border-blue-300 bg-blue-100 shadow-sm'
          : 'border-slate-200 bg-white hover:bg-slate-50 hover:shadow-sm focus-visible:ring-2 focus-visible:ring-blue-400/60'
      )}

      aria-pressed={active}
    >
      <div className="flex items-center gap-3">
        <Avatar name={peer.name} email={peer.email} />
        <div className="min-w-0">
          <div className="truncate font-medium text-slate-900">{peer.name}</div>
          <div className="truncate text-xs text-slate-500">{peer.email}</div>
        </div>
      </div>
    </button>
  );
}

function Bubble({ mine, text, time, showAvatar, peer }) {
  return (
    <div className={cx('flex w-full gap-2', mine ? 'justify-end' : 'justify-start')}
      role="listitem"
      aria-live="polite"
    >
      {!mine && showAvatar && (
        <Avatar className="mt-5 shrink-0" name={peer?.name} email={peer?.email} size={28} />
      )}
      <div
        className={cx(
          'max-w-[75%] rounded-2xl px-3.5 py-2.5 text-sm shadow-sm',
          mine
            ? 'bg-brand-500 text-white'
            : 'bg-white text-slate-900 ring-1 ring-inset ring-slate-200'
        )}
      >
        <div className="whitespace-pre-wrap break-words leading-relaxed">{text}</div>
        {time && (
          <div className={cx('mt-1 text-[10px]', mine ? 'text-white/80' : 'text-slate-500')}>{formatTime(time)}</div>
        )}
      </div>
      {mine && showAvatar && (
        <Avatar className="mt-5 shrink-0" name={peer?.name} email={peer?.email} size={28} />
      )}
    </div>
  );
}

/*************************************
 * Main Chat page
 *************************************/
export default function Chat() {
  const { user } = useAuth();
  const [peers, setPeers] = useState([]);
  const [activePeer, setActivePeer] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [peerTyping, setPeerTyping] = useState(false);
  const listRef = useRef(null);
  const typingTimer = useRef(null);

  // de-dup
  const seen = useRef(new Set());
  const loadSeq = useRef(0);

  const appendIfNew = (m) => {
    const id = String(m._id || `${m.from}-${m.to}-${m.createdAt}-${m.text}`);
    if (seen.current.has(id)) return;
    seen.current.add(id);
    setMsgs((prev) => [...prev, m]);
  };

  const isForActivePeer = (m, peer) => {
    if (!peer) return false;
    const from = String(m.from);
    const to = String(m.to);
    const pid = String(peer._id);
    return from === pid || to === pid;
  };


  useEffect(() => {
    (async () => {
      try {
        setPeers(await listPeers());
      } catch {
        setPeers([]);
      }
    })();
  }, []);

  // Live message stream for current peer
  useEffect(() => {
    const s = getSocket();
    if (!s || !activePeer) return;

    const onMsg = (m) => {
      if (m.from === activePeer._id || m.to === activePeer._id) {
        setMsgs((prev) => [...prev, m]);
      }
    };

    s.on('chat:message', onMsg);
    s.emit('chat:join', { peerId: activePeer._id });

    return () => {
      s.off('chat:message', onMsg);
      s.emit('chat:leave', { peerId: activePeer._id });
    };
  }, [activePeer]);

  // Re-join on reconnect
  useEffect(() => {
    const s = getSocket();
    if (!s) return;
    const onConnect = () => {
    appendIfNew(m);
    };
    s.on('connect', onConnect);
    return () => s.off('connect', onConnect);
  }, [activePeer]);

  // Load history on thread switch (MERGE, don't overwrite)
  useEffect(() => {
    const socket = getSocket();
    if (!activePeer || !socket) return;
    const seq = ++loadSeq.current;

    (async () => {
      const hist = await historyWith(activePeer._id, 60);
      // seed dedup for this thread
      const seeded = new Set(hist.map((h) => String(h._id)));
      // MERGE with any messages already present (e.g., optimistically sent)
      setMsgs((prev) => {
        if (seq !== loadSeq.current) return prev; // stale
        seen.current = new Set(seeded);
        const merged = [...hist];
        for (const m of prev) {
          if (isForActivePeer(m, activePeer)) {
            const id = String(m._id || `${m.from}-${m.to}-${m.createdAt}-${m.text}`);
            if (!seen.current.has(id)) {
              seen.current.add(id);
              merged.push(m);
            }
          }
        }
        return merged;
      });
      socket.emit('chat:join', { peerId: activePeer._id });
    })();

    const onTyping = ({ from, typing }) => {
      if (String(from) === String(activePeer._id)) setPeerTyping(!!typing);
    };
    socket.on('chat:typing', onTyping);
    return () => {
      socket.emit('chat:leave', { peerId: activePeer._id });
      socket.off('chat:typing', onTyping);
    };
  }, [activePeer]);

  // Auto-scroll on new content
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [msgs, peerTyping]);

  function startTyping() {
    const socket = getSocket();
    if (!socket || !activePeer) return;
    if (!typing) {
      setTyping(true);
      socket.emit('chat:typing', { peerId: activePeer._id, typing: true });
    }
    clearTimeout(typingTimer.current);
    typingTimer.current = setTimeout(() => {
      setTyping(false);
      socket.emit('chat:typing', { peerId: activePeer._id, typing: false });
    }, 900);
  }

  async function send() {
    const text = input.trim();
    if (!text || !activePeer) return;
    // optimistic append
    const pending = {
      _id: `${Date.now()}-local`,
      from: String(user?._id),
      to: String(activePeer._id),
      text,
      createdAt: new Date().toISOString(),
    };
    appendIfNew(pending);
    setInput('');

    try {
      const msg = await sendMessage(activePeer._id, text);
      appendIfNew({ ...msg, from: String(msg.from), to: String(msg.to) });
    } catch (e) {
      console.error('send failed', e);
    }
  }

  // Group messages to show date dividers & avatars only on first in a cluster
  const grouped = useMemo(() => {
    const out = [];
    let last = null;
    for (const m of msgs) {
      const mine = String(m.from) === String(user?._id);
      const showAvatar = !mine;
      const dayChange = !last || !sameDay(last?.createdAt, m.createdAt);
      if (dayChange) out.push({ _type: 'day', key: `day-${m.createdAt}` , ts: m.createdAt });
      out.push({ _type: 'msg', key: m._id || `${m.from}-${m.to}-${m.createdAt}-${m.text}`, m, mine, showAvatar });
      last = m;
    }
    return out;
  }, [msgs, user?._id]);

  const canSend = input.trim().length > 0 && !!activePeer;

  return (
    <div className="mx-auto max-w-6xl p-4 md:p-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {/* Left: peers */}
        <section className="rounded-3xl border border-slate-200 bg-white/70 p-4 shadow-sm backdrop-blur">
          <header className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Chats</h2>
          </header>
          <div className="space-y-2 max-h-[70vh] overflow-auto pr-1 [scrollbar-gutter:stable]">
            {peers.map((p) => (
              <PeerItem key={p._id} peer={p} active={activePeer?._id === p._id} onClick={() => setActivePeer(p)} />
            ))}
            {peers.length === 0 && <div className="text-sm text-slate-500">No peers found.</div>}
          </div>
        </section>

        {/* Right: messages */}
        <section className="rounded-3xl border border-slate-200 bg-white/70 p-0 shadow-sm backdrop-blur md:col-span-2">
          {!activePeer ? (
            <div className="flex h-[70vh] items-center justify-center p-6 text-sm text-slate-500">Select a chat from the left.</div>
          ) : (
            <div className="flex h-[70vh] flex-col">
              <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/80 px-4 py-3 backdrop-blur">
                <div className="flex items-center gap-3">
                  <Avatar name={activePeer.name} email={activePeer.email} size={36} />
                  <div>
                    <div className="font-semibold text-slate-900">{activePeer.name}</div>
                    <div className="text-xs text-slate-500">{activePeer.email}</div>
                  </div>
                </div>
                <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2 py-1 text-[10px] font-medium text-slate-600">Direct message</span>
              </div>

              <div ref={listRef} className="flex-1 space-y-3 overflow-auto px-3 py-3 pr-2 [scrollbar-gutter:stable]">
                <div role="list" className="space-y-3">
                  {grouped.length === 0 ? (
                    <div className="flex h-full items-center justify-center text-sm text-slate-500">
                      Start a new chat by sending a message.
                    </div>
                  ) : (
                    grouped.map((item) =>
                      item._type === 'day' ? (
                        <DateDivider key={item.key} ts={item.ts} />
                      ) : (
                        <Bubble
                          key={item.key}
                          mine={item.mine}
                          text={item.m.text}
                          time={item.m.createdAt}
                          showAvatar={item.showAvatar}
                          peer={item.mine ? user : activePeer}
                        />
                      )
                    )
                  )}
                </div>

                {peerTyping && <TypingDots />}
              </div>

              <div className="border-t border-slate-200 p-3">
                <div className="relative flex items-end gap-2">
                  <label htmlFor="chat-input" className="sr-only">
                    Message {activePeer.name}
                  </label>
                  <textarea
                    id="chat-input"
                    rows={1}
                    className="min-h-[44px] max-h-40 flex-1 resize-none rounded-2xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:outline-none focus:ring-4 focus:ring-brand-500/10 focus:border-brand-500"
                    placeholder={`Message ${activePeer.name}`}
                    value={input}
                    onChange={(e) => {
                      setInput(e.target.value);
                      startTyping();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        send();
                      }
                    }}
                  />
                  <button
                    className={cx(
                      'inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-semibold transition focus:outline-none focus-visible:ring-4 disabled:opacity-50',
                      canSend
                        ? 'bg-brand-600 text-white hover:bg-brand-700 focus-visible:ring-brand-500/25'
                        : 'bg-slate-200 text-slate-600'
                    )}
                    onClick={send}
                    disabled={!canSend}
                    aria-label="Send message"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
                      <path d="M3.105 2.29a.75.75 0 0 1 .848-.093l13.5 7.5a.75.75 0 0 1 0 1.306l-13.5 7.5A.75.75 0 0 1 2 18.75V11.5a.75.75 0 0 1 .75-.75h6.5a.75.75 0 0 0 .335-1.42L2.75 6.649a.75.75 0 0 1-.428-.682V3a.75.75 0 0 1 .783-.71z" />
                    </svg>
                    <span className="sr-only">Send</span>
                  </button>
                </div>
                <p className="mt-1 text-[10px] text-slate-500">Press Enter to send • Shift+Enter for a new line</p>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
