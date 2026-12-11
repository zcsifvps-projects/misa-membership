import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Landmark, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { memberService } from '@/services/memberService';
import type { PaymentAccountAdmin, PaymentAccountInput, PaymentAccountPublic, PaymentAccountType } from '@/types';
import { cn } from '@/lib/utils';
import { ACCOUNT_TYPE_INFO, ACCOUNT_TYPE_ORDER } from './accountTypes';
import { MethodLogo, PaymentMethods } from './PaymentMethods';

const toPublic = (a: PaymentAccountAdmin): PaymentAccountPublic => ({ ...a, label: a.displayLabel });
const summary = (a: PaymentAccountAdmin) => [a.type === 'bank' ? a.bankName : '', a.accountName, a.accountNumber].filter(Boolean).join(' · ');

/** Resize a picked image to at most 256 px and encode it small enough for the server (40 KB). */
const LOGO_MAX_BYTES = 40 * 1024;
const shrinkLogo = (file: File): Promise<string> => new Promise((resolve, reject) => {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) { reject(new Error('Choose a PNG, JPG or WebP image.')); return; }
  if (file.size > 5 * 1024 * 1024) { reject(new Error('That image is larger than 5 MB.')); return; }
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    URL.revokeObjectURL(url);
    const scale = Math.min(1, 256 / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) { reject(new Error('Your browser could not read the image.')); return; }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const size = (d: string) => Math.ceil((d.length - d.indexOf(',') - 1) * 3 / 4);
    for (const [type, q] of [['image/png', undefined], ['image/webp', 0.9], ['image/webp', 0.75], ['image/jpeg', 0.8]] as const) {
      const data = canvas.toDataURL(type, q);
      if (data.startsWith(`data:${type}`) && size(data) <= LOGO_MAX_BYTES) { resolve(data); return; }
    }
    reject(new Error('That image is too detailed to use as a logo. Try a simpler or smaller image.'));
  };
  img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That file could not be read as an image.')); };
  img.src = url;
});

type Draft = Required<Pick<PaymentAccountInput, 'type' | 'enabled' | 'label' | 'bankName' | 'branch' | 'accountName' | 'accountNumber' | 'note'>>;
const EMPTY: Draft = { type: 'bank', enabled: true, label: '', bankName: '', branch: '', accountName: '', accountNumber: '', note: '' };

/**
 * Settings → Payments → Where members pay. Administrators add the bank accounts and mobile-money numbers, their
 * logos, and switch each one on or off. Members' Subscription page shows exactly this (switched-on ones, in this
 * order). Every change is recorded in the audit log with the old and new details.
 */
export const PaymentAccountsCard = () => {
  const [accounts, setAccounts] = useState<PaymentAccountAdmin[] | null>(null);
  const [max, setMax] = useState(12);
  const [loadError, setLoadError] = useState('');
  const [editing, setEditing] = useState<PaymentAccountAdmin | 'new' | null>(null);
  const [removing, setRemoving] = useState<PaymentAccountAdmin | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(() => memberService.getPaymentAccountsAdmin()
    .then((r) => { setAccounts(r.accounts); setMax(r.max); setLoadError(''); })
    .catch((e) => setLoadError(e instanceof Error ? e.message : 'The payment methods could not be loaded.')), []);
  useEffect(() => { load(); }, [load]);

  const replace = (a: PaymentAccountAdmin) => setAccounts((list) => (list ? list.map((x) => (x.id === a.id ? a : x)) : list));

  const toggle = async (a: PaymentAccountAdmin, enabled: boolean) => {
    setBusyId(a.id);
    try { replace(await memberService.updatePaymentAccount(a.id, { enabled })); toast.success(enabled ? `${a.displayLabel} is shown to members` : `${a.displayLabel} is hidden from members`); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Not saved.'); }
    finally { setBusyId(null); }
  };

  const move = async (index: number, dir: -1 | 1) => {
    if (!accounts) return;
    const next = [...accounts];
    const [item] = next.splice(index, 1);
    next.splice(index + dir, 0, item);
    setAccounts(next);
    try { setAccounts((await memberService.reorderPaymentAccounts(next.map((a) => a.id))).accounts); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'The order was not saved.'); load(); }
  };

  const remove = async () => {
    if (!removing) return;
    setBusyId(removing.id);
    try { await memberService.deletePaymentAccount(removing.id); toast.success(`${removing.displayLabel} removed`); setRemoving(null); load(); }
    catch (e) { toast.error(e instanceof Error ? e.message : 'Not removed.'); }
    finally { setBusyId(null); }
  };

  const shown = (accounts || []).filter((a) => a.enabled);

  return (
    <Card className="border-misa-line bg-white">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Landmark aria-hidden="true" className="h-5 w-5 text-misa-blue" />
              <CardTitle className="text-base sm:text-lg text-misa-ink">Where members pay</CardTitle>
            </div>
            <CardDescription className="mt-1.5">Bank accounts and mobile-money numbers shown on every member’s Subscription page. Members only see the methods that are switched on, in this order. Changes are recorded in the audit log.</CardDescription>
          </div>
          <Button onClick={() => setEditing('new')} disabled={!accounts || accounts.length >= max}>
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" /> Add payment method
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {loadError && <p role="alert" className="rounded-md border border-misa-danger/25 bg-misa-danger-tint px-3 py-2 text-sm text-misa-danger">{loadError} <Button size="sm" variant="outline" className="ml-2 bg-white" onClick={load}>Try again</Button></p>}
        {!accounts && !loadError && <p role="status" className="text-sm text-misa-muted">Loading…</p>}
        {accounts && accounts.length === 0 && (
          <p className="rounded-lg border border-dashed border-misa-line px-4 py-6 text-center text-sm text-misa-muted">No payment methods yet. Add MISA’s bank account and mobile-money numbers so members know where to pay.</p>
        )}
        {accounts && accounts.length > 0 && (
          <ul className="divide-y divide-misa-line rounded-lg border border-misa-line">
            {accounts.map((a, i) => (
              <li key={a.id} className={cn('flex flex-wrap items-center gap-3 px-3 py-3 sm:flex-nowrap', !a.enabled && 'bg-misa-page/60')}>
                <MethodLogo account={toPublic(a)} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-misa-ink">
                    {a.displayLabel}
                    <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-medium', a.enabled ? 'bg-misa-success-tint text-misa-success' : 'bg-slate-100 text-misa-muted')}>{a.enabled ? 'Shown' : 'Hidden'}</span>
                  </p>
                  <p className="break-words text-xs text-misa-muted [overflow-wrap:anywhere]">{summary(a) || 'No details yet'}</p>
                </div>
                <div className="flex w-full items-center justify-end gap-1 sm:w-auto">
                  <Switch checked={a.enabled} disabled={busyId === a.id} onCheckedChange={(v) => toggle(a, v)} aria-label={`Show ${a.displayLabel} to members`} className="mr-2" />
                  <Button size="icon" variant="ghost" className="h-8 w-8" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${a.displayLabel} up`}><ArrowUp className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8" disabled={i === accounts.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${a.displayLabel} down`}><ArrowDown className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setEditing(a)} aria-label={`Edit ${a.displayLabel}`}><Pencil className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" className="h-8 w-8 text-misa-danger hover:bg-misa-danger-tint hover:text-misa-danger" onClick={() => setRemoving(a)} aria-label={`Remove ${a.displayLabel}`}><Trash2 className="h-4 w-4" /></Button>
                </div>
              </li>
            ))}
          </ul>
        )}

        {accounts && accounts.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-sm font-medium text-misa-ink">What members see</h4>
            <div className="rounded-lg bg-misa-page p-3 sm:p-4">
              {shown.length ? <PaymentMethods accounts={shown.map(toPublic)} /> : <p className="text-sm text-misa-muted">Every method is hidden, so members are told to contact MISA.</p>}
            </div>
          </div>
        )}
      </CardContent>

      {editing && (
        <AccountDialog
          account={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(a, isNew) => { if (isNew) setAccounts((l) => [...(l || []), a]); else replace(a); }}
        />
      )}

      <Dialog open={!!removing} onOpenChange={(o) => { if (!o && !busyId) setRemoving(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Remove {removing?.displayLabel}?</DialogTitle>
            <DialogDescription>Members will no longer see it. Payments already made to it are not changed. To hide it for a while instead, switch it off.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRemoving(null)} disabled={!!busyId}>Cancel</Button>
            <Button variant="destructive" onClick={remove} disabled={!!busyId}>{busyId ? 'Removing…' : 'Remove'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
};

const AccountDialog = ({ account, onClose, onSaved }: { account: PaymentAccountAdmin | null; onClose: () => void; onSaved: (a: PaymentAccountAdmin, isNew: boolean) => void }) => {
  const [draft, setDraft] = useState<Draft>(account ? { type: account.type, enabled: account.enabled, label: account.label, bankName: account.bankName, branch: account.branch, accountName: account.accountName, accountNumber: account.accountNumber, note: account.note } : EMPTY);
  const [logo, setLogo] = useState<{ dataUrl: string } | 'remove' | null>(null);
  const [logoError, setLogoError] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);
  const info = ACCOUNT_TYPE_INFO[draft.type];
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const currentLogo = logo === 'remove' ? null : logo ? logo.dataUrl : account?.logoUrl ?? null;

  const pickLogo = async (f: File | undefined) => {
    setLogoError('');
    if (!f) return;
    try { setLogo({ dataUrl: await shrinkLogo(f) }); } catch (e) { setLogoError(e instanceof Error ? e.message : 'That image could not be used.'); }
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true); setError('');
    try {
      let saved = account ? await memberService.updatePaymentAccount(account.id, draft) : await memberService.createPaymentAccount(draft);
      try {
        if (logo === 'remove' && saved.logoVersion) saved = await memberService.removePaymentAccountLogo(saved.id);
        else if (logo && logo !== 'remove') saved = await memberService.setPaymentAccountLogo(saved.id, logo.dataUrl);
      } catch (le) {
        onSaved(saved, !account);
        setError(`Details saved, but the logo was not: ${le instanceof Error ? le.message : 'try again'}.`);
        setSaving(false);
        return;
      }
      onSaved(saved, !account);
      toast.success(account ? 'Payment method updated' : 'Payment method added');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Not saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !saving) onClose(); }}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{account ? `Edit ${account.displayLabel}` : 'Add a payment method'}</DialogTitle>
          <DialogDescription>Members see these details exactly as you type them. Check numbers carefully: this is where members’ money goes.</DialogDescription>
        </DialogHeader>
        <form id="pay-account-form" onSubmit={save} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="pa-type">Kind of payment method</Label>
            <Select value={draft.type} onValueChange={(v) => set('type', v as PaymentAccountType)}>
              <SelectTrigger id="pa-type"><SelectValue /></SelectTrigger>
              <SelectContent>{ACCOUNT_TYPE_ORDER.map((t) => <SelectItem key={t} value={t}>{ACCOUNT_TYPE_INFO[t].label}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {draft.type === 'other' && (
            <Field id="pa-label" label="Name shown to members" value={draft.label} onChange={(v) => set('label', v)} max={60} placeholder="e.g. Cash at the MISA office" />
          )}
          {draft.type === 'bank' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="pa-bank" label="Bank" value={draft.bankName} onChange={(v) => set('bankName', v)} max={80} placeholder="e.g. Zanaco" />
              <Field id="pa-branch" label="Branch (optional)" value={draft.branch} onChange={(v) => set('branch', v)} max={80} />
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="pa-name" label={draft.type === 'other' ? 'Pay to (optional)' : info.nameLabel === 'Recipient' ? 'Recipient name' : info.nameLabel} value={draft.accountName} onChange={(v) => set('accountName', v)} max={100}
              hint={info.mobile ? 'As it shows on the member’s phone when they send money.' : undefined} />
            <Field id="pa-number" label={info.mobile ? 'Mobile-money number' : draft.type === 'other' ? 'Number (optional)' : 'Account number'} value={draft.accountNumber} onChange={(v) => set('accountNumber', v)} max={40}
              inputMode={info.mobile ? 'tel' : 'text'} placeholder={info.mobile ? 'e.g. 097 123 4567' : undefined} />
          </div>
          <Field id="pa-note" label="Extra note (optional)" value={draft.note} onChange={(v) => set('note', v)} max={200}
            placeholder={draft.type === 'bank' ? 'e.g. Branch code 010, SWIFT ZNCOZMLU' : 'e.g. Use Send Money, not Pay Bill'} />

          <div className="space-y-2">
            <span id="pa-logo-label" className="text-sm font-medium text-misa-ink">Logo (optional)</span>
            <div className="flex flex-wrap items-center gap-3">
              <MethodLogo account={{ type: draft.type, logoUrl: currentLogo, label: '' }} />
              <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}><ImagePlus className="mr-2 h-4 w-4" aria-hidden="true" />{currentLogo ? 'Change logo' : 'Upload logo'}</Button>
              {currentLogo && <Button type="button" variant="ghost" size="sm" onClick={() => setLogo('remove')}>Remove logo</Button>}
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" aria-labelledby="pa-logo-label" tabIndex={-1}
                onChange={(e) => { pickLogo(e.target.files?.[0]); e.target.value = ''; }} />
            </div>
            <p className="text-xs text-misa-muted">PNG, JPG or WebP. It is resized automatically; a square image with a plain background looks best. Without a logo a simple icon is shown.</p>
            {logoError && <p role="alert" className="text-sm text-misa-danger">{logoError}</p>}
          </div>

          <label className="flex items-center justify-between gap-3 rounded-lg border border-misa-line px-3 py-2.5">
            <span>
              <span className="block text-sm font-medium text-misa-ink">Show to members</span>
              <span className="block text-xs text-misa-muted">Switch off to hide it without deleting it.</span>
            </span>
            <Switch checked={draft.enabled} onCheckedChange={(v) => set('enabled', v)} />
          </label>
          {error && <p role="alert" className="rounded-md border border-misa-danger/25 bg-misa-danger-tint px-3 py-2 text-sm text-misa-danger">{error}</p>}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" form="pay-account-form" disabled={saving}>{saving ? 'Saving…' : account ? 'Save changes' : 'Add payment method'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const Field = ({ id, label, value, onChange, max, placeholder, hint, inputMode }: {
  id: string; label: string; value: string; onChange: (v: string) => void; max: number; placeholder?: string; hint?: string; inputMode?: 'tel' | 'text';
}) => (
  <div className="space-y-2">
    <Label htmlFor={id}>{label}</Label>
    <Input id={id} value={value} maxLength={max} placeholder={placeholder} inputMode={inputMode} onChange={(e) => onChange(e.target.value)} aria-describedby={hint ? `${id}-hint` : undefined} />
    {hint && <p id={`${id}-hint`} className="text-xs text-misa-muted">{hint}</p>}
  </div>
);
