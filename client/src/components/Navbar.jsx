import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import NotificationBell from './NotificationBell';

function cx(...classes) {
  return classes.filter(Boolean).join(' ');
}

function NavItem({ to, children, onClick }) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={({ isActive }) =>
        cx(
          'inline-flex items-center rounded-xl px-2.5 py-1.5 text-sm font-medium transition-colors',
          isActive
            ? 'text-blue-700 bg-blue-50'
            : 'text-slate-700 hover:text-blue-700 hover:bg-slate-100'
        )
      }
    >
      {children}
    </NavLink>
  );
}

export default function Navbar() {
  const { user, logout } = useAuth();
  const isLearner = user?.role === 'learner';
  const isTutor = user?.role === 'tutor';

  const [open, setOpen] = useState(false);
  const location = useLocation();

  // Close mobile menu on route change
  useEffect(() => { setOpen(false); }, [location.pathname]);

  // Add a subtle shadow on scroll
  const [elevated, setElevated] = useState(false);
  useEffect(() => {
    const onScroll = () => setElevated(window.scrollY > 4);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={cx(
      'sticky top-0 z-50 border-b border-slate-200 bg-white/80 backdrop-blur-xl transition-shadow',
      elevated && 'shadow-sm'
    )}>
      <nav className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 md:px-6">
        {/* Left: brand */}
        <div className="flex min-w-0 items-center gap-3">
          <Link to="/" className="truncate text-xl font-bold tracking-tight text-slate-900">
            LLT<span className="text-blue-600">.</span>
          </Link>
        </div>

        {/* Desktop nav */}
        <div className="hidden items-center gap-2 md:flex">
          {isLearner && (
            <>
              <NavItem to="/notes">Notes</NavItem>
              <NavItem to="/tests">Tests</NavItem>
              <NavItem to="/progress">Progress</NavItem>
              <NavItem to="/doubts">Doubts</NavItem>
              <NavItem to="/chat">Chat</NavItem>
            </>
          )}

          {isTutor && (
            <>
              <NavItem to="/tests/create">Create Test</NavItem>
              <NavItem to="/tests/manage">Manage Tests</NavItem>
              <NavItem to="/tutor/doubts">Doubts</NavItem>
              <NavItem to="/chat">Chat</NavItem>
            </>
          )}

          {/* Common */}
          <NavItem to="/profile">Profile</NavItem>
          <NavItem to="/help">Help</NavItem>

          {user && <NotificationBell />}

          {user ? (
            <button
              onClick={logout}
              className="ml-1 inline-flex items-center rounded-2xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20"
            >
              Logout
            </button>
          ) : (
            <Link
              to="/login"
              className="ml-1 inline-flex items-center rounded-2xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20"
            >
              Login
            </Link>
          )}
        </div>

        {/* Mobile: right controls (bell + hamburger) */}
        <div className="flex items-center gap-2 md:hidden">
          {user && <NotificationBell />}
          <button
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle menu"
            aria-expanded={open}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 shadow-sm transition hover:bg-slate-100 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5">
              {open ? (
                <path fillRule="evenodd" d="M5.47 5.47a.75.75 0 0 1 1.06 0L12 10.94l5.47-5.47a.75.75 0 1 1 1.06 1.06L13.06 12l5.47 5.47a.75.75 0 0 1-1.06 1.06L12 13.06l-5.47 5.47a.75.75 0 0 1-1.06-1.06L10.94 12 5.47 6.53a.75.75 0 0 1 0-1.06z" clipRule="evenodd" />
              ) : (
                <path fillRule="evenodd" d="M3.75 5a.75.75 0 0 1 .75-.75h15a.75.75 0 0 1 0 1.5h-15A.75.75 0 0 1 3.75 5zm0 7a.75.75 0 0 1 .75-.75h15a.75.75 0 0 1 0 1.5h-15a.75.75 0 0 1-.75-.75zm0 7a.75.75 0 0 1 .75-.75h15a.75.75 0 0 1 0 1.5h-15a.75.75 0 0 1-.75-.75z" clipRule="evenodd" />
              )}
            </svg>
          </button>
        </div>
      </nav>

      {/* Mobile dropdown panel */}
      <div
        className={cx(
          'md:hidden',
          open ? 'block' : 'hidden'
        )}
      >
        <div className="mx-auto max-w-6xl px-4 pb-4 md:px-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
            <div className="grid grid-cols-2 gap-2">
              {isLearner && (
                <>
                  <NavItem to="/notes" onClick={() => setOpen(false)}>Notes</NavItem>
                  <NavItem to="/tests" onClick={() => setOpen(false)}>Tests</NavItem>
                  <NavItem to="/progress" onClick={() => setOpen(false)}>Progress</NavItem>
                  <NavItem to="/doubts" onClick={() => setOpen(false)}>Doubts</NavItem>
                  <NavItem to="/chat" onClick={() => setOpen(false)}>Chat</NavItem>
                </>
              )}

              {isTutor && (
                <>
                  <NavItem to="/tests/create" onClick={() => setOpen(false)}>Create Test</NavItem>
                  <NavItem to="/tests/manage" onClick={() => setOpen(false)}>Manage Tests</NavItem>
                  <NavItem to="/tutor/doubts" onClick={() => setOpen(false)}>Doubts</NavItem>
                  <NavItem to="/chat" onClick={() => setOpen(false)}>Chat</NavItem>
                </>
              )}

              {/* Common */}
              <NavItem to="/profile" onClick={() => setOpen(false)}>Profile</NavItem>
              <NavItem to="/help" onClick={() => setOpen(false)}>Help</NavItem>
            </div>

            <div className="mt-3">
              {user ? (
                <button
                  onClick={logout}
                  className="w-full rounded-2xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20"
                >
                  Logout
                </button>
              ) : (
                <Link
                  to="/login"
                  className="block w-full rounded-2xl bg-blue-600 px-4 py-2 text-center text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-500/20"
                  onClick={() => setOpen(false)}
                >
                  Login
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
