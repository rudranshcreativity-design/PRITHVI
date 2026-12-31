import { ShieldCheck, X, LogOut } from 'lucide-react';
import { usePrithvi } from '../../context/PrithviContext';
import { ROLE_LABELS, type UserRole } from '../../types/prithvi';

export function AuthModal() {
  const {
    authModalOpen,
    setAuthModalOpen,
    user,
    userRole,
    setPreviewRole,
    signInWithGoogle,
    signOutUser,
    dbStatus,
  } = usePrithvi();

  if (!authModalOpen) return null;

  const roles = Object.keys(ROLE_LABELS) as UserRole[];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Account and role permissions"
    >
      <div className="w-full max-w-md bg-[#0B1120] border border-[#1E2B44] rounded-xl p-6 text-slate-100">
        <div className="flex items-start justify-between gap-4 border-b border-[#1E2B44] pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-50">PRITHVI Access &amp; Roles</h2>
            <p className="text-xs text-slate-400 mt-1">
              Sign in with Google to save verified reports, alerts, and audit logs to Firestore.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAuthModalOpen(false)}
            aria-label="Close access dialog"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-[#111A2E]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          {user ? (
            <div className="p-3.5 rounded-lg bg-[#111A2E] border border-[#1E2B44] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-100 truncate">
                  {user.displayName || 'Authenticated User'}
                </div>
                <div className="text-xs text-slate-400 truncate mt-0.5">
                  {user.email} · {dbStatus === 'connected' ? 'Cloud Sync Active' : 'Local Fallback'}
                </div>
              </div>
              <button
                type="button"
                onClick={signOutUser}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[#2B3C5C] text-slate-200 hover:bg-[#1E2B44] shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={signInWithGoogle}
              className="w-full py-2.5 px-4 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-sm font-medium transition-colors flex items-center justify-center gap-2"
            >
              <ShieldCheck className="w-4 h-4" />
              Continue with Google
            </button>
          )}

          <div className="pt-2 border-t border-[#1E2B44]">
            <label htmlFor="preview-role-select" className="block text-xs font-medium text-slate-300 mb-1.5">
              Preview Dashboard Role Perspective
            </label>
            <select
              id="preview-role-select"
              value={userRole}
              onChange={(e) => setPreviewRole(e.target.value as UserRole)}
              className="w-full bg-[#060A13] border border-[#1E2B44] rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-sky-500"
            >
              {roles.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">
              Client-side preview changes view emphasis only. Write permissions in Firestore are strictly enforced server-side by security rules.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
