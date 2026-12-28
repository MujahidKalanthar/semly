import { useEffect, useState } from 'react';
import { getSupabaseClient } from '@/services/supabaseClient';
import { Button, InputField, Modal } from '@/components/ui/Primitives';
import { checkPasswordPolicy } from '@/utils/passwordPolicy';

export function PasswordRecovery() {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setOpen(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!checkPasswordPolicy(password).isValid || password !== confirmation) {
      setMessage('Use a password meeting the password requirements and enter it twice.');
      return;
    }
    const client = getSupabaseClient();
    if (!client) return;
    setBusy(true);
    try {
      const { error } = await client.auth.updateUser({ password });
      if (error) { setMessage(error.message); return; }
      setPassword('');
      setConfirmation('');
      setMessage('Password updated successfully.');
    } finally { setBusy(false); }
  };

  if (!open) return null;
  const complete = message === 'Password updated successfully.';
  return <Modal open={open} title="Choose a new password" onClose={() => setOpen(false)}>
    {complete ? <div className="space-y-3"><p role="status">{message}</p><Button onClick={() => setOpen(false)}>Done</Button></div> :
      <form className="space-y-3" onSubmit={(event) => void save(event)}>
        <InputField label="New password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        <InputField label="Confirm password" type="password" autoComplete="new-password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} required />
        {message && <p role="alert">{message}</p>}
        <Button type="submit" disabled={busy}>{busy ? 'Saving…' : 'Update password'}</Button>
      </form>}
  </Modal>;
}
