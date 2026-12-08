import { toast as sonner } from 'sonner';

type LegacyToast = {
  title?: string;
  description?: string;
  variant?: 'default' | 'destructive';
  duration?: number;
};

// Titles that report a fact rather than "it worked" (no green tick for these).
const NEUTRAL = /^(no |nothing )|rejected/i;

// Adapter for the older toast({ title, description, variant }) calls used across the admin screens.
// Confirmations disappear after 4s; errors stay for 7s so they can actually be read.
export const toast = ({ title, description, variant, duration }: LegacyToast) => {
  const text = title || (variant === 'destructive' ? 'Something went wrong' : 'Done');
  if (variant === 'destructive') return sonner.error(text, { description, duration: duration ?? 7000 });
  if (NEUTRAL.test(text)) return sonner(text, { description, duration: duration ?? 4000 });
  return sonner.success(text, { description, duration: duration ?? 4000 });
};

export const useToast = () => ({
  toast,
  dismiss: (id?: string | number) => sonner.dismiss(id),
});
