import { useEffect, useMemo, useState } from 'react';
import useAuth from '../hooks/useAuth';
import * as prof from '../services/profile';
import toast from 'react-hot-toast';

function cx(...arr) { return arr.filter(Boolean).join(' '); }

function initials(name = '', email = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length) return parts.slice(0, 2).map((p) => p[0]).join('').toUpperCase();
  const at = String(email).split('@')[0] || '?';
  return at.slice(0, 2).toUpperCase();
}

function Badge({ children, color = 'blue' }) {
  const palette = {
    blue: 'text-blue-700 bg-blue-50 ring-blue-200/70',
    green: 'text-emerald-700 bg-emerald-50 ring-emerald-200/70',
    gray: 'text-slate-700 bg-slate-100 ring-slate-200/70',
  };
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset', palette[color] || palette.gray)}>
      {children}
    </span>
  );
}

export default function Profile() {
  const { user, setUser, logout } = useAuth();
  const [me, setMe] = useState(null);
  const [loading, setLoading] = useState(true);

  const [account, setAccount] = useState({ name: '' });
  const [pwd, setPwd] = useState({ currentPassword: '', newPassword: '' });
  const [roleFields, setRoleFields] = useState({
    comfortableLanguages: '',
    learningLanguage: '',
    teachingLanguages: '',
    gender: '',
  });

  async function load() {
    setLoading(true);
    try {
      const m = await prof.me();
      setMe(m);
      setAccount({ name: m.name });
      setRoleFields({
        gender: m.profile?.gender || '',
        comfortableLanguages: (m.profile?.comfortableLanguages || []).join(', '),
        learningLanguage: m.profile?.learningLanguage || '',
        teachingLanguages: (m.profile?.teachingLanguages || []).join(', '),
      });
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => { load(); }, []);

  async function saveRole(e) {
    e.preventDefault();
    try {
      const payload = {
        gender: roleFields.gender || 'prefer-not-to-say',
        comfortableLanguages: roleFields.comfortableLanguages.split(',').map((s) => s.trim()).filter(Boolean),
      };
      if (me.profile.role === 'learner') {
        payload.learningLanguage = roleFields.learningLanguage || '';
        await prof.updateLearner({
          ...payload,
          deadline: me.profile.deadline || new Date().toISOString(),
          hoursPerDay: me.profile.hoursPerDay || 0,
          hoursPerWeek: me.profile.hoursPerWeek || 0,
        });
      } else {
        payload.teachingLanguages = roleFields.teachingLanguages.split(',').map((s) => s.trim()).filter(Boolean);
        await prof.updateTutor(payload);
      }
      toast.success('Profile saved');
      setUser({ ...user });
      load();
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Save failed');
    }
  }

  async function changePassword(e) {
    e.preventDefault();
    try {
      await prof.changePassword(pwd);
      toast.success('Password changed');
      setPwd({ currentPassword: '', newPassword: '' });
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Password change failed');
    }
  }

  async function deleteAccount() {
    if (!confirm('Delete your account and all data? This cannot be undone.')) return;
    try {
      await prof.deleteMe();
      toast.success('Account deleted');
      logout();
    } catch (e) {
      toast.error(e?.response?.data?.message || 'Delete failed');
    }
  }

  const isLearner = me?.profile?.role === 'learner';

  const saveDisabled = useMemo(() => {
    if (!me) return true;
    const comfy = (me.profile?.comfortableLanguages || []).join(', ');
    const teach = (me.profile?.teachingLanguages || []).join(', ');
    return (
      (roleFields.gender || '') === (me.profile?.gender || '') &&
      roleFields.comfortableLanguages === comfy &&
      (isLearner ? roleFields.learningLanguage === (me.profile?.learningLanguage || '') : roleFields.teachingLanguages === teach)
    );
  }, [me, roleFields, isLearner]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 h-6 w-40 animate-pulse rounded bg-slate-200" />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-10 animate-pulse rounded-2xl bg-slate-200" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (!me) return null;

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      {/* Account basics */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="grid h-12 w-12 place-items-center rounded-full bg-gradient-to-br from-slate-200 to-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200">
              <span className="text-sm font-semibold">{initials(me.name, me.email)}</span>
            </div>
            <div>
              <div className="text-base font-semibold text-slate-900">{me.name}</div>
              <div className="text-xs text-slate-500">{me.email}</div>
            </div>
          </div>
          <Badge color={isLearner ? 'green' : 'blue'}>Role: {me.profile.role}</Badge>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label htmlFor="name" className="text-xs font-medium text-slate-600">Name</label>
            <input
              id="name"
              className="input mt-1"
              value={account.name}
              onChange={(e) => setAccount({ name: e.target.value })}
              placeholder="Your full name"
            />
          </div>
          <div>
            <label htmlFor="email" className="text-xs font-medium text-slate-600">Email</label>
            <input id="email" className="input mt-1 opacity-70" value={me.email} disabled />
          </div>
        </div>
      </section>

      {/* Role-specific languages */}
      <form onSubmit={saveRole} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 text-base font-semibold text-slate-900">Preferences</div>
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label htmlFor="gender" className="text-xs font-medium text-slate-600">Gender</label>
            <select
              id="gender"
              className="input mt-1"
              value={roleFields.gender}
              onChange={(e) => setRoleFields({ ...roleFields, gender: e.target.value })}
            >
              <option value="">Select…</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="non-binary">Non-binary</option>
              <option value="prefer-not-to-say">Prefer not to say</option>
              {/* Preserve custom values by allowing free-form when already set */}
              {roleFields.gender && !['male','female','non-binary','prefer-not-to-say'].includes(roleFields.gender) && (
                <option value={roleFields.gender}>{roleFields.gender}</option>
              )}
            </select>
          </div>
          <div>
            <label htmlFor="comfortable" className="text-xs font-medium text-slate-600">Comfortable languages (comma)</label>
            <input
              id="comfortable"
              className="input mt-1"
              value={roleFields.comfortableLanguages}
              onChange={(e) => setRoleFields({ ...roleFields, comfortableLanguages: e.target.value })}
              placeholder="e.g., English, Hindi"
            />
          </div>

          {isLearner ? (
            <div className="md:col-span-2">
              <label htmlFor="learning" className="text-xs font-medium text-slate-600">Language interested in (learning)</label>
              <input
                id="learning"
                className="input mt-1"
                value={roleFields.learningLanguage}
                onChange={(e) => setRoleFields({ ...roleFields, learningLanguage: e.target.value })}
                placeholder="e.g., Spanish"
              />
            </div>
          ) : (
            <div className="md:col-span-2">
              <label htmlFor="teaching" className="text-xs font-medium text-slate-600">Teaching languages (comma)</label>
              <input
                id="teaching"
                className="input mt-1"
                value={roleFields.teachingLanguages}
                onChange={(e) => setRoleFields({ ...roleFields, teachingLanguages: e.target.value })}
                placeholder="e.g., English, French"
              />
            </div>
          )}
        </div>
        <div className="mt-3 flex gap-2">
          <button
            className={cx('btn btn-primary', saveDisabled && 'opacity-60 cursor-not-allowed')}
            type="submit"
            disabled={saveDisabled}
          >
            Save
          </button>
        </div>
      </form>

      {/* Change password */}
      <form onSubmit={changePassword} className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 text-base font-semibold text-slate-900">Change Password</div>
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label htmlFor="curpwd" className="text-xs font-medium text-slate-600">Current password</label>
            <input
              id="curpwd"
              className="input mt-1"
              type="password"
              value={pwd.currentPassword}
              onChange={(e) => setPwd({ ...pwd, currentPassword: e.target.value })}
              required
              autoComplete="current-password"
            />
          </div>
          <div>
            <label htmlFor="newpwd" className="text-xs font-medium text-slate-600">New password</label>
            <input
              id="newpwd"
              className="input mt-1"
              type="password"
              value={pwd.newPassword}
              onChange={(e) => setPwd({ ...pwd, newPassword: e.target.value })}
              required
              autoComplete="new-password"
            />
          </div>
        </div>
        <div className="mt-3">
          <button className="btn btn-primary" type="submit">Update Password</button>
          <p className="mt-1 text-[10px] text-slate-500">Use at least 8 characters with a mix of letters and numbers.</p>
        </div>
      </form>

      {/* Danger zone */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-2 text-base font-semibold text-red-600">Danger Zone</div>
        <p className="mb-3 text-sm text-slate-600">Deleting your account is permanent and will remove all your data.</p>
        <button
          className="rounded-2xl bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700 focus:outline-none focus-visible:ring-4 focus-visible:ring-red-500/20"
          onClick={deleteAccount}
        >
          Delete Account
        </button>
      </section>
    </div>
  );
}
