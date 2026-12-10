import { useState } from 'react';
import { cn } from '@/lib/utils';

/** Payment channels shown to members. Logo files live in public/payment-logos/ (see the README there). */
export const PAYMENT_CHANNELS = [
  { key: 'bank', name: 'Bank transfer' },
  { key: 'airtel', name: 'Airtel Money' },
  { key: 'mtn', name: 'MTN MoMo' },
  { key: 'zamtel', name: 'Zamtel Kwacha' },
] as const;

const Logo = ({ k, name }: { k: string; name: string }) => {
  const [missing, setMissing] = useState(false);
  return (
    <div className="flex w-full flex-col items-center gap-1.5 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-lg border border-misa-line bg-white p-1.5">
        {missing ? (
          // Space kept for the logo until the file is added (public/payment-logos/<key>.png).
          <span aria-hidden="true" className="flex h-full w-full items-center justify-center rounded-md bg-misa-page text-sm font-semibold text-misa-muted">
            {name.charAt(0)}
          </span>
        ) : (
          <img src={`/payment-logos/${k}.png`} alt="" className="h-full w-full object-contain" loading="lazy" onError={() => setMissing(true)} />
        )}
      </div>
      <span className="text-xs leading-tight text-misa-ink">{name}</span>
    </div>
  );
};

/** Four fixed-size logo slots: bank, Airtel Money, MTN MoMo, Zamtel Kwacha. */
export const PaymentLogos = ({ className }: { className?: string }) => (
  <div className={cn('space-y-2', className)}>
    <p className="text-xs font-medium text-misa-muted">You can pay by</p>
    {/* Four equal columns (each 6 rem on wider screens), so the tiles line up evenly whatever the label length. */}
    <ul className="grid grid-cols-4 gap-2 sm:w-max sm:grid-cols-[repeat(4,6rem)] sm:gap-3" aria-label="Accepted payment channels">
      {PAYMENT_CHANNELS.map((c) => <li key={c.key} className="flex min-w-0 justify-center"><Logo k={c.key} name={c.name} /></li>)}
    </ul>
  </div>
);
