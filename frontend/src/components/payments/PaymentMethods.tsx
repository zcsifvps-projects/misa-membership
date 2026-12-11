import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import type { PaymentAccountPublic } from '@/types';
import { ACCOUNT_TYPE_INFO } from './accountTypes';

const copyText = async (text: string): Promise<boolean> => {
  try {
    if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
  } catch { /* fall back below */ }
  try {
    const t = document.createElement('textarea');
    t.value = text; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.appendChild(t); t.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(t);
    return ok;
  } catch { return false; }
};

/** Small "Copy" button. Copies the value without spaces when `compact` (account and phone numbers paste cleanly). */
export const CopyButton = ({ value, label, compact = false, className }: { value: string; label: string; compact?: boolean; className?: string }) => {
  const [done, setDone] = useState(false);
  const onClick = async () => {
    const ok = await copyText(compact ? value.replace(/\s+/g, '') : value);
    if (!ok) { toast.error('Could not copy. Select the text and copy it instead.'); return; }
    setDone(true); toast.success(`${label} copied`);
    window.setTimeout(() => setDone(false), 1800);
  };
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Copy ${label.toLowerCase()}`}
      className={cn(
        'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md border border-misa-line bg-white px-2.5 text-xs font-medium text-misa-navy',
        'transition-colors hover:bg-misa-page focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-misa-blue focus-visible:ring-offset-1 active:scale-[0.97]',
        className,
      )}
    >
      {done ? <Check aria-hidden="true" className="h-3.5 w-3.5 text-misa-success" /> : <Copy aria-hidden="true" className="h-3.5 w-3.5" />}
      {done ? 'Copied' : 'Copy'}
    </button>
  );
};

/** The administrator's logo, or a plain icon for the kind of method when none was uploaded. */
export const MethodLogo = ({ account, size = 'md' }: { account: Pick<PaymentAccountPublic, 'type' | 'logoUrl' | 'label'>; size?: 'sm' | 'md' }) => {
  const [broken, setBroken] = useState(false);
  const Icon = ACCOUNT_TYPE_INFO[account.type]?.icon;
  const box = size === 'sm' ? 'h-9 w-9' : 'h-11 w-11';
  if (account.logoUrl && !broken) {
    return (
      <span className={cn('flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-misa-line bg-white p-1', box)}>
        <img src={account.logoUrl} alt="" className="max-h-full max-w-full object-contain" onError={() => setBroken(true)} />
      </span>
    );
  }
  return (
    <span aria-hidden="true" className={cn('flex shrink-0 items-center justify-center rounded-lg bg-misa-page text-misa-navy', box)}>
      {Icon && <Icon className="h-5 w-5" />}
    </span>
  );
};

const Row = ({ label, value, copy, compact }: { label: string; value: string; copy?: string; compact?: boolean }) => (
  <div className="flex items-center justify-between gap-3">
    <div className="min-w-0">
      <dt className="text-xs text-misa-muted">{label}</dt>
      <dd className={cn('text-sm text-misa-ink', copy ? 'whitespace-nowrap text-base font-semibold tabular-nums tracking-wide' : 'break-words [overflow-wrap:anywhere]')}>{value}</dd>
    </div>
    {copy && <CopyButton value={value} label={copy} compact={compact} />}
  </div>
);

/** One payment method with all its details visible (nothing to click to reveal). */
export const PaymentMethodCard = ({ account }: { account: PaymentAccountPublic }) => {
  const info = ACCOUNT_TYPE_INFO[account.type] ?? ACCOUNT_TYPE_INFO.other;
  const isBank = account.type === 'bank';
  return (
    <article className="flex h-full flex-col rounded-xl border border-misa-line bg-white p-4" aria-label={account.label}>
      <header className="mb-3 flex items-center gap-3">
        <MethodLogo account={account} />
        <div className="min-w-0">
          <h4 className="truncate text-sm font-semibold text-misa-ink">{account.label}</h4>
          {isBank && account.bankName && <p className="truncate text-sm text-misa-muted">{account.bankName}</p>}
        </div>
      </header>
      <dl className="space-y-2.5">
        {account.accountName && <Row label={info.nameLabel} value={account.accountName} />}
        {account.accountNumber && <Row label={info.numberLabel} value={account.accountNumber} copy={isBank ? 'Account number' : 'Number'} compact />}
        {isBank && account.branch && <Row label="Branch" value={account.branch} />}
      </dl>
      {account.note && <p className="mt-3 border-t border-misa-line pt-3 text-xs text-misa-muted">{account.note}</p>}
    </article>
  );
};

/** Every payment method MISA has switched on, side by side. `notes` = the administrator's extra instructions, if any. */
export const PaymentMethods = ({ accounts, notes }: { accounts: PaymentAccountPublic[]; notes?: string }) => {
  const extra = (notes || '').trim();
  if (accounts.length === 0 && !extra) {
    return <p className="rounded-lg border border-misa-pending/30 bg-misa-pending-tint px-3 py-2 text-sm text-misa-pending-text">MISA has not added its payment details yet. Please contact MISA for the account to pay into.</p>;
  }
  return (
    <div className="space-y-3">
      {accounts.length > 0 && (
        <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(min(100%,16rem),1fr))]">
          {accounts.map((a) => <PaymentMethodCard key={a.id} account={a} />)}
        </div>
      )}
      {extra && <p className="whitespace-pre-wrap break-words text-sm text-misa-muted [overflow-wrap:anywhere]">{extra}</p>}
    </div>
  );
};

/** The reference the member must use, with a copy button. */
export const PaymentReference = ({ reference }: { reference: string }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-misa-blue/25 bg-misa-info-tint/50 px-4 py-3">
    <div className="min-w-0">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-misa-blue">Payment reference</p>
      <p className="break-all text-lg font-semibold tabular-nums text-misa-ink">{reference}</p>
      <p className="text-xs text-misa-muted">Use this exact reference with whichever method you choose, so finance can match your payment.</p>
    </div>
    <CopyButton value={reference} label="Reference" />
  </div>
);
