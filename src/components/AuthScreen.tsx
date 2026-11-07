/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { Eye, EyeOff, Lock, Mail, User, WalletCards, UserPlus, LogIn, AlertCircle, Settings } from 'lucide-react';
import { auth, db, isFirebaseConfigured } from '../firebase.ts';

interface AuthScreenProps {
  onConfigHelpRequested?: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onConfigHelpRequested }) => {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const configured = isFirebaseConfigured();

  const handleModeChange = (newMode: 'login' | 'signup') => {
    setMode(newMode);
    setError(null);
  };

  const getFriendlyErrorMessage = (errCode: string, defaultMsg: string): string => {
    switch (errCode) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
        return 'Incorrect email or password. Please check and try again.';
      case 'auth/user-not-found':
        return 'No family account found with this email. Please check your spelling or switch to Sign Up.';
      case 'auth/email-already-in-use':
        return 'An account already exists with this email. Please switch to Login.';
      case 'auth/weak-password':
        return 'Password must be at least 6 characters long.';
      case 'auth/invalid-email':
        return 'Please enter a valid email address.';
      case 'auth/network-request-failed':
        return 'Network error. Please check your internet connection.';
      case 'auth/too-many-requests':
        return 'Too many failed login attempts. Please wait a moment and try again.';
      case 'auth/operation-not-allowed':
        return 'Email/Password sign-in is not enabled in Firebase Console. Please enable it under Auth > Sign-in method.';
      default:
        if (defaultMsg.includes('API key not valid')) {
          return 'Firebase API Key is not configured yet. Please update src/firebase.ts with your Firebase project credentials.';
        }
        return defaultMsg || 'Authentication failed. Please try again.';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setError('Please enter your email address.');
      return;
    }

    if (!password) {
      setError('Please enter your password.');
      return;
    }

    if (mode === 'signup') {
      const cleanName = displayName.trim();
      if (!cleanName) {
        setError('Please enter your family member name (e.g. Dad, Mom, Mani).');
        return;
      }
      if (password.length < 6) {
        setError('Password must be at least 6 characters.');
        return;
      }
    }

    setIsSubmitting(true);

    try {
      if (mode === 'signup') {
        const userCredential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        const user = userCredential.user;

        // Update Auth Profile
        const trimmedName = displayName.trim();
        await updateProfile(user, { displayName: trimmedName });

        // Save User Profile in Firestore 'users' collection
        try {
          await setDoc(doc(db, 'users', user.uid), {
            uid: user.uid,
            displayName: trimmedName,
            email: cleanEmail,
            createdAt: serverTimestamp(),
          });
        } catch (dbErr) {
          console.warn('Note: Could not create user profile document in Firestore:', dbErr);
        }
      } else {
        // Login flow
        await signInWithEmailAndPassword(auth, cleanEmail, password);
      }
    } catch (err: any) {
      console.error('Firebase Auth error:', err);
      const code = err?.code || '';
      const msg = err?.message || '';
      setError(getFriendlyErrorMessage(code, msg));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center px-4 py-8 sm:px-6 lg:px-8">
      <div className="w-full max-w-md mx-auto">
        {/* Firebase setup notice banner if placeholders are active */}
        {!configured && (
          <div className="mb-4 p-3.5 bg-amber-50 border border-amber-200 rounded-2xl shadow-xs text-xs text-amber-900 flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Firebase Credentials Needed</p>
                <p className="text-[11px] text-amber-800 mt-0.5">
                  Update <code className="bg-amber-100 px-1 py-0.5 rounded font-mono">src/firebase.ts</code> or add your keys to connect your live family cloud database.
                </p>
              </div>
            </div>
            {onConfigHelpRequested && (
              <button
                type="button"
                onClick={onConfigHelpRequested}
                className="shrink-0 p-1.5 text-amber-800 hover:text-amber-950 rounded-lg hover:bg-amber-100"
                aria-label="Configuration instructions"
              >
                <Settings className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* App Branding */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-slate-900 text-white shadow-sm mb-3">
            <WalletCards className="w-7 h-7" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Household Expenses
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Real-time family budget & expense sync
          </p>
        </div>

        {/* Card */}
        <div className="bg-white px-5 py-7 sm:px-8 rounded-3xl border border-slate-200/90 shadow-sm">
          {/* Tabs: Login | Sign Up */}
          <div
            className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl mb-6"
            role="tablist"
            aria-label="Authentication Options"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => handleModeChange('login')}
              className={`min-h-[44px] flex items-center justify-center gap-2 text-sm font-semibold rounded-lg transition-all ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>Login</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => handleModeChange('signup')}
              className={`min-h-[44px] flex items-center justify-center gap-2 text-sm font-semibold rounded-lg transition-all ${
                mode === 'signup'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              <span>Sign Up</span>
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {error && (
              <div
                role="alert"
                className="p-3 text-xs font-medium text-rose-800 bg-rose-50 border border-rose-200 rounded-xl leading-relaxed flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Display Name Field (Sign Up Only) */}
            {mode === 'signup' && (
              <div>
                <label
                  htmlFor="auth-display-name"
                  className="block text-xs font-semibold text-slate-800 uppercase tracking-wider mb-1.5"
                >
                  Family Member Name
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <User className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <input
                    id="auth-display-name"
                    name="displayName"
                    type="text"
                    autoComplete="name"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Dad, Mom, Mani"
                    className="block w-full min-h-[48px] pl-11 pr-4 py-2.5 text-base text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900"
                  />
                </div>
              </div>
            )}

            {/* Email Field with Mobile inputMode="email" */}
            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-semibold text-slate-800 uppercase tracking-wider mb-1.5"
              >
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Mail className="w-5 h-5" aria-hidden="true" />
                </div>
                <input
                  id="auth-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck="false"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="family@example.com"
                  className="block w-full min-h-[48px] pl-11 pr-4 py-2.5 text-base text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
              </div>
            </div>

            {/* Password Field */}
            <div>
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold text-slate-800 uppercase tracking-wider mb-1.5"
              >
                Password {mode === 'signup' && '(min 6 chars)'}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-5 h-5" aria-hidden="true" />
                </div>
                <input
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="block w-full min-h-[48px] pl-11 pr-12 py-2.5 text-base text-slate-900 placeholder:text-slate-400 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-slate-900"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 min-w-[48px] min-h-[48px] px-3 flex items-center justify-center text-slate-500 hover:text-slate-800 rounded-r-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="w-5 h-5" aria-hidden="true" />
                  ) : (
                    <Eye className="w-5 h-5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[48px] mt-2 px-4 py-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-slate-900 active:scale-[0.99] disabled:opacity-60"
            >
              {isSubmitting ? (
                <span>Connecting...</span>
              ) : mode === 'login' ? (
                <>
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                  <span>Log In to Family Tracker</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" aria-hidden="true" />
                  <span>Create Account & Join Family</span>
                </>
              )}
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-slate-500 mt-5">
          🔒 Real-time cloud sync powered by Google Firebase
        </p>
      </div>
    </div>
  );
};
