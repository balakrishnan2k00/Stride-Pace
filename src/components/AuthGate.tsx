import React, {useState} from 'react';
import {signInWithPopup, signOut, User} from 'firebase/auth';
import {Activity, Lock, LogOut, ShieldAlert} from 'lucide-react';
import {auth, googleProvider, isAuthorizedOwnerUser} from '../firebase';

interface AuthGateProps {
  user: User | null;
  authReady: boolean;
  children: React.ReactNode;
}

export const AuthGate: React.FC<AuthGateProps> = ({user, authReady, children}) => {
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Google Sign-In could not be completed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setSigningIn(false);
    }
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
        <div className="w-full max-w-md space-y-4 rounded-3xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="h-10 w-10 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="h-6 w-2/3 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
          <div className="h-4 w-full animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800/70" />
          <div className="h-12 w-full animate-pulse rounded-xl bg-slate-200 dark:bg-slate-800" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 dark:bg-slate-950">
        <div className="w-full max-w-md rounded-3xl border border-slate-200/90 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between">
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              Stride &amp; Pace
            </span>
            <Lock className="h-4 w-4 text-slate-400" />
          </div>

          <h1 className="mt-6 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Private Gym Machine Log
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            Sign in with your Google account to record and review workouts from your two gym cardio
            machines.
          </p>

          <div className="mt-5 space-y-2.5 border-y border-slate-100 py-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
            <div className="flex items-center gap-2.5">
              <Activity className="h-4 w-4 shrink-0 text-[#F94C10]" />
              <span>
                <strong className="font-semibold text-slate-900 dark:text-white">
                  Cross-Trainer (Elliptical)
                </strong>{' '}
                · Time, Distance, Calories, RPM, Resistance/P, Watt, Speed
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <Activity className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
              <span>
                <strong className="font-semibold text-slate-900 dark:text-white">
                  Turbuster Treadmill
                </strong>{' '}
                · Incline %, Speed km/h, Calories, Distance, Heart Rate, Time
              </span>
            </div>
          </div>

          {authError && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300"
            >
              {authError}
            </p>
          )}

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={signingIn}
            className="mt-6 flex min-h-[48px] w-full items-center justify-center gap-3 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white transition hover:bg-slate-800 active:scale-[0.98] disabled:opacity-60 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
          >
            <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
              />
            </svg>
            <span>{signingIn ? 'Signing in...' : 'Continue with Google'}</span>
          </button>

          <p className="mt-4 text-center text-xs text-slate-500 dark:text-slate-400">
            Access is restricted exclusively to the owner’s verified Google account.
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthorizedOwnerUser(user)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-xl font-bold text-slate-900 dark:text-white">
            Private Log — Access Restricted
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            You signed in as <span className="font-semibold">{user.email}</span>, which is not
            authorized for this personal gym log. Only the owner’s verified Google account can view
            or log sessions here.
          </p>
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="mt-6 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white transition hover:bg-slate-800 dark:bg-white dark:text-slate-900"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out &amp; Switch Account</span>
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
