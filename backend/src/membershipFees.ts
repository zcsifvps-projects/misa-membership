/**
 * Membership Fees Configuration - Server Side
 * Enforces the fee structure that matches the frontend configuration
 */

export interface TierFeeConfig {
  tier: string;
  name: string;
  annualFee: number;
  description: string;
  currency: 'ZMW';
  billingPeriod: 'yearly' | 'monthly';
}

export const MEMBERSHIP_FEES: Record<string, TierFeeConfig> = {
  bronze: {
    tier: 'bronze',
    name: 'Bronze Membership',
    annualFee: 200, // ZMW
    description: 'Entry-level individual membership',
    currency: 'ZMW',
    billingPeriod: 'yearly',
  },
  silver: {
    tier: 'silver',
    name: 'Silver Membership',
    annualFee: 300, // ZMW
    description: 'Mid-level individual membership',
    currency: 'ZMW',
    billingPeriod: 'yearly',
  },
  gold: {
    tier: 'gold',
    name: 'Gold Membership',
    annualFee: 500, // ZMW
    description: 'Premium individual membership',
    currency: 'ZMW',
    billingPeriod: 'yearly',
  },
  student: {
    tier: 'student',
    name: 'Student Membership',
    annualFee: 100, // ZMW
    description: 'Student membership (requires school endorsement)',
    currency: 'ZMW',
    billingPeriod: 'yearly',
  },
  institution: {
    tier: 'institutional',
    name: 'Institutional Membership',
    annualFee: 2000, // ZMW
    description: 'Institutional membership for media organizations',
    currency: 'ZMW',
    billingPeriod: 'yearly',
  },
};

/**
 * Get fee for a specific tier
 */
export const getFeeForTier = (tier: string): TierFeeConfig | null => {
  return MEMBERSHIP_FEES[tier.toLowerCase()] || null;
};

/**
 * Validate that a tier has the correct fee
 */
export const validateTierFee = (tier: string, amount: number): boolean => {
  const config = getFeeForTier(tier);
  if (!config) return false;
  return amount === config.annualFee;
};

/**
 * Get formatted fee string
 */
export const formatFee = (fee: number, currency: string = 'ZMW'): string => {
  return `${currency} ${fee.toLocaleString()}`;
};
