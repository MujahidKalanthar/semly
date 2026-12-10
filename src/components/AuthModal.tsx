import React, { useState } from 'react';
import { KeyRound, LogIn, Mail, UserPlus } from 'lucide-react';
import { Button, InputField, Modal } from '@/components/ui/Primitives';
import { useSemlyStore } from '@/hooks/useSemlyStore';

type AuthMode = 'signin' | 'signup' | 'reset';

export function AuthModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { supabaseConfigured, signInWithEmail, signUpWithEmail, sendPasswordReset } =
    useSemlyStore();

  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);

    try {
      if (mode === 'signin') {
        const res = await signInWithEmail(email.trim(), password);
        if (res.error) {
          setErrorMsg(res.error);
        } else {
          onClose();
        }
      } else if (mode === 'signup') {
        const res = await signUpWithEmail(email.trim(), password);
        if (res.error) {
          setErrorMsg(res.error);
        } else if (res.needsConfirmation) {
          setInfoMsg('Check your email to confirm your account before signing in.');
        } else {
          onClose();
        }
      } else {
        const res = await sendPasswordReset(email.trim());
        if (res.error) {
          setErrorMsg(res.error);
        } else {
          setInfoMsg('Password reset instructions sent to your email.');
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title={
        mode === 'signin'
          ? 'Sign In to SEMLY'
          : mode === 'signup'
            ? 'Create Student Account'
            : 'Reset Password'
      }
      onClose={onClose}
    >
      {!supabaseConfigured ? (
        <div className="space-y-4 text-sm text-ink-secondary">
          <p>
            Supabase credentials (<code className="font-mono-data">VITE_SUPABASE_URL</code> and{' '}
            <code className="font-mono-data">VITE_SUPABASE_ANON_KEY</code>) are not configured in{' '}
            <code className="font-mono-data">.env.local</code>.
          </p>
          <p className="text-muted">
            SEMLY continues to work offline using your local device database.
          </p>
          <div className="flex justify-end pt-2">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="grid grid-cols-2 gap-1.5 rounded-[10px] bg-subtle p-1">
            <button
              type="button"
              aria-pressed={mode === 'signin'}
              onClick={() => {
                setMode('signin');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className={`min-h-[38px] rounded-[8px] text-[13px] font-medium transition-colors duration-120 ${
                mode === 'signin'
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              aria-pressed={mode === 'signup'}
              onClick={() => {
                setMode('signup');
                setErrorMsg(null);
                setInfoMsg(null);
              }}
              className={`min-h-[38px] rounded-[8px] text-[13px] font-medium transition-colors duration-120 ${
                mode === 'signup'
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Register
            </button>
          </div>

          <InputField
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="student@university.edu"
          />

          {mode !== 'reset' && (
            <InputField
              label="Password"
              name="password"
              type="password"
              autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
            />
          )}

          {errorMsg && (
            <div
              role="alert"
              className="rounded-[10px] border border-danger/25 bg-danger-bg px-3 py-2.5 text-[13px] text-danger"
            >
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div
              role="status"
              className="rounded-[10px] border border-accent/25 bg-accent-subtle px-3 py-2.5 text-[13px] text-accent-text"
            >
              {infoMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {mode === 'signin' ? (
              <button
                type="button"
                onClick={() => {
                  setMode('reset');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className="min-h-[36px] text-[13px] font-medium text-accent-text hover:underline"
              >
                Forgot password?
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className="min-h-[36px] text-[13px] font-medium text-ink-secondary hover:underline"
              >
                Back to sign in
              </button>
            )}

            <Button type="submit" disabled={submitting}>
              {mode === 'signin' && <LogIn className="h-4 w-4" />}
              {mode === 'signup' && <UserPlus className="h-4 w-4" />}
              {mode === 'reset' && <KeyRound className="h-4 w-4" />}
              {submitting
                ? 'Please wait...'
                : mode === 'signin'
                  ? 'Sign In'
                  : mode === 'signup'
                    ? 'Create Account'
                    : 'Send Reset Link'}
            </Button>
          </div>

          {mode === 'signup' && (
            <p className="flex items-center gap-2 text-xs text-muted">
              <Mail className="h-3.5 w-3.5 shrink-0" />
              Original uploaded documents remain on your device only.
            </p>
          )}
        </form>
      )}
    </Modal>
  );
}
