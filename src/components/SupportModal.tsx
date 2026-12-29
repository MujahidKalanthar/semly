import React, { useId, useState } from 'react';
import { Send } from 'lucide-react';
import { Button, InputField, Modal, SelectField } from '@/components/ui/Primitives';
import { useSemlyStore } from '@/hooks/useSemlyStore';
import { getPlatformKind } from '@/services/platform';
import { getSupabaseClient, isSupabaseConfigured } from '@/services/supabaseClient';

const CATEGORIES = [
  'Bug',
  'UI / Design feedback',
  'Feature request',
  'General feedback',
  'Other',
] as const;

export function SupportModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { authUser, showToast } = useSemlyStore();
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('Bug');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const descId = useId();

  const handleClose = () => {
    setErrorMsg(null);
    setSent(false);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const trimmedSubject = subject.trim();
    const trimmedDesc = description.trim();
    const emailToSend = authUser?.email ?? contactEmail.trim();

    if (trimmedSubject.length < 3) {
      setErrorMsg('Please enter a short subject (at least 3 characters).');
      return;
    }
    if (trimmedDesc.length < 10) {
      setErrorMsg('Please describe the issue or feedback (at least 10 characters).');
      return;
    }
    if (!isSupabaseConfigured()) {
      setErrorMsg('Support email delivery requires Supabase to be configured.');
      return;
    }
    const supabase = getSupabaseClient();
    if (!supabase) {
      setErrorMsg('Backend service unavailable.');
      return;
    }

    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke('support-report', {
        body: {
          category,
          subject: trimmedSubject,
          description: trimmedDesc,
          contactEmail: emailToSend,
          platform: `${getPlatformKind()} · ${navigator.userAgent.slice(0, 60)}`,
        },
      });

      if (error) {
        let msg = error.message || 'Could not submit report.';
        const ctx = (error as { context?: Response }).context;
        if (ctx && typeof ctx.json === 'function') {
          try {
            const body = (await ctx.json()) as { error?: string };
            if (body?.error) msg = body.error;
          } catch {
            // keep default error
          }
        }
        setErrorMsg(msg);
        return;
      }

      if (data && typeof data === 'object' && 'error' in data && data.error) {
        setErrorMsg(String(data.error));
        return;
      }

      setSent(true);
      setSubject('');
      setDescription('');
      setContactEmail('');
      showToast('Support report sent. Thank you!');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal open={open} title="Support & Report an Issue" onClose={handleClose}>
      {sent ? (
        <div className="space-y-4 text-sm text-ink-secondary">
          <p className="font-medium text-ink">Thank you — your report has been sent.</p>
          <p>We review every bug report and piece of feedback to improve SEMLY.</p>
          <div className="flex justify-end">
            <Button size="sm" onClick={handleClose}>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <SelectField
            label="Category"
            value={category}
            onChange={(e) => setCategory(e.target.value as (typeof CATEGORIES)[number])}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </SelectField>

          <InputField
            label="Subject"
            required
            maxLength={150}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Brief summary of the issue or idea"
          />

          <div className="space-y-2">
            <label htmlFor={descId} className="block text-[13px] font-medium text-ink-secondary">
              Description
            </label>
            <textarea
              id={descId}
              required
              rows={4}
              maxLength={3000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What happened, or what would you like improved?"
              className="w-full rounded-[16px] border border-border-default bg-sunken/80 px-4 py-2.5 text-base text-ink placeholder:text-muted transition-colors focus:border-accent focus:bg-surface sm:text-sm"
            />
          </div>

          {authUser?.email ? (
            <p className="text-xs text-muted">
              Associated with your account: <span className="text-ink">{authUser.email}</span>
            </p>
          ) : (
            <InputField
              label="Contact Email (optional)"
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="For a reply if needed"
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

          <div className="flex justify-end gap-2 border-t border-border-subtle pt-4">
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              <Send className="h-4 w-4" />
              {submitting ? 'Sending...' : 'Send Report'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
