import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { LogOut, MonitorSmartphone } from 'lucide-react';
import { memberService } from '@/services/memberService';
import type { NotifySettings, SignInEvent } from '@/types';

/** "Chrome on Windows" from a user-agent string (good enough to recognise your own devices). */
export const describeDevice = (ua?: string | null): string => {
  if (!ua) return 'Unknown device';
  const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\/|Opera/.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox'
    : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser';
  const os = /Windows/.test(ua) ? 'Windows' : /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) ? 'iPhone or iPad'
    : /Mac OS X|Macintosh/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : 'unknown system';
  return `${browser} on ${os}`;
};

const EVENT_LABELS: Record<string, string> = {
  'user.login': 'Signed in',
  'auth.2fa.failed': 'Wrong two-step code',
  'auth.2fa.recovery_used': 'Signed in with a recovery code',
  'auth.sessions.revoked': 'Signed out of other devices',
};

/** Recent sign-ins (from the audit log) and "Sign out of all other devices". */
export const SignInActivityCard = () => {
  const [rows, setRows] = useState<SignInEvent[] | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const load = () => memberService.getMySignIns().then((r) => { setRows(r); setError(false); }).catch(() => setError(true));
  useEffect(() => { load(); }, []);

  const signOutOthers = async () => {
    setBusy(true);
    try {
      await memberService.signOutOtherDevices();
      toast.success('Signed out everywhere else. This browser stays signed in.');
      load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'That did not work. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><MonitorSmartphone className="h-5 w-5 text-gray-500" aria-hidden="true" />Recent sign-ins</CardTitle>
        <CardDescription>Your last 10 sign-ins. If you do not recognise one, change your password and sign out of other devices.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? <p role="alert" className="text-sm text-red-600">Sign-ins could not be loaded.</p>
          : !rows ? <p role="status" className="text-sm text-gray-500">Loading…</p>
          : rows.length === 0 ? <p className="text-sm text-gray-500">No sign-ins recorded yet.</p>
          : (
            <ul className="divide-y divide-gray-100">
              {rows.map((r) => (
                <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2 text-sm first:pt-0 last:pb-0">
                  <span className="min-w-0">
                    <span className={r.action === 'auth.2fa.failed' ? 'font-medium text-red-700' : 'font-medium text-gray-900'}>{EVENT_LABELS[r.action] || r.action}</span>
                    <span className="text-gray-500"> · {describeDevice(r.userAgent)}{r.ipAddress ? ` · ${r.ipAddress}` : ''}</span>
                  </span>
                  <time dateTime={r.timestamp} className="shrink-0 text-xs text-gray-500">{new Date(r.timestamp).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</time>
                </li>
              ))}
            </ul>
          )}
        <div className="space-y-1 border-t border-gray-100 pt-4">
          <Button variant="outline" onClick={signOutOthers} disabled={busy}><LogOut className="mr-2 h-4 w-4" aria-hidden="true" />{busy ? 'Signing out…' : 'Sign out of all other devices'}</Button>
          <p className="text-xs text-gray-500">Ends every other session at once (other browsers, phones, shared computers). You stay signed in here.</p>
        </div>
      </CardContent>
    </Card>
  );
};

/** The e-mails this staff member wants. Finance: payment reports. Admin: new applications. */
export const EmailNotificationsCard = ({ role }: { role: 'admin' | 'finance' }) => {
  const [prefs, setPrefs] = useState<NotifySettings | null>(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => { memberService.getNotifySettings().then(setPrefs).catch(() => setPrefs(null)); }, []);
  const toggle = async (key: keyof NotifySettings, value: boolean) => {
    if (!prefs) return;
    const before = prefs;
    setPrefs({ ...prefs, [key]: value });
    setSaving(true);
    try {
      setPrefs(await memberService.updateNotifySettings({ [key]: value }));
      toast.success(value ? 'You will get these e-mails.' : 'These e-mails are turned off.');
    } catch {
      setPrefs(before);
      toast.error('Could not save. Please try again.');
    } finally {
      setSaving(false);
    }
  };
  const item = role === 'finance'
    ? { key: 'paymentReported' as const, title: 'A member reports a payment', hint: 'At most one e-mail every 2 minutes, with the number waiting. The Payments badge always shows the count.' }
    : { key: 'applicationSubmitted' as const, title: 'A membership application is submitted or resubmitted', hint: 'Says who applied and how many applications are waiting for review.' };
  return (
    <Card>
      <CardHeader>
        <CardTitle>E-mail notifications</CardTitle>
        <CardDescription>E-mails sent to you about work waiting for you.</CardDescription>
      </CardHeader>
      <CardContent>
        {!prefs ? <p role="status" className="text-sm text-gray-500">Loading…</p> : (
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <Label htmlFor={`notify-${item.key}`} className="text-sm font-medium text-gray-900">{item.title}</Label>
              <p className="mt-1 text-xs text-gray-500">{item.hint}</p>
            </div>
            <Switch id={`notify-${item.key}`} checked={prefs[item.key]} disabled={saving} onCheckedChange={(v) => toggle(item.key, v)} />
          </div>
        )}
      </CardContent>
    </Card>
  );
};
