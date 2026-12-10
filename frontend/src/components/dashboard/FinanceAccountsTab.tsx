import { useCallback, useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/use-toast';
import { memberService } from '@/services/memberService';
import { FinanceAccount } from '@/types';

/** Admin only: create the finance accounts that record and confirm payments. They set their own password by email. */
export const FinanceAccountsTab = () => {
  const [accounts, setAccounts] = useState<FinanceAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const load = useCallback(async () => {
    setLoadError('');
    try { setAccounts(await memberService.getFinanceAccounts()); }
    catch (e) { setLoadError(e instanceof Error ? e.message : 'Finance accounts could not be loaded.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true); setFormError('');
    try {
      const r = await memberService.createFinanceAccount({ firstName: firstName.trim(), lastName: lastName.trim(), email: email.trim() });
      toast({
        title: 'Finance account created',
        description: r.inviteSent ? 'An email with a link to set a password has been sent.' : 'The account exists, but the invite email could not be sent. Use “Forgot password” on the login page for this address.',
      });
      setFirstName(''); setLastName(''); setEmail('');
      load();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'The account could not be created.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-w-0 space-y-5 sm:space-y-6">
      <div>
        <h1 className="text-2xl font-semibold leading-tight tracking-[-0.02em] text-misa-ink">Finance accounts</h1>
        <p className="mt-1 text-sm text-misa-muted">Finance staff record and confirm payments. They cannot see members’ documents, applications or settings, and administrators cannot record payments.</p>
      </div>

      <Card className="border-misa-line bg-white">
        <CardHeader className="pb-3"><CardTitle className="text-base font-semibold text-misa-ink">Add a finance account</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={create} className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor="fa-first">First name</Label><Input id="fa-first" required maxLength={60} value={firstName} onChange={(e) => setFirstName(e.target.value)} /></div>
            <div className="space-y-2"><Label htmlFor="fa-last">Last name</Label><Input id="fa-last" required maxLength={60} value={lastName} onChange={(e) => setLastName(e.target.value)} /></div>
            <div className="space-y-2 sm:col-span-2"><Label htmlFor="fa-email">Email</Label><Input id="fa-email" type="email" required maxLength={190} value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            {formError && <p role="alert" className="rounded-md border border-misa-danger/25 bg-misa-danger-tint px-3 py-2 text-sm text-misa-danger sm:col-span-2">{formError}</p>}
            <div className="sm:col-span-2"><Button type="submit" disabled={saving || !firstName.trim() || !lastName.trim() || !email.trim()}>{saving ? 'Creating…' : 'Create account and send invite'}</Button></div>
          </form>
        </CardContent>
      </Card>

      <Card className="border-misa-line bg-white">
        <CardHeader className="pb-3"><CardTitle className="text-base font-semibold text-misa-ink">Current finance accounts</CardTitle></CardHeader>
        <CardContent>
          {loading ? <p role="status" className="text-sm text-misa-muted">Loading…</p>
            : loadError ? <div role="alert" className="rounded-md border border-misa-danger/25 bg-misa-danger-tint px-3 py-2 text-sm text-misa-danger">{loadError} <Button size="sm" variant="outline" className="ml-2 bg-white" onClick={load}>Try again</Button></div>
            : accounts.length === 0 ? <p className="py-3 text-center text-sm text-misa-muted">No finance accounts yet.</p>
            : (
              <ul className="divide-y divide-misa-line">
                {accounts.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="break-words font-semibold text-misa-ink">{a.firstName} {a.lastName}</p>
                      <p className="break-words text-sm text-misa-muted [overflow-wrap:anywhere]">{a.email}</p>
                    </div>
                    <span className={a.passwordSet ? 'rounded-full bg-misa-success-tint px-2 py-0.5 text-xs font-medium text-misa-success' : 'rounded-full bg-misa-pending-tint px-2 py-0.5 text-xs font-medium text-misa-pending-text'}>
                      {a.passwordSet ? 'Active' : 'Invite sent, password not set'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
        </CardContent>
      </Card>
    </div>
  );
};
