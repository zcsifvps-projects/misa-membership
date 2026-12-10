import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/use-toast';
import { memberService } from '@/services/memberService';
import { PaymentsModeInfo } from '@/types';
import { CheckCircle2, XCircle, Wallet } from 'lucide-react';
import { cn } from '@/lib/utils';

type Mode = PaymentsModeInfo['mode'];

const OPTIONS: Array<{ value: Mode; title: string; text: string }> = [
  { value: 'manual', title: 'Manual only', text: 'Members pay MISA directly (bank or mobile-money transfer) and upload proof of payment. Finance confirms each payment.' },
  { value: 'online', title: 'Online (PrimePay) only', text: 'Members pay by mobile money through PrimePay and are confirmed automatically. Finance can still record cash received at the office.' },
  { value: 'both', title: 'Both', text: 'Members choose: pay online, or pay MISA directly and upload proof.' },
];

/** Admin only: how members pay, and the payment details shown to them. Switching never changes existing payments. */
export const PaymentMethodCard = () => {
  const [info, setInfo] = useState<PaymentsModeInfo | null>(null);
  const [loadError, setLoadError] = useState('');
  const [instructions, setInstructions] = useState('');
  const [savingInstructions, setSavingInstructions] = useState(false);
  const [pending, setPending] = useState<Mode | null>(null);
  const [reason, setReason] = useState('');
  const [switching, setSwitching] = useState(false);
  const [dialogError, setDialogError] = useState('');

  const load = () => memberService.getPaymentsMode()
    .then((i) => { setInfo(i); setInstructions(i.instructions); setLoadError(''); })
    .catch((e) => setLoadError(e instanceof Error ? e.message : 'Could not load the payment settings.'));
  useEffect(() => { load(); }, []);

  const configured = !!info?.primePayConfigured;

  const confirmSwitch = async () => {
    if (!pending) return;
    setSwitching(true); setDialogError('');
    try {
      const updated = await memberService.updatePaymentsMode({ mode: pending, reason: reason.trim() });
      setInfo(updated); setInstructions(updated.instructions);
      toast({ title: 'Payment method changed', description: 'Existing payments were not changed.' });
      setPending(null); setReason('');
    } catch (e) {
      setDialogError(e instanceof Error ? e.message : 'The change could not be saved.');
    } finally {
      setSwitching(false);
    }
  };

  const saveInstructions = async () => {
    setSavingInstructions(true);
    try {
      const updated = await memberService.updatePaymentsMode({ instructions });
      setInfo(updated);
      toast({ title: 'Payment details saved' });
    } catch (e) {
      toast({ title: 'Not saved', description: e instanceof Error ? e.message : 'Try again.', variant: 'destructive' });
    } finally {
      setSavingInstructions(false);
    }
  };

  return (
    <Card className="border-misa-line bg-white">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Wallet aria-hidden="true" className="h-5 w-5 text-misa-blue" />
          <CardTitle className="text-base sm:text-lg text-misa-ink">How members pay</CardTitle>
        </div>
        <CardDescription>Choose how membership fees are collected. Changing this never alters payments already made or reported.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {loadError && <p role="alert" className="rounded-md border border-misa-danger/25 bg-misa-danger-tint px-3 py-2 text-sm text-misa-danger">{loadError} <Button size="sm" variant="outline" className="ml-2 bg-white" onClick={load}>Try again</Button></p>}
        {!info && !loadError && <p role="status" className="text-sm text-misa-muted">Loading…</p>}
        {info && (
          <>
            <div className={cn('flex items-start gap-2 rounded-md border px-3 py-2 text-sm', configured ? 'border-misa-success/25 bg-misa-success-tint text-misa-success' : 'border-misa-danger/25 bg-misa-danger-tint text-misa-danger')}>
              {configured ? <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" /> : <XCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />}
              <span>{configured ? 'PrimePay is set up on the server.' : 'PrimePay is not set up on the server (its API key or callback credentials are missing), so online payments cannot be switched on.'}</span>
            </div>

            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-medium text-misa-ink">Payment method</legend>
              {OPTIONS.map((o) => {
                const selected = info.mode === o.value;
                const disabled = o.value !== 'manual' && !configured && !selected;
                return (
                  <label key={o.value} className={cn('flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors', selected ? 'border-misa-navy bg-misa-info-tint/40' : 'border-misa-line hover:bg-slate-50', disabled && 'cursor-not-allowed opacity-60 hover:bg-transparent')}>
                    <input type="radio" name="payments-mode" className="mt-1 h-4 w-4 accent-[#173F68]" checked={selected} disabled={disabled}
                      onChange={() => { if (!selected) { setReason(''); setDialogError(''); setPending(o.value); } }} />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-misa-ink">{o.title}{selected && <span className="ml-2 rounded-full bg-misa-success-tint px-2 py-0.5 text-xs font-medium text-misa-success">Current</span>}</span>
                      <span className="block text-sm text-misa-muted">{o.text}</span>
                    </span>
                  </label>
                );
              })}
            </fieldset>

            <div className="space-y-2">
              <Label htmlFor="pay-instructions">Payment details shown to members</Label>
              <Textarea id="pay-instructions" rows={7} maxLength={4000} value={instructions} onChange={(e) => setInstructions(e.target.value)}
                placeholder={'Bank: …\nAccount name: …\nAccount number: …\nMobile money: MTN … / Airtel …\nReference: write your member number'} aria-describedby="pay-instructions-hint" />
              <p id="pay-instructions-hint" className="text-xs text-misa-muted">Plain text. Include the bank name, account name and number, mobile-money numbers, and how to write the reference (members are told to use their member number).</p>
              <Button onClick={saveInstructions} disabled={savingInstructions || instructions === info.instructions}>{savingInstructions ? 'Saving…' : 'Save payment details'}</Button>
            </div>
          </>
        )}
      </CardContent>

      <Dialog open={!!pending} onOpenChange={(o) => { if (!o && !switching) setPending(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change how members pay?</DialogTitle>
            <DialogDescription>
              From now on: <strong>{OPTIONS.find((o) => o.value === pending)?.title}</strong>. Payments already made or reported stay exactly as they are, and anything reported stays in finance’s queue.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="pay-mode-reason">Reason (required, recorded in the audit log)</Label>
            <Textarea id="pay-mode-reason" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. PrimePay is not responding; members will pay MISA directly" />
            {dialogError && <p role="alert" className="text-sm text-misa-danger">{dialogError}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPending(null)} disabled={switching}>Cancel</Button>
            <Button onClick={confirmSwitch} disabled={switching || reason.trim().length < 5}>{switching ? 'Saving…' : 'Change payment method'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
};
