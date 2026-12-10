import { useCallback, useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/components/ui/use-toast';
import { memberService } from '@/services/memberService';
import { FinanceAccount } from '@/types';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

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
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deactivating, setDeactivating] = useState<FinanceAccount | null>(null);
  const [reason, setReason] = useState('');

  const act = async (a: FinanceAccount, fn: () => Promise<void>, done: string) => {
    setBusyId(a.id);
    try { await fn(); toast({ title: done }); await load(); }
    catch (e) { toast({ title: 'That did not work', description: e instanceof Error ? e.message : 'Try again.', variant: 'destructive' }); }
    finally { setBusyId(null); }
  };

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
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <span className={a.active === false ? 'rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-misa-muted'
                        : a.passwordSet ? 'rounded-full bg-misa-success-tint px-2 py-0.5 text-xs font-medium text-misa-success' : 'rounded-full bg-misa-pending-tint px-2 py-0.5 text-xs font-medium text-misa-pending-text'}>
                        {a.active === false ? 'Deactivated' : a.passwordSet ? 'Active' : 'Invite sent, password not set'}
                      </span>
                      {a.active !== false && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-misa-muted">{a.twoFactorEnabled ? 'Two-step on' : 'Two-step off'}</span>}
                      {a.active === false ? (
                        <Button size="sm" variant="outline" disabled={busyId === a.id} onClick={() => act(a, () => memberService.reactivateFinanceAccount(a.id), 'Account reactivated')}>Reactivate</Button>
                      ) : (
                        <>
                          <Button size="sm" variant="outline" disabled={busyId === a.id} onClick={() => act(a, () => memberService.resendFinanceInvite(a.id), a.passwordSet ? 'Password link sent' : 'Invite sent again')}>
                            {a.passwordSet ? 'Send password link' : 'Resend invite'}
                          </Button>
                          <Button size="sm" variant="outline" className="text-misa-danger" disabled={busyId === a.id} onClick={() => { setReason(''); setDeactivating(a); }}>Deactivate</Button>
                        </>
                      )}
                    </div>
                    {a.lastLogin && <p className="basis-full text-xs text-misa-muted">Last sign-in {new Date(a.lastLogin).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>}
                  </li>
                ))}
              </ul>
            )}
        </CardContent>
      </Card>

      <Dialog open={!!deactivating} onOpenChange={(o) => { if (!o) setDeactivating(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Deactivate {deactivating?.firstName} {deactivating?.lastName}?</DialogTitle>
            <DialogDescription>They are signed out at once and cannot sign in until reactivated. Payments they recorded stay as they are. The reason goes in the audit log.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="fa-reason">Reason</Label>
            <Textarea id="fa-reason" rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Left MISA Zambia on 30 November 2026" />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeactivating(null)}>Keep active</Button>
            <Button variant="destructive" disabled={reason.trim().length < 5 || !deactivating || busyId === deactivating?.id}
              onClick={() => { const a = deactivating!; setDeactivating(null); act(a, () => memberService.deactivateFinanceAccount(a.id, reason.trim()), 'Account deactivated'); }}>
              Deactivate
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
