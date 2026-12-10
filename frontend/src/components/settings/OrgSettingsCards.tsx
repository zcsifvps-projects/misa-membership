import { useEffect, useState, type ReactNode } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { memberService } from '@/services/memberService';
import type { OrgSettings } from '@/types';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/**
 * One card = one group of Organisation settings with its own Save button. Each card loads the current values,
 * edits a draft, and sends only its own fields. The server validates everything again and audit-logs each change.
 */
const useOrgDraft = <K extends keyof OrgSettings>(keys: K[]) => {
  const [saved, setSaved] = useState<OrgSettings | null>(null);
  const [draft, setDraft] = useState<Pick<OrgSettings, K> | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    memberService.getOrgSettings()
      .then((s) => { setSaved(s); setDraft(Object.fromEntries(keys.map((k) => [k, s[k]])) as Pick<OrgSettings, K>); })
      .catch(() => setError('Settings could not be loaded.'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const dirty = !!saved && !!draft && keys.some((k) => draft[k] !== saved[k]);
  const set = <F extends K>(k: F, v: OrgSettings[F]) => setDraft((d) => (d ? { ...d, [k]: v } : d));
  const save = async (successText: string) => {
    if (!draft) return;
    setSaving(true); setError('');
    try {
      const next = await memberService.updateOrgSettings(draft as Partial<OrgSettings>);
      setSaved(next);
      setDraft(Object.fromEntries(keys.map((k) => [k, next[k]])) as Pick<OrgSettings, K>);
      toast.success(successText);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.');
    } finally {
      setSaving(false);
    }
  };
  const reset = () => saved && setDraft(Object.fromEntries(keys.map((k) => [k, saved[k]])) as Pick<OrgSettings, K>);
  return { draft, set, save, saving, error, dirty, reset };
};

const SettingsCard = ({ title, description, children, footer }: { title: string; description: string; children: ReactNode; footer?: ReactNode }) => (
  <Card>
    <CardHeader>
      <CardTitle className="text-base sm:text-lg">{title}</CardTitle>
      <CardDescription>{description}</CardDescription>
    </CardHeader>
    <CardContent className="space-y-5">
      {children}
      {footer}
    </CardContent>
  </Card>
);

const SaveRow = ({ dirty, saving, error, onSave, onReset }: { dirty: boolean; saving: boolean; error: string; onSave: () => void; onReset: () => void }) => (
  <div className="space-y-2 border-t border-gray-100 pt-4">
    {error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
    <div className="flex flex-wrap justify-end gap-2">
      {dirty && <Button variant="ghost" onClick={onReset} disabled={saving}>Undo changes</Button>}
      <Button onClick={onSave} disabled={!dirty || saving}>
        {saving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving…</> : <><Save className="mr-2 h-4 w-4" />Save</>}
      </Button>
    </div>
  </div>
);

const Loading = () => <p role="status" className="flex items-center gap-2 text-sm text-gray-500"><Loader2 className="h-4 w-4 animate-spin" />Loading…</p>;

const NumberField = ({ id, label, hint, value, min, max, onChange, suffix }: { id: string; label: string; hint: string; value: number; min: number; max: number; onChange: (n: number) => void; suffix: string }) => (
  <div className="space-y-1.5">
    <Label htmlFor={id}>{label}</Label>
    <div className="flex items-center gap-2">
      <Input id={id} type="number" inputMode="numeric" min={min} max={max} step={1} className="w-28" value={Number.isFinite(value) ? value : ''}
        onChange={(e) => onChange(e.target.value === '' ? NaN : Math.trunc(Number(e.target.value)))} aria-describedby={`${id}-hint`} />
      <span className="text-sm text-gray-600">{suffix}</span>
    </div>
    <p id={`${id}-hint`} className="text-xs text-gray-500">{hint}</p>
  </div>
);

const ToggleRow = ({ id, label, hint, checked, onChange }: { id: string; label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) => (
  <div className="flex items-start justify-between gap-4">
    <div className="min-w-0">
      <Label htmlFor={id} className="text-sm font-medium text-gray-900">{label}</Label>
      <p className="mt-1 text-xs text-gray-500">{hint}</p>
    </div>
    <Switch id={id} checked={checked} onCheckedChange={onChange} />
  </div>
);

/** Renewal window and reminder e-mails. */
export const MembershipRenewalsCard = () => {
  const f = useOrgDraft(['renewalWindowDays', 'firstReminderDays', 'secondReminderDays', 'sendExpiredNotice']);
  const d = f.draft;
  return (
    <SettingsCard title="Renewals and reminders" description="When members can renew, and the reminder e-mails they get. Memberships expire on their end date (no grace period).">
      {!d ? (f.error ? <p role="alert" className="text-sm text-red-600">{f.error}</p> : <Loading />) : (
        <>
          <NumberField id="org-window" label="Renewal opens" suffix="days before the end date" min={7} max={90} value={d.renewalWindowDays}
            onChange={(n) => f.set('renewalWindowDays', n)} hint="Before this, the Renew button is greyed out and renewal payments are refused. 7 to 90 days." />
          <div className="grid gap-5 sm:grid-cols-2">
            <NumberField id="org-first" label="First reminder" suffix="days before (0 = off)" min={0} max={120} value={d.firstReminderDays}
              onChange={(n) => f.set('firstReminderDays', n)} hint="Optional early reminder, e.g. 30. Must be earlier than the second." />
            <NumberField id="org-second" label="Second reminder" suffix="days before (0 = off)" min={0} max={60} value={d.secondReminderDays}
              onChange={(n) => f.set('secondReminderDays', n)} hint="Currently 7 days." />
          </div>
          <ToggleRow id="org-expired" label="E-mail on the day a membership expires" hint="One “Your membership has expired” e-mail with a Renew link, if it was not renewed."
            checked={d.sendExpiredNotice} onChange={(v) => f.set('sendExpiredNotice', v)} />
          <SaveRow dirty={f.dirty} saving={f.saving} error={f.error} onSave={() => f.save('Renewal settings saved')} onReset={f.reset} />
        </>
      )}
    </SettingsCard>
  );
};

/** Financial year and receipt footer. */
export const FinancialSettingsCard = () => {
  const f = useOrgDraft(['financialYearStartMonth', 'receiptFooter']);
  const d = f.draft;
  return (
    <SettingsCard title="Financial year and receipts" description="Used by finance for reports and exports, and on payment confirmation e-mails.">
      {!d ? (f.error ? <p role="alert" className="text-sm text-red-600">{f.error}</p> : <Loading />) : (
        <>
          <div className="space-y-1.5">
            <Label htmlFor="org-fy">Financial year starts in</Label>
            <Select value={String(d.financialYearStartMonth)} onValueChange={(v) => f.set('financialYearStartMonth', Number(v))}>
              <SelectTrigger id="org-fy" className="w-full sm:w-56"><SelectValue /></SelectTrigger>
              <SelectContent>{MONTHS.map((m, i) => <SelectItem key={m} value={String(i + 1)}>{m}</SelectItem>)}</SelectContent>
            </Select>
            <p className="text-xs text-gray-500">Adds “This financial year” and “Last financial year” to the Payments period filter and CSV export.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="org-footer">Receipt footer</Label>
            <Textarea id="org-footer" rows={3} maxLength={500} value={d.receiptFooter} onChange={(e) => f.set('receiptFooter', e.target.value)}
              placeholder="e.g. MISA Zambia · TPIN 1000000000 · Thank you for supporting a free and independent media." />
            <p className="text-xs text-gray-500">Printed at the end of every payment confirmation e-mail. {500 - d.receiptFooter.length} characters left.</p>
          </div>
          <SaveRow dirty={f.dirty} saving={f.saving} error={f.error} onSave={() => f.save('Financial settings saved')} onReset={f.reset} />
        </>
      )}
    </SettingsCard>
  );
};

/** Two-step requirement per role and how long a staff sign-in lasts. */
export const SecurityPolicyCard = () => {
  const f = useOrgDraft(['require2faAdmin', 'require2faFinance', 'staffSessionHours']);
  const d = f.draft;
  return (
    <SettingsCard title="Security policy" description="Rules for staff accounts. Members are not affected.">
      {!d ? (f.error ? <p role="alert" className="text-sm text-red-600">{f.error}</p> : <Loading />) : (
        <>
          <ToggleRow id="org-2fa-admin" label="Require two-step sign-in for administrators" hint="Administrators without it can only open My account until they turn it on. Turn on your own first."
            checked={d.require2faAdmin} onChange={(v) => f.set('require2faAdmin', v)} />
          <ToggleRow id="org-2fa-finance" label="Require two-step sign-in for finance" hint="Recommended: finance accounts confirm money. They can only open My account until it is on."
            checked={d.require2faFinance} onChange={(v) => f.set('require2faFinance', v)} />
          <NumberField id="org-session" label="Staff sign-in lasts" suffix="hours" min={1} max={24} value={d.staffSessionHours}
            onChange={(n) => f.set('staffSessionHours', n)} hint="After this, admins and finance must sign in again. Applies from their next sign-in. Members stay at 12 hours." />
          <SaveRow dirty={f.dirty} saving={f.saving} error={f.error} onSave={() => f.save('Security policy saved')} onReset={f.reset} />
        </>
      )}
    </SettingsCard>
  );
};
