import { useEffect, useRef, useState } from 'react';
import * as notif from '../services/notifications';
import { getSocket } from '../socket';

function cx(...arr){return arr.filter(Boolean).join(' ')}

export default function NotificationBell() {
  const [items, setItems] = useState([]);
  const [open, setOpen] = useState(false);
  const [clearing, setClearing] = useState(false);
  const panelRef = useRef(null);
  const btnRef = useRef(null);

  async function load() {
    try {
      const list = await notif.list();
      setItems(Array.isArray(list) ? list : []);
    } catch (e) {
      setItems([]); // swallow UI errors for the bell
    }
  }

  useEffect(() => { load(); }, []);

  useEffect(() => {
    const s = getSocket();
    if (!s) return;
    const onNew = (n) => setItems((prev) => [n, ...prev]);
    s.on('notification:new', onNew);
    return () => s.off('notification:new', onNew);
  }, []);

  // Close on outside click or Esc
  useEffect(() => {
    if (!open) return;
    const onPointer = (e) => {
      const target = e.target;
      if (panelRef.current?.contains(target) || btnRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onPointer, { capture: true });
    document.addEventListener('touchstart', onPointer, { capture: true });
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer, { capture: true });
      document.removeEventListener('touchstart', onPointer, { capture: true });
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const unread = items.filter((i) => !i.readAt).length;

  async function markOne(id) {
    try {
      await notif.markRead(id);
      await load();
    } catch {}
  }

  async function clearAll() {
    if (!items.length) return;
    setClearing(true);
    try {
      await notif.clearAll();
      setItems([]);
    } catch {
      // ignore visual errors here
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className="relative">
      <button
        ref={btnRef}
        type="button"
        aria-label="Notifications"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cx(
          'relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 shadow-sm transition',
          'hover:bg-slate-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20'
        )}
      >
        {/* Bell icon */}
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
          <path d="M5.25 8.25a6.75 6.75 0 1 1 13.5 0c0 2.757.97 4.452 1.887 5.52.37.425.2 1.104-.324 1.26-3.042.906-6.415 1.47-8.813 1.47s-5.77-.564-8.813-1.47c-.523-.156-.694-.835-.324-1.26.918-1.068 1.887-2.763 1.887-5.52z" />
          <path d="M9.75 19.5a2.25 2.25 0 0 0 4.5 0h-4.5z" />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-1.5 -top-1.5 inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-red-600 px-1.5 text-[10px] font-semibold leading-5 text-white shadow ring-2 ring-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {/* Panel */}
      <div
        ref={panelRef}
        className={cx(
          'absolute right-0 z-50 mt-2 w-96 origin-top-right rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl outline-none',
          'transition-all duration-150',
          open ? 'pointer-events-auto scale-100 opacity-100' : 'pointer-events-none scale-95 opacity-0'
        )}
        role="dialog"
        aria-label="Notifications"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
          <div className="text-sm font-semibold text-slate-900">Notifications</div>
          <button
            className="text-xs font-medium text-red-600 hover:underline disabled:opacity-50"
            onClick={clearAll}
            disabled={clearing || items.length === 0}
            title="Clear all notifications"
          >
            {clearing ? 'Clearing…' : 'Clear All'}
          </button>
        </div>

        {/* Empty state */}
        {items.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-500">No notifications</div>
        ) : (
          <div className="max-h-96 divide-y divide-slate-200 overflow-auto">
            {items.map((n) => (
              <div key={n._id} className="py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="break-words text-sm font-medium text-slate-900">
                      {n.title || n.message || 'Notification'}
                    </div>
                    {(n.body || n.description || n.message) && (
                      <div className="mt-1 break-words text-xs text-slate-600">
                        {n.body || n.description || n.message}
                      </div>
                    )}
                    {n.createdAt && (
                      <div className="mt-1 text-[11px] text-slate-500">
                        {new Date(n.createdAt).toLocaleString()}
                      </div>
                    )}
                  </div>

                  {!n.readAt ? (
                    <button
                      className="shrink-0 rounded-lg px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-50"
                      onClick={() => markOne(n._id)}
                    >
                      Mark as read
                    </button>
                  ) : (
                    <span className="shrink-0 rounded-lg px-2 py-1 text-[10px] font-semibold text-slate-500">Read</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
