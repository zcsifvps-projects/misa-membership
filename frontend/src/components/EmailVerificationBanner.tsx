import { useState } from 'react';
import { toast } from 'sonner';
import { MailWarning } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

/** Shown to members whose e-mail address is not confirmed yet: applications cannot be submitted until it is. */
export const EmailVerificationBanner = () => {
  const { user, refreshUser } = useAuth();
  const [busy, setBusy] = useState(false);
  if (!user || user.role === 'admin' || user.emailVerified !== false) return null;

  const resend = async () => {
    setBusy(true);
    try {
      const res = await fetch(`${API_BASE}/auth/resend-verification`, { method: 'POST', headers: { Authorization: `Bearer ${localStorage.getItem('authToken')}` } });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Could not send the link');
      toast.success('We sent a new link. Check your inbox and spam folder.');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Could not send the link');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Alert className="mb-4 border-amber-300 bg-amber-50">
      <MailWarning className="h-4 w-4 text-amber-700" />
      <AlertDescription className="text-amber-900">
        <p className="font-semibold">Confirm your email address</p>
        <p className="text-sm">We sent a link to <span className="font-medium">{user.email}</span>. Open it to confirm, then you can submit your application.</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button size="sm" variant="outline" onClick={resend} disabled={busy}>Send the link again</Button>
          <Button size="sm" variant="ghost" onClick={() => refreshUser()}>I have confirmed it</Button>
        </div>
      </AlertDescription>
    </Alert>
  );
};
