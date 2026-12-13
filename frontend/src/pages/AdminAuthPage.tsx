import { AnimatedAuthPortal } from '../components/AnimatedAuthPortal';
import { CheckCircleIcon, ShieldIcon } from '../components/Icons';
import { useAuth } from '../context/useAuth';

interface AdminAuthPageProps {
  onNavigate: (path: string) => void;
  onToast: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function AdminAuthPage({ onNavigate, onToast }: AdminAuthPageProps) {
  const {
    loginAsAdmin,
    registerAdminApplication,
    pendingAdminNotice,
    clearPendingAdminNotice,
  } = useAuth();

  if (pendingAdminNotice) {
    return (
      <section className="relative overflow-hidden bg-slate-950 py-16 text-white">
        <div
          aria-hidden="true"
          className="animate-aurora pointer-events-none absolute -top-24 left-1/3 h-80 w-80 rounded-full bg-indigo-600/25 blur-3xl"
        />
        <div className="animate-scale-in relative mx-auto max-w-lg px-4">
          <div className="rounded-3xl border border-white/15 bg-slate-900/85 p-8 text-center shadow-2xl backdrop-blur-xl">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-300">
              <ShieldIcon className="h-7 w-7" />
            </div>
            <h1 className="mt-5 text-2xl font-extrabold text-white">
              Approval Pending
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              {pendingAdminNotice}
            </p>
            <div className="mt-5 flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-xs text-slate-300">
              <CheckCircleIcon className="h-4 w-4 text-emerald-300" />
              <span>
                Once a super_admin approves your request, you can sign in here.
              </span>
            </div>
            <div className="mt-6 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  clearPendingAdminNotice();
                }}
                className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:-translate-y-0.5"
              >
                Back to Admin Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  clearPendingAdminNotice();
                  onNavigate('/');
                }}
                className="rounded-xl border border-white/15 px-5 py-2.5 text-sm font-semibold text-slate-200 hover:bg-white/10"
              >
                Home
              </button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <AnimatedAuthPortal
      portalType="admin"
      onLogin={async (email, password) => {
        await loginAsAdmin(email, password);
        onToast('success', 'Administrator signed in.');
        onNavigate('/admin');
      }}
      onRegister={async (payload) => {
        await registerAdminApplication(payload);
        onToast('info', 'Administrator application submitted for approval.');
      }}
      onSwitchPortal={() => onNavigate('/auth')}
    />
  );
}
