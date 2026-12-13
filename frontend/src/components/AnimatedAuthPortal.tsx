import { useState, type FormEvent } from 'react';
import {
  AlertCircleIcon,
  CheckCircleIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  MailIcon,
  ShieldIcon,
  SparklesIcon,
  TicketIcon,
  UserIcon,
} from './Icons';

export type AuthMode = 'login' | 'register';

interface AnimatedAuthPortalProps {
  portalType: 'customer' | 'admin';
  initialMode?: AuthMode;
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (payload: {
    email: string;
    password: string;
    full_name?: string;
  }) => Promise<void>;
  onSwitchPortal: () => void;
}

export function AnimatedAuthPortal({
  portalType,
  initialMode = 'login',
  onLogin,
  onRegister,
  onSwitchPortal,
}: AnimatedAuthPortalProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isAdmin = portalType === 'admin';
  const isRegister = mode === 'register';

  const hasMinLength = password.length >= 8;
  const hasMixedCase = /[A-Z]/.test(password) && /[a-z]/.test(password);
  const hasDigit = /\d/.test(password);
  const strengthCount = [hasMinLength, hasMixedCase, hasDigit].filter(
    Boolean,
  ).length;
  const strengthWidth =
    strengthCount === 0
      ? '0%'
      : strengthCount === 1
        ? '33%'
        : strengthCount === 2
          ? '66%'
          : '100%';
  const strengthColor =
    strengthCount === 3
      ? 'bg-emerald-400'
      : strengthCount === 2
        ? 'bg-amber-400'
        : 'bg-rose-400';

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    if (isRegister && (!hasMinLength || !hasMixedCase || !hasDigit)) {
      setError(
        'Password must be at least 8 characters and include uppercase, lowercase, and a number.',
      );
      return;
    }

    setIsSubmitting(true);
    try {
      if (isRegister) {
        await onRegister({
          email: email.trim(),
          password,
          full_name: fullName.trim() ? fullName.trim() : undefined,
        });
      } else {
        await onLogin(email.trim(), password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const primaryTabLabel = isAdmin ? 'Admin Sign In' : 'Sign In';
  const secondaryTabLabel = isAdmin ? 'Request Access' : 'Create Account';

  return (
    <section className="relative overflow-hidden bg-slate-950 py-12 text-white sm:py-16">
      <div
        aria-hidden="true"
        className="animate-aurora pointer-events-none absolute -top-28 -left-24 h-96 w-96 rounded-full bg-indigo-600/30 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="animate-aurora-reverse pointer-events-none absolute -right-24 -bottom-28 h-96 w-96 rounded-full bg-fuchsia-600/25 blur-3xl"
      />

      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        <div className="animate-fade-up space-y-6 lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3.5 py-1.5 text-xs font-bold tracking-wide text-indigo-200 backdrop-blur-sm">
            {isAdmin ? (
              <ShieldIcon className="h-4 w-4 text-violet-300" />
            ) : (
              <SparklesIcon className="h-4 w-4 text-amber-300" />
            )}
            <span>
              {isAdmin
                ? 'Administrator Governance Portal'
                : 'StagePass Live Ticketing'}
            </span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
            {isAdmin
              ? 'Manage events with verified role security.'
              : 'Book unforgettable live events in seconds.'}
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-slate-300">
            {isAdmin
              ? 'Dedicated organizer portal to publish live experiences, adjust venue seat allocations, and review team access requests.'
              : 'Search music festivals, dance galas, gaming tournaments, sports, and theatre with live seat counts and instant digital passes.'}
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-md transition duration-300 hover:border-indigo-400/40 hover:bg-white/10">
              <TicketIcon className="h-5 w-5 text-indigo-300" />
              <p className="mt-2 text-sm font-bold text-white">
                {isAdmin ? 'Organizer Approval' : 'Instant QR Passes'}
              </p>
              <p className="mt-1 text-xs text-slate-300">
                {isAdmin
                  ? 'Every new event manager application is reviewed before publishing.'
                  : 'Receive scannable event tickets right after confirmation.'}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-md transition duration-300 hover:border-violet-400/40 hover:bg-white/10">
              <ShieldIcon className="h-5 w-5 text-violet-300" />
              <p className="mt-2 text-sm font-bold text-white">
                {isAdmin ? 'Live Venue Controls' : 'Protected Reservations'}
              </p>
              <p className="mt-1 text-xs text-slate-300">
                {isAdmin
                  ? 'Update event schedules, pricing, and capacity in seconds.'
                  : 'Cancel eligible bookings anytime before the doors open.'}
              </p>
            </div>
          </div>
        </div>

        <div className="animate-fade-up stagger-2 lg:col-span-6">
          <div className="rounded-3xl border border-white/15 bg-slate-900/80 p-6 shadow-2xl shadow-indigo-950/60 backdrop-blur-2xl sm:p-8">
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="relative grid grid-cols-2 rounded-2xl border border-white/10 bg-slate-950/80 p-1.5"
            >
              <div
                aria-hidden="true"
                className={`absolute top-1.5 bottom-1.5 left-1.5 w-[calc(50%-0.375rem)] rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 shadow-lg shadow-indigo-600/30 transition-transform duration-300 ease-out ${
                  isRegister ? 'translate-x-full' : 'translate-x-0'
                }`}
              />
              <button
                type="button"
                role="tab"
                aria-selected={!isRegister}
                onClick={() => switchMode('login')}
                className={`relative z-10 rounded-xl py-2.5 text-sm font-bold transition-colors duration-200 ${
                  !isRegister
                    ? 'text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {primaryTabLabel}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isRegister}
                onClick={() => switchMode('register')}
                className={`relative z-10 rounded-xl py-2.5 text-sm font-bold transition-colors duration-200 ${
                  isRegister
                    ? 'text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {secondaryTabLabel}
              </button>
            </div>

            <div key={`${portalType}-${mode}`} className="animate-panel-switch mt-6">
              <h2 className="text-2xl font-extrabold text-white">
                {isAdmin
                  ? isRegister
                    ? 'Apply for Admin Access'
                    : 'Administrator Sign In'
                  : isRegister
                    ? 'Create Your Account'
                    : 'Welcome Back'}
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                {isAdmin
                  ? isRegister
                    ? 'Submit your request for super_admin review.'
                    : 'Access your approved event management dashboard.'
                  : isRegister
                    ? 'Join StagePass to book and manage event tickets.'
                    : 'Sign in to browse upcoming events and bookings.'}
              </p>

              {error && (
                <div
                  role="alert"
                  className="animate-shake mt-5 flex items-start gap-2.5 rounded-2xl border border-rose-400/30 bg-rose-500/15 px-4 py-3 text-sm font-medium text-rose-200"
                >
                  <AlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                {isRegister && (
                  <div className="animate-fade-up">
                    <label
                      htmlFor="auth-full-name"
                      className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-300 uppercase"
                    >
                      Full Name
                    </label>
                    <div className="group relative">
                      <UserIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400 transition-colors group-focus-within:text-indigo-400" />
                      <input
                        id="auth-full-name"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Jane Doe"
                        className="w-full rounded-xl border border-white/10 bg-slate-950/75 py-3 pr-4 pl-10 text-sm text-white placeholder-slate-500 transition-all duration-200 focus:border-indigo-400 focus:bg-slate-950 focus:ring-4 focus:ring-indigo-500/20 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-email"
                    className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-300 uppercase"
                  >
                    Email Address
                  </label>
                  <div className="group relative">
                    <MailIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400 transition-colors group-focus-within:text-indigo-400" />
                    <input
                      id="auth-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={
                        isAdmin ? 'admin@company.com' : 'you@example.com'
                      }
                      className="w-full rounded-xl border border-white/10 bg-slate-950/75 py-3 pr-4 pl-10 text-sm text-white placeholder-slate-500 transition-all duration-200 focus:border-indigo-400 focus:bg-slate-950 focus:ring-4 focus:ring-indigo-500/20 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="mb-1.5 block text-xs font-semibold tracking-wide text-slate-300 uppercase"
                  >
                    Password
                  </label>
                  <div className="group relative">
                    <LockIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400 transition-colors group-focus-within:text-indigo-400" />
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-xl border border-white/10 bg-slate-950/75 py-3 pr-11 pl-10 text-sm text-white placeholder-slate-500 transition-all duration-200 focus:border-indigo-400 focus:bg-slate-950 focus:ring-4 focus:ring-indigo-500/20 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword ? 'Hide password' : 'Show password'
                      }
                      className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:text-white"
                    >
                      {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                    </button>
                  </div>
                </div>

                {isRegister && (
                  <div className="animate-fade-up rounded-2xl border border-white/10 bg-slate-950/60 p-3.5">
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
                      <span>Password Strength</span>
                      <span>
                        {strengthCount === 3
                          ? 'Strong'
                          : strengthCount === 2
                            ? 'Almost there'
                            : 'Weak'}
                      </span>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${strengthColor}`}
                        style={{ width: strengthWidth }}
                      />
                    </div>
                    <ul className="mt-2.5 space-y-1 text-xs">
                      <li
                        className={`flex items-center gap-1.5 transition-colors ${
                          hasMinLength ? 'text-emerald-300' : 'text-slate-400'
                        }`}
                      >
                        <CheckCircleIcon className="h-3.5 w-3.5" />
                        <span>At least 8 characters</span>
                      </li>
                      <li
                        className={`flex items-center gap-1.5 transition-colors ${
                          hasMixedCase ? 'text-emerald-300' : 'text-slate-400'
                        }`}
                      >
                        <CheckCircleIcon className="h-3.5 w-3.5" />
                        <span>Uppercase and lowercase letters</span>
                      </li>
                      <li
                        className={`flex items-center gap-1.5 transition-colors ${
                          hasDigit ? 'text-emerald-300' : 'text-slate-400'
                        }`}
                      >
                        <CheckCircleIcon className="h-3.5 w-3.5" />
                        <span>At least one number</span>
                      </li>
                    </ul>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-indigo-600/30 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-indigo-600/40 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmitting && (
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  )}
                  <span>
                    {isSubmitting
                      ? 'Please wait...'
                      : isAdmin
                        ? isRegister
                          ? 'Submit Admin Application'
                          : 'Sign In to Admin Console'
                        : isRegister
                          ? 'Create Customer Account'
                          : 'Sign In'}
                  </span>
                </button>
              </form>
            </div>

            <div className="mt-6 border-t border-white/10 pt-4 text-center">
              <button
                type="button"
                onClick={onSwitchPortal}
                className="text-xs font-semibold text-indigo-300 transition hover:text-indigo-200"
              >
                {isAdmin
                  ? '← Back to Customer Sign In'
                  : 'Event Organizer or Super Admin? Open Admin Portal →'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
