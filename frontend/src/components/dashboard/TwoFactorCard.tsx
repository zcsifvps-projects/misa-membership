import { useCallback, useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { toast } from 'sonner';
import { ShieldCheck, ShieldOff } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';
const headers = (): Record<string, string> => {
  const t = localStorage.getItem('authToken');
  return { 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}) };
};
async function call<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, { method, headers: headers(), body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Something went wrong');
  return data as T;
}

/** Staff (admin and finance) two-factor sign-in: turn on with an authenticator app, keep recovery codes, turn off. */
/** `onChange` runs after it is turned on or off (e.g. to refresh the signed-in user when MISA requires it). */
export const TwoFactorCard = ({ onChange }: { onChange?: () => void } = {}) => {
  const [status, setStatus] = useState<{ enabled: boolean; recoveryCodesLeft: number } | null>(null);
  const [setup, setSetup] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [codes, setCodes] = useState<string[] | null>(null);
  const [disabling, setDisabling] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setStatus(await call('/auth/2fa/status')); } catch { setStatus(null); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try { await fn(); } catch (e) { toast.error(e instanceof Error ? e.message : 'Something went wrong'); } finally { setBusy(false); }
  };

  const start = () => run(async () => { setSetup(await call('/auth/2fa/setup', 'POST')); setCode(''); });
  const enable = () => run(async () => {
    const r = await call<{ recoveryCodes: string[] }>('/auth/2fa/enable', 'POST', { code });
    setCodes(r.recoveryCodes); setSetup(null); setCode(''); await load();
    toast.success('Two-step sign-in is on');
    onChange?.();
  });
  const disable = () => run(async () => {
    await call('/auth/2fa/disable', 'POST', { password, code });
    setDisabling(false); setPassword(''); setCode(''); await load();
    toast.success('Two-step sign-in is off');
    onChange?.();
  });

  if (!status) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {status.enabled ? <ShieldCheck className="h-5 w-5 text-green-600" /> : <ShieldOff className="h-5 w-5 text-amber-600" />}
          Two-step sign-in
        </CardTitle>
        <CardDescription>
          {status.enabled
            ? `On. You enter a code from your authenticator app each time you sign in. ${status.recoveryCodesLeft} recovery code${status.recoveryCodesLeft === 1 ? '' : 's'} left.`
            : 'Off. Turn it on so a stolen password alone cannot open your account.'}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {codes && (
          <div className="rounded-md border border-amber-300 bg-amber-50 p-4">
            <p className="text-sm font-semibold text-amber-900">Save these recovery codes now. They are shown only once.</p>
            <p className="mb-2 text-xs text-amber-800">Each works one time if you lose your phone. Keep them somewhere safe and private, not on the same phone.</p>
            <div className="grid grid-cols-2 gap-1 font-mono text-sm">{codes.map((c) => <span key={c}>{c}</span>)}</div>
            <Button size="sm" variant="outline" className="mt-3" onClick={() => { navigator.clipboard?.writeText(codes.join('\n')); toast.success('Copied'); }}>Copy codes</Button>
            <Button size="sm" className="ml-2 mt-3" onClick={() => setCodes(null)}>I have saved them</Button>
          </div>
        )}

        {!status.enabled && !setup && <Button onClick={start} disabled={busy}>Set up two-step sign-in</Button>}

        {setup && (
          <div className="space-y-3">
            <p className="text-sm text-gray-700">1. In an authenticator app (Google Authenticator, Microsoft Authenticator, Authy), scan this code.</p>
            <div className="inline-block rounded bg-white p-3"><QRCodeSVG value={setup.otpauthUri} size={168} /></div>
            <p className="text-xs text-gray-600">Cannot scan? Enter this key by hand: <span className="select-all font-mono">{setup.secret}</span></p>
            <Label htmlFor="tf-code">2. Enter the 6-digit code the app shows</Label>
            <div className="flex gap-2">
              <Input id="tf-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="max-w-[10rem]" value={code} onChange={(e) => setCode(e.target.value)} />
              <Button onClick={enable} disabled={busy || code.length < 6}>Turn on</Button>
              <Button variant="outline" onClick={() => setSetup(null)} disabled={busy}>Cancel</Button>
            </div>
          </div>
        )}

        {status.enabled && !disabling && <Button variant="outline" onClick={() => { setDisabling(true); setCode(''); setPassword(''); }}>Turn off</Button>}
        {status.enabled && disabling && (
          <div className="space-y-2">
            <Label htmlFor="tf-pw">Password</Label>
            <Input id="tf-pw" type="password" autoComplete="current-password" className="max-w-xs" value={password} onChange={(e) => setPassword(e.target.value)} />
            <Label htmlFor="tf-off-code">Current 6-digit code</Label>
            <Input id="tf-off-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="max-w-[10rem]" value={code} onChange={(e) => setCode(e.target.value)} />
            <div className="flex gap-2">
              <Button variant="destructive" onClick={disable} disabled={busy || !password || code.length < 6}>Turn off</Button>
              <Button variant="outline" onClick={() => setDisabling(false)} disabled={busy}>Cancel</Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
