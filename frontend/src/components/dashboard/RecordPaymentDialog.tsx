import { useEffect, useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/components/ui/use-toast';
import { memberService } from '@/services/memberService';
import { MembershipStatus, PaymentMemberMatch } from '@/types';
import { Search } from 'lucide-react';
import { MemberStatus } from '@/components/members/MemberParts';
import { cn } from '@/lib/utils';

export const zmw = (n: number) => `ZMW ${Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const today = () => new Date().toISOString().slice(0, 10);

const METHODS: Array<{ value: string; label: string }> = [
  { value: 'bank_transfer', label: 'Bank transfer' },
  { value: 'mobile_money', label: 'Mobile money' },
  { value: 'cash', label: 'Cash at the office' },
  { value: 'cheque', label: 'Cheque' },
  { value: 'other', label: 'Other' },
];

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRecorded: () => void;
}

/** Finance records money received directly. The fee due comes from the server; nothing here can change it. */
export const RecordPaymentDialog = ({ open, onOpenChange, onRecorded }: Props) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PaymentMemberMatch[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);
  const [member, setMember] = useState<PaymentMemberMatch | null>(null);
  const [kind, setKind] = useState<'registration' | 'renewal'>('registration');
  const [amount, setAmount] = useState('');
  const [receivedAt, setReceivedAt] = useState(today());
  const [method, setMethod] = useState('bank_transfer');
  const [methodDetail, setMethodDetail] = useState('');
  const [reference, setReference] = useState('');
  const [payerName, setPayerName] = useState('');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const reset = () => {
    setQuery(''); setResults([]); setMember(null); setKind('registration'); setAmount(''); setReceivedAt(today());
    setMethod('bank_transfer'); setMethodDetail(''); setReference(''); setPayerName(''); setNote(''); setError(''); setSearchFailed(false);
  };
  useEffect(() => { if (!open) reset(); }, [open]);

  // Debounced member search (name, email or member number).
  useEffect(() => {
    if (member || query.trim().length < 2) { setResults([]); return; }
    const timer = setTimeout(() => {
      setSearching(true); setSearchFailed(false);
      memberService.searchPaymentMembers(query.trim())
        .then(setResults).catch(() => setSearchFailed(true)).finally(() => setSearching(false));
    }, 300);
    return () => clearTimeout(timer);
  }, [query, member]);

  const choose = (m: PaymentMemberMatch) => {
    setMember(m); setResults([]); setKind(m.suggestedKind);
    setAmount(m.amountDue != null ? String(m.amountDue) : '');
    setReference('');
  };

  const numericAmount = Number(amount);
  const due = member?.amountDue ?? null;
  const verdict = useMemo(() => {
    if (!member || due == null || !Number.isFinite(numericAmount) || numericAmount <= 0) return null;
    const diff = Math.round(numericAmount * 100) - Math.round(due * 100);
    return diff < 0 ? { kind: 'short' as const, by: -diff / 100 } : diff > 0 ? { kind: 'over' as const, by: diff / 100 } : { kind: 'exact' as const, by: 0 };
  }, [member, due, numericAmount]);

  const canSubmit = !!member && due != null && Number.isFinite(numericAmount) && numericAmount > 0 && verdict?.kind !== 'short'
    && !!receivedAt && reference.trim().length >= 3 && !submitting;

  const submit = async () => {
    if (!member || !canSubmit) return;
    setSubmitting(true); setError('');
    try {
      const result = await memberService.recordPayment({
        userId: member.id, kind, amount: numericAmount, receivedAt, method,
        methodDetail: methodDetail.trim() || undefined, reference: reference.trim(),
        payerName: payerName.trim() || undefined, note: note.trim() || undefined,
      });
      toast({
        title: `Payment recorded (${result.payment.receiptNumber})`,
        description: result.membershipHeld
          ? 'The membership will start when an administrator approves the application.'
          : kind === 'renewal' ? 'The membership has been renewed.' : 'The membership is now active.',
      });
      onRecorded();
      onOpenChange(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The payment could not be recorded.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Record payment</DialogTitle>
          <DialogDescription>Use this for money MISA has received directly: a bank or mobile-money transfer, or cash at the office. Recording confirms it and starts or renews the membership.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="rp-search">Member</Label>
            {member ? (
              <div className="flex items-start justify-between gap-3 rounded-lg border border-misa-line bg-white p-3">
                <div className="min-w-0">
                  <p className="break-words font-semibold text-misa-ink">{member.firstName} {member.lastName}</p>
                  <p className="break-words text-sm text-misa-muted [overflow-wrap:anywhere]">{member.email}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-misa-muted">
                    <MemberStatus member={{ membershipStatus: (member.membershipStatus || 'inactive') as MembershipStatus, registrationStatus: member.applicationApproved ? 'approved' : undefined }} />
                    <span aria-hidden="true">·</span>
                    <span>{[member.membershipCategory, member.membershipTier].filter(Boolean).map((v) => String(v).replace(/^./, (c) => c.toUpperCase())).join(' · ')}{member.isAssociate ? ' · Associate' : ''}</span>
                    {member.memberNumber && <><span aria-hidden="true">·</span><span className="font-mono">{member.memberNumber}</span></>}
                  </div>
                  <p className="mt-2 text-sm text-misa-ink">
                    Fee due: <strong>{due != null ? zmw(due) : 'not configured'}</strong>
                  </p>
                </div>
                <Button type="button" variant="ghost" size="sm" className="shrink-0 text-misa-blue" onClick={() => { setMember(null); setAmount(''); }}>Change</Button>
              </div>
            ) : (
              <div className="relative">
                <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-misa-muted" />
                <Input id="rp-search" autoComplete="off" className="pl-9" placeholder="Name, e-mail, member number or MISA- reference" value={query} onChange={(e) => setQuery(e.target.value)} />
                {query.trim().length >= 2 && (
                  <div className="mt-2 rounded-lg border border-misa-line bg-white" role="listbox" aria-label="Matching members">
                    {searching && <p className="p-3 text-sm text-misa-muted">Searching…</p>}
                    {searchFailed && <p role="alert" className="p-3 text-sm text-misa-danger">The search failed. Try again.</p>}
                    {!searching && !searchFailed && results.length === 0 && <p className="p-3 text-sm text-misa-muted">No members found.</p>}
                    {results.map((m) => (
                      <button key={m.id} type="button" role="option" aria-selected={false} onClick={() => choose(m)}
                        className="block w-full border-b border-misa-line p-3 text-left last:border-0 hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none">
                        <span className="block break-words font-medium text-misa-ink">{m.firstName} {m.lastName}</span>
                        <span className="block break-words text-xs text-misa-muted [overflow-wrap:anywhere]">{m.email}{m.memberNumber ? ` · ${m.memberNumber}` : ''}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {member && (
            <>
              <div className="space-y-2">
                <Label>This payment is for</Label>
                <div className="flex gap-2" role="radiogroup" aria-label="Payment type">
                  {(['registration', 'renewal'] as const).map((k) => (
                    <Button key={k} type="button" role="radio" aria-checked={kind === k} variant={kind === k ? 'default' : 'outline'} className="flex-1" onClick={() => setKind(k)}>
                      {k === 'registration' ? 'Registration' : 'Renewal'}
                    </Button>
                  ))}
                </div>
                {kind === 'registration' && !member.applicationApproved && (
                  <p className="rounded-md border border-misa-pending/30 bg-misa-pending-tint px-3 py-2 text-sm text-misa-pending-text">
                    This member's application has not been approved yet. The payment will be recorded and held; the membership starts when an administrator approves.
                  </p>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="rp-amount">Amount received (ZMW)</Label>
                  <Input id="rp-amount" inputMode="decimal" type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} aria-describedby="rp-amount-hint" />
                  <p id="rp-amount-hint" className={cn('text-xs', verdict?.kind === 'short' ? 'text-misa-danger' : verdict?.kind === 'over' ? 'text-misa-pending-text' : 'text-misa-muted')}>
                    {due == null ? 'No fee is configured for this member’s tier.'
                      : verdict?.kind === 'short' ? `Below the fee due (${zmw(due)}) by ${zmw(verdict.by)}. It cannot be recorded.`
                      : verdict?.kind === 'over' ? `${zmw(verdict.by)} more than the fee. It will be accepted and flagged as an overpayment.`
                      : `Fee due: ${zmw(due)}`}
                  </p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="rp-date">Date received</Label>
                  <Input id="rp-date" type="date" max={today()} value={receivedAt} onChange={(e) => setReceivedAt(e.target.value)} />
                  <p className="text-xs text-misa-muted">Use an earlier date when entering a payment from the past.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="rp-method">How was it paid?</Label>
                  <Select value={method} onValueChange={setMethod}>
                    <SelectTrigger id="rp-method"><SelectValue /></SelectTrigger>
                    <SelectContent>{METHODS.map((m) => <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="rp-detail">Bank or network (optional)</Label>
                  <Input id="rp-detail" maxLength={80} placeholder="e.g. Zanaco, MTN, Airtel" value={methodDetail} onChange={(e) => setMethodDetail(e.target.value)} />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="rp-ref">Payment reference</Label>
                <Input id="rp-ref" maxLength={120} value={reference} onChange={(e) => setReference(e.target.value)} aria-describedby="rp-ref-hint" />
                <p id="rp-ref-hint" className="text-xs text-misa-muted">The bank or mobile-money transaction number (not the member number). The same reference cannot be recorded twice.</p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="rp-payer">Paid by, if not the member (optional)</Label>
                  <Input id="rp-payer" maxLength={120} value={payerName} onChange={(e) => setPayerName(e.target.value)} />
                </div>
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="rp-note">Note (optional)</Label>
                  <Textarea id="rp-note" maxLength={1000} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
                </div>
              </div>
            </>
          )}

          {error && <p role="alert" className="rounded-md border border-misa-danger/25 bg-misa-danger-tint px-3 py-2 text-sm text-misa-danger">{error}</p>}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>Cancel</Button>
          <Button onClick={submit} disabled={!canSubmit}>{submitting ? 'Recording…' : 'Record payment'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
