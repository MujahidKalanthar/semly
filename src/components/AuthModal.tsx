import React, { useId, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  Mail,
  UserPlus,
} from 'lucide-react';
import { Button, InputField, Modal } from '@/components/ui/Primitives';
import { useSemlyStore } from '@/hooks/useSemlyStore';
import { checkPasswordPolicy } from '@/utils/passwordPolicy';

type AuthMode = 'signin' | 'signup' | 'reset';

export function AuthModal({
  open,
  onClose,
  onAuthenticated,
  contextMessage,
  initialMode = 'signin',
}: {
  open: boolean;
  onClose: () => void;
  onAuthenticated?: () => void;
  contextMessage?: string;
  initialMode?: AuthMode;
}) {
  const {
    supabaseConfigured,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
  } = useSemlyStore();

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const pwdId = useId();
  const confirmPwdId = useId();
  const policy = checkPasswordPolicy(password);
  const passwordsMatch = confirmPassword.length === 0 || password === confirmPassword;

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const trimmedEmail = email.trim();
    if (mode === 'signup') {
      if (!policy.isValid) {
        setErrorMsg('Please meet all password requirements below before creating your account.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'signin') {
        const res = await signInWithEmail(trimmedEmail, password);
        if (res.error) {
          setErrorMsg(res.error);
        } else {
          onClose();
          onAuthenticated?.();
        }
      } else if (mode === 'signup') {
        const res = await signUpWithEmail(trimmedEmail, password);
        if (res.error) {
          setErrorMsg(res.error);
        } else {
          onClose();
          onAuthenticated?.();
        }
      } else {
        const res = await sendPasswordReset(trimmedEmail);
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
          <div className="flex items-center gap-2.5 pb-1">
            <img
              src="/icons/icon-192.png"
              alt="SEMLY"
              className="h-9 w-9 rounded-[11px] object-cover shadow-xs"
            />
            <div>
              <div className="font-display text-sm font-bold tracking-[-0.02em] text-ink">
                SEMLY
              </div>
              <div className="text-[11px] text-muted">Campus Companion</div>
            </div>
          </div>

          {contextMessage && (
            <p className="rounded-[10px] border border-accent/25 bg-accent-subtle/60 px-3 py-2 text-[13px] text-accent-text">
              {contextMessage}
            </p>
          )}

          <div className="grid grid-cols-2 gap-1 rounded-full bg-subtle p-1">
            <button
              type="button"
              aria-pressed={mode === 'signin'}
              onClick={() => switchMode('signin')}
              className={`min-h-[40px] cursor-pointer rounded-full text-[13px] font-semibold transition-colors duration-150 ${
                mode === 'signin'
                  ? 'bg-surface text-accent-text shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              aria-pressed={mode === 'signup'}
              onClick={() => switchMode('signup')}
              className={`min-h-[40px] cursor-pointer rounded-full text-[13px] font-semibold transition-colors duration-150 ${
                mode === 'signup'
                  ? 'bg-surface text-accent-text shadow-xs'
                  : 'text-ink-secondary hover:text-ink'
              }`}
            >
              Sign Up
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
            <div className="space-y-2">
              <label htmlFor={pwdId} className="block text-[13px] font-medium text-ink-secondary">
                Password
              </label>
              <div className="relative">
                <input
                  id={pwdId}
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? 'Minimum 12 characters' : 'Enter password'}
                  className="min-h-[48px] w-full rounded-[16px] border border-border-default bg-sunken/80 py-2.5 pl-4 pr-11 text-base text-ink placeholder:text-muted transition-colors focus:border-accent focus:bg-surface sm:min-h-[44px] sm:text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-subtle hover:text-ink"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {mode === 'signup' && (
                <div className="space-y-2 rounded-[16px] border border-border-subtle bg-subtle/50 p-3.5 text-xs">
                  {/* Trackizer-inspired segmented password strength bar */}
                  <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
                    {policy.rules.slice(0, 4).map((rule) => (
                      <span
                        key={`bar-${rule.id}`}
                        className={`h-1 rounded-full transition-colors duration-200 ${
                          rule.met ? 'bg-success' : 'bg-border-default'
                        }`}
                      />
                    ))}
                  </div>
                  <ul className="space-y-1 pt-0.5">
                    {policy.rules.map((rule) => (
                      <li
                        key={rule.id}
                        className={`flex items-center gap-2 ${
                          rule.met ? 'text-success' : 'text-muted'
                        }`}
                      >
                        <Check
                          className={`h-3.5 w-3.5 shrink-0 ${
                            rule.met ? 'opacity-100' : 'opacity-30'
                          }`}
                        />
                        <span>{rule.label}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {mode === 'signup' && (
            <div className="space-y-2">
              <label
                htmlFor={confirmPwdId}
                className="block text-[13px] font-medium text-ink-secondary"
              >
                Confirm Password
              </label>
              <div className="relative">
                <input
                  id={confirmPwdId}
                  name="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  aria-invalid={!passwordsMatch || undefined}
                  className={`min-h-[48px] w-full rounded-[16px] border bg-sunken/80 py-2.5 pl-4 pr-11 text-base text-ink placeholder:text-muted transition-colors focus:border-accent focus:bg-surface sm:min-h-[44px] sm:text-sm ${
                    passwordsMatch ? 'border-border-default' : 'border-danger'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((v) => !v)}
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute right-1.5 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-subtle hover:text-ink"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {!passwordsMatch && (
                <p className="text-xs text-danger">Passwords do not match.</p>
              )}
            </div>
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
                onClick={() => switchMode('reset')}
                className="min-h-[36px] text-[13px] font-medium text-accent-text hover:underline"
              >
                Forgot password?
              </button>
            ) : (
              <button
                type="button"
                onClick={() => switchMode('signin')}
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
