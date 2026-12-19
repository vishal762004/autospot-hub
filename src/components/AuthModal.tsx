/**
 * @file AuthModal.tsx
 * @description Firebase Authentication modal for Auto Spot Hub.
 * Provides Email/Password Sign-In, Sign-Up, Google Authentication, and Password Reset.
 */

import React, { useEffect, useState } from 'react';
import { X, Mail, Lock, User, Phone, LogIn, UserPlus, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
} from 'firebase/auth';
import { auth, loginWithGoogle, syncUserProfileDoc } from '../lib/firebase';
import { Logo } from './Logo';
import { useBodyScrollLock } from '../utils/bodyScrollLock';
import { normalizeMobileNumber, isValidEmailAddress, isValidFullName, isValidMobileNumber } from '../utils/inputValidation';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'signin' | 'signup';
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  initialMode = 'signin',
}) => {
  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot'>(initialMode);

  // Form Fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');

  // UI States
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useBodyScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEscape);
    return () => {
      window.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const resetForm = () => {
    setError(null);
    setSuccessMsg(null);
  };

  const handleModeSwitch = (newMode: 'signin' | 'signup' | 'forgot') => {
    resetForm();
    setMode(newMode);
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    resetForm();
    setLoading(true);

    try {
      if (mode === 'signin') {
        await signInWithEmailAndPassword(auth, email, password);
        setSuccessMsg('Successfully signed in to your Auto Spot Hub account!');
        setTimeout(() => {
          onClose();
        }, 1000);
      } else if (mode === 'signup') {
        if (!isValidFullName(name)) {
          throw new Error('Enter your full legal name using letters and normal name punctuation only.');
        }
        if (!isValidEmailAddress(email)) {
          throw new Error('Enter a valid email address.');
        }
        if (phone.trim() && !isValidMobileNumber(phone)) {
          throw new Error('Enter a valid 10-digit mobile number using digits only.');
        }
        const userCred = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(userCred.user, { displayName: name });
        await syncUserProfileDoc(userCred.user, { name, phone });
        setSuccessMsg('Your account has been created. Welcome to Auto Spot Hub.');
        setTimeout(() => {
          onClose();
        }, 1200);
      } else if (mode === 'forgot') {
        await sendPasswordResetEmail(auth, email);
        setSuccessMsg(`Password reset link sent to ${email}. Please check your inbox.`);
      }
    } catch (err: unknown) {
      console.error('Firebase Auth Error:', err);
      const authError = err as { code?: string; message?: string };
      let message = authError.message || 'An authentication error occurred.';
      if (authError.code === 'auth/invalid-credential' || authError.code === 'auth/user-not-found' || authError.code === 'auth/wrong-password') {
        message = 'Invalid email or password. Please check your credentials.';
      } else if (authError.code === 'auth/email-already-in-use') {
        message = 'An account with this email address already exists. Please sign in instead.';
      } else if (authError.code === 'auth/weak-password') {
        message = 'Password should be at least 6 characters long.';
      }
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  // Google Sign In Handler
  const handleGoogleAuth = async () => {
    resetForm();
    setLoading(true);
    try {
      await loginWithGoogle();
      setSuccessMsg('Google Sign-In successful!');
      setTimeout(() => {
        onClose();
      }, 1000);
    } catch (err: unknown) {
      const authError = err as { code?: string; message?: string };
      if (authError.code !== 'auth/popup-closed-by-user') {
        setError(authError.message || 'Failed to sign in with Google.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        className="relative flex max-h-[calc(100dvh-2rem)] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-slate-700 bg-slate-900 text-white shadow-2xl sm:max-h-[min(820px,calc(100dvh-3rem))]"
        onMouseDown={(event) => event.stopPropagation()}
      >
        {/* Fixed header: the close control never scrolls out of view. */}
        <header className="relative shrink-0 border-b border-slate-800 px-6 pb-5 pt-7 sm:px-8">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="absolute right-4 top-4 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-700 bg-slate-800 text-slate-300 shadow-lg transition-colors hover:bg-slate-700 hover:text-white focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="space-y-2 text-center">
          <div className="flex justify-center">
            <Logo size="sm" showSubtitle={false} />
          </div>
          <h2 id="auth-modal-title" className="px-8 text-xl font-bold bg-gradient-to-r from-amber-200 via-white to-amber-400 bg-clip-text text-transparent">
            {mode === 'signin' && 'Sign In to Auto Spot Hub'}
            {mode === 'signup' && 'Create Your Account'}
            {mode === 'forgot' && 'Reset Your Password'}
          </h2>
          <p className="text-xs text-slate-400">
            {mode === 'signin' && 'Access your saved vehicles, orders, and test-drive bookings'}
            {mode === 'signup' && 'Unlock instant test drive bookings & personalized car recommendations'}
            {mode === 'forgot' && 'Enter your registered email to receive a password reset link'}
          </p>
          </div>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-6 py-5 sm:px-8 sm:py-6 [scrollbar-width:thin] [scrollbar-color:#475569_transparent]">
          <div className="space-y-6">
        {/* NOTIFICATIONS */}
        {error && (
          <div className="p-3 bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs rounded-xl flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs rounded-xl flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* AUTH FORM */}
        <form onSubmit={handleSubmit} className="space-y-4">
          
          {mode === 'signup' && (
            <>
              <div>
                <label className="block text-xs text-slate-400 font-medium mb-1">Full legal name</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-500 absolute left-3 top-3.5" />
                  <input
                    type="text"
                    autoComplete="name"
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Rahul Sharma"
                    required
                    className="w-full bg-slate-950 border border-slate-800 text-white pl-9 pr-3 py-2.5 rounded-xl text-xs focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-400 font-medium mb-1">Mobile Number (10 digits, optional)</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-500 absolute left-3 top-3.5" />
                  <input
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    pattern="[6-9][0-9]{9}"
                    maxLength={16}
                    value={phone}
                    onChange={(e) => setPhone(normalizeMobileNumber(e.target.value))}
                    placeholder="10-digit mobile number"
                    className="w-full bg-slate-950 border border-slate-800 text-white pl-9 pr-3 py-2.5 rounded-xl text-xs focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block text-xs text-slate-400 font-medium mb-1">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-500 absolute left-3 top-3.5" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="w-full bg-slate-950 border border-slate-800 text-white pl-9 pr-3 py-2.5 rounded-xl text-xs focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>

          {mode !== 'forgot' && (
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="block text-xs text-slate-400 font-medium">Password</label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => handleModeSwitch('forgot')}
                    className="text-[11px] text-amber-400 hover:underline"
                  >
                    Forgot Password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3 top-3.5" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full bg-slate-950 border border-slate-800 text-white pl-9 pr-3 py-2.5 rounded-xl text-xs focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold rounded-xl text-xs shadow-lg shadow-amber-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {loading ? (
              <span className="inline-block w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
            ) : mode === 'signin' ? (
              <>
                <LogIn className="w-4 h-4" />
                <span>Sign In</span>
              </>
            ) : mode === 'signup' ? (
              <>
                <UserPlus className="w-4 h-4" />
                <span>Create Account</span>
              </>
            ) : (
              <span>Send Password Reset Email</span>
            )}
          </button>
        </form>

        {/* DIVIDER */}
        {mode !== 'forgot' && (
          <>
            <div className="relative flex items-center justify-center">
              <div className="border-t border-slate-800 w-full" />
              <span className="bg-slate-900 px-3 text-[10px] text-slate-500 uppercase font-semibold">
                Or Continue With
              </span>
              <div className="border-t border-slate-800 w-full" />
            </div>

            {/* GOOGLE SIGN IN BUTTON */}
            <button
              onClick={handleGoogleAuth}
              disabled={loading}
              className="w-full py-2.5 px-4 bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 font-semibold rounded-xl text-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path
                  fill="#EA4335"
                  d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.5 1 3.7 3.6 1.9 7.3l3.7 2.9C6.5 7.2 9 5 12 5z"
                />
                <path
                  fill="#4285F4"
                  d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.8z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.6 14.8c-.2-.7-.4-1.5-.4-2.3s.2-1.6.4-2.3L1.9 7.3C.7 9.7 0 12.3 0 15s.7 5.3 1.9 7.7l3.7-2.9c-.2-.7-.4-1.5-.4-2.3z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3 0-5.5-2.2-6.4-5.2L1.9 16C3.7 19.7 7.5 23 12 23z"
                />
              </svg>
              <span>Sign in with Google</span>
            </button>
          </>
        )}

        {/* SWITCH MODES FOOTER */}
        <div className="text-center text-xs text-slate-400 pt-2 border-t border-slate-800/80">
          {mode === 'signin' && (
            <p>
              New to Auto Spot Hub?{' '}
              <button
                type="button"
                onClick={() => handleModeSwitch('signup')}
                className="text-amber-400 hover:underline font-bold"
              >
                Sign Up Now
              </button>
            </p>
          )}

          {mode === 'signup' && (
            <p>
              Already registered?{' '}
              <button
                type="button"
                onClick={() => handleModeSwitch('signin')}
                className="text-amber-400 hover:underline font-bold"
              >
                Sign In Here
              </button>
            </p>
          )}

          {mode === 'forgot' && (
            <button
              type="button"
              onClick={() => handleModeSwitch('signin')}
              className="text-amber-400 hover:underline font-bold"
            >
              ← Back to Sign In
            </button>
          )}
        </div>

          </div>
        </div>
      </section>
    </div>
  );
};
