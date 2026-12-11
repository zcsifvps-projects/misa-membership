import { Building2, Smartphone, Wallet, type LucideIcon } from 'lucide-react';
import type { PaymentAccountType } from '@/types';

/**
 * The kinds of payment method MISA can set up. This is the method's identity only: the bank, account name,
 * recipient and numbers are entered by administrators in Settings → Payments and come from the server.
 * A new kind needs an entry here and in backend/src/paymentAccounts.ts (ACCOUNT_TYPES).
 */
export const ACCOUNT_TYPE_INFO: Record<PaymentAccountType, {
  label: string;
  icon: LucideIcon;
  mobile: boolean;
  nameLabel: string;
  numberLabel: string;
}> = {
  bank: { label: 'Bank transfer', icon: Building2, mobile: false, nameLabel: 'Account name', numberLabel: 'Account number' },
  airtel_money: { label: 'Airtel Money', icon: Smartphone, mobile: true, nameLabel: 'Recipient', numberLabel: 'Number' },
  mtn_momo: { label: 'MTN MoMo', icon: Smartphone, mobile: true, nameLabel: 'Recipient', numberLabel: 'Number' },
  zamtel_kwacha: { label: 'Zamtel Kwacha', icon: Smartphone, mobile: true, nameLabel: 'Recipient', numberLabel: 'Number' },
  other: { label: 'Other', icon: Wallet, mobile: false, nameLabel: 'Pay to', numberLabel: 'Number' },
};

export const ACCOUNT_TYPE_ORDER: PaymentAccountType[] = ['bank', 'airtel_money', 'mtn_momo', 'zamtel_kwacha', 'other'];
