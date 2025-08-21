import { useEffect, useMemo, useState, useCallback } from 'react';
import useAuth from '../hooks/useAuth';
import { testsHeatmap } from '../services/progress';

/**************** UI helpers ****************/
function cx(...arr) { return arr.filter(Boolean).join(' '); }

function colorFor(v, max) {
  if (v <= 0) return 'bg-slate-200';
  const q = Math.min(1, v / Math.max(1, max));
  if (q < 0.25) return 'bg-emerald-900';
  if (q < 0.5)  return 'bg-emerald-700';
  if (q < 0.75) return 'bg-emerald-500';
  return 'bg-emerald-300';
}

function toISODate(d) { return new Date(d).toISOString().slice(0, 10); }

/**************** Small components ****************/
function Stat({ label, value, hint }) {
  return (
    <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-slate-900">{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </div>
  );
}

function Legend() {
  return (
    <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
      <span>Less</span>
      <div className="h-3 w-3 rounded bg-slate-200 ring-1 ring-inset ring-slate-300" />
      <div className="h-3 w-3 rounded bg-emerald-900" />
      <div className="h-3 w-3 rounded bg-emerald-700" />
      <div className="h-3 w-3 rounded bg-emerald-500" />
      <div className="h-3 w-3 rounded bg-emerald-300" />
      <span>More</span>
    </div>
  );
}

export default function Progress() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  if (user?.role === 'tutor') {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 text-slate-700 shadow-sm">
          Progress page is for learners only.
        </div>
      </div>
    );
  }

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await testsHeatmap({ days: 84 });
      setData(res);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    function onVis() { if (document.visibilityState === 'visible') load(); }
    window.addEventListener('visibilitychange', onVis);
    return () => window.removeEventListener('visibilitychange', onVis);
  }, [load]);

  const grid = useMemo(() => {
    if (!data) return null;
    const map = new Map(data.counts.map((d) => [d._id, d.count]));
    const start = new Date(data.start + 'T00:00:00');
    const cols = [];
    let max = 0;

    for (let i = 0; i < data.days; i++) {
      const dt = new Date(start);
      dt.setDate(start.getDate() + i);
      const key = toISODate(dt);
      const count = map.get(key) || 0;
      max = Math.max(max, count);
      const dow = dt.getDay(); // 0..6
      const w = Math.floor(i / 7);
      if (!cols[w]) cols[w] = new Array(7).fill(null);
      cols[w][dow] = { date: key, count };
    }
    return { cols, max, startDate: start, totalDays: data.days };
  }, [data]);

  const stats = useMemo(() => {
    if (!data || !grid) return null;
    const counts = data.counts.map((d) => d.count);
    const total = counts.reduce((a, b) => a + b, 0);
    const maxDay = grid.max || 0;

    // compute current streak (consecutive non-zero days ending with the latest day)
    const map = new Map(data.counts.map((d) => [d._id, d.count]));
    let streak = 0;
    for (let i = grid.totalDays - 1; i >= 0; i--) {
      const dt = new Date(grid.startDate);
      dt.setDate(grid.startDate.getDate() + i);
      const key = toISODate(dt);
      const c = map.get(key) || 0;
      if (c > 0) streak += 1; else break;
    }

    // best streak (longest run of non-zero days)
    let best = 0, cur = 0;
    for (let i = 0; i < grid.totalDays; i++) {
      const dt = new Date(grid.startDate);
      dt.setDate(grid.startDate.getDate() + i);
      const key = toISODate(dt);
      const c = map.get(key) || 0;
      if (c > 0) { cur += 1; best = Math.max(best, cur); } else { cur = 0; }
    }

    return { total, maxDay, streak, best };
  }, [data, grid]);

  const daysOfWeek = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl p-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 h-6 w-48 animate-pulse rounded bg-slate-200" />
          <div className="mb-6 h-4 w-80 animate-pulse rounded bg-slate-200" />
          <div className="flex gap-2 overflow-x-hidden py-2">
            {[...Array(24)].map((_, i) => (
              <div key={i} className="flex flex-col gap-1">
                {[...Array(7)].map((__, j) => (
                  <div key={`${i}-${j}`} className="h-5 w-5 animate-pulse rounded bg-slate-200" />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!data || !grid) {
    return (
      <div className="mx-auto max-w-6xl p-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 text-slate-700 shadow-sm">No data available.</div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      {/* Header & controls */}
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-end">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Daily Tests Solved</h1>
          <p className="text-sm text-slate-500">Your last 12 weeks of practice activity.</p>
        </div>
        <div className="flex gap-2">
          <button
            className="inline-flex items-center gap-2 rounded-2xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-500/20"
            onClick={load}
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4">
              <path fillRule="evenodd" d="M4 2a.75.75 0 0 1 .75.75V5a.75.75 0 0 1-1.5 0V4.31A7.5 7.5 0 1 0 10 2.5a.75.75 0 0 1 0-1.5A9 9 0 1 1 2.25 10V8.75a.75.75 0 0 1 1.5 0V9.5A.75.75 0 0 1 3 10V3.5A1.5 1.5 0 0 1 4.5 2h.25z" clipRule="evenodd" />
            </svg>
            Reload
          </button>
        </div>
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Total" value={stats.total} hint="Tests solved" />
          <Stat label="Max / day" value={stats.maxDay} />
          <Stat label="Current streak" value={`${stats.streak}d`} />
          <Stat label="Best streak" value={`${stats.best}d`} />
        </div>
      )}

      {/* Heatmap card */}
      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="text-sm font-semibold text-slate-900">Activity heatmap</div>
        </div>

        <div className="mt-3 flex gap-2 overflow-x-auto py-2">
          <div className="flex flex-col justify-between py-1 pr-2 text-xs text-slate-500">
            {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((d) => (
              <div key={d} className="h-5">{d}</div>
            ))}
          </div>

          <div className="flex gap-1">
            {grid.cols.map((week, wi) => (
              <div key={wi} className="flex flex-col gap-1">
                {week.map((cell, di) => (
                  <div
                    key={`${wi}-${di}`}
                    className={cx(
                      'h-5 w-5 rounded-md ring-1 ring-inset ring-black/5 transition',
                      cell ? colorFor(cell.count, grid.max) : 'bg-slate-100'
                    )}
                    title={cell ? `${cell.date}: ${cell.count} test(s)` : ''}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        <Legend />
      </section>
    </div>
  );
}
