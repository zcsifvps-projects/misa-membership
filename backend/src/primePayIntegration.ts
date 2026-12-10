/**
 * PrimePay (PrimeNet) Payment Gateway Integration
 * Handles mobile money collections and card payments
 */

// ─── Mobile Money ───────────────────────────────────────────────────────────

export interface PrimePayCollectionRequest {
  payer_number: string;       // Mobile wallet number e.g. "260973983884"
  external_reference: string; // Unique transaction ID from our system
  payment_narration: string;  // Description shown on customer's phone
  currency: string;           // "ZMW"
  amount: string;             // Amount as string e.g. "500.00"
  account_number?: string;    // Optional reference (e.g. member ID)
}

export interface PrimePayCollectionStatusResponse {
  amount: string;
  currency: string;
  final_status: number; // 283=in progress, 300=success, 301=failed, 303=ambiguous, 289=unknown
  order_id: string;
  transaction_id: string;
  payer_number: string;
  account_number: string;
  username: string;
  password: string;
  response_code: number | string;
  response_message: string;
  narration: string;
}

// ─── Card Payments ──────────────────────────────────────────────────────────

export interface PrimePayCardRequest {
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string;
  address: string;
  external_ref: string;       // Unique external transaction ID
  narration?: string;
  currency: string;           // "ZMW" or "USD"
  amount: string;
  card_number: string;
  expiration_month: string;   // "MM"
  expiration_year: string;    // "YY"
  cvn: string;
  redirect_url: string;       // Where to redirect customer after payment
}

export interface PrimePayCardResponse {
  redirect_url?: string;      // URL to redirect customer for 3DS auth
  error?: string;
}

// ─── Shared ─────────────────────────────────────────────────────────────────

export interface PrimePayCallbackPayload {
  amount: string;
  currency: string;
  final_status: number;
  order_id: string;
  transaction_id: string;
  payer_number?: string;
  response_code: string | number;
  response_message: string;
  username: string;
  password: string;
  account_number?: string;
  narration?: string;
}

const PRIMEPAY_COLLECTION_BASE = process.env.PRIMEPAY_COLLECTION_BASE_URL || 'https://api.primenetpay.com:9001';
// No built-in card URL: the only one PrimePay published is their plain-http TEST server, which must never be used
// by accident. Card payments are off unless ENABLE_CARD_PAYMENTS=true, and then PRIMEPAY_CARD_BASE_URL is required.
const PRIMEPAY_CARD_BASE = (process.env.PRIMEPAY_CARD_BASE_URL || '').replace(/\/+$/, '');

function buildAuthHeader(apiKey: string): Record<string, string> {
  return {
    'X-Authorization': apiKey,
  };
}

/**
 * Initiate a mobile money collection request.
 * Returns true on 202 (accepted), throws on error.
 */
export const initiateCollection = async (
  payload: PrimePayCollectionRequest,
  apiKey: string
): Promise<{ accepted: boolean; message: string }> => {
  const url = `${PRIMEPAY_COLLECTION_BASE}/api/v2/transaction/collect`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...buildAuthHeader(apiKey),
    },
    body: JSON.stringify(payload),
  });

  const text = await response.text();
  let body: Record<string, unknown> = {};
  try { body = JSON.parse(text); } catch { /* non-JSON response */ }

  if (response.status === 202) {
    return { accepted: true, message: String(body.message || 'request received for processing successfully') };
  }

  if (response.status === 400) {
    throw new Error(String(body.message || 'Bad request — check payer number or duplicate reference'));
  }
  if (response.status === 401) {
    throw new Error('PrimePay authentication failed — check credentials');
  }
  throw new Error(`PrimePay collection error (${response.status}): ${text.substring(0, 200)}`);
};

/**
 * Fetch the current status of a mobile money transaction by its external reference.
 * Returns null if the transaction is not found (404).
 */
export const fetchCollectionStatus = async (
  externalReference: string,
  apiKey: string
): Promise<PrimePayCollectionStatusResponse | null> => {
  const url = `${PRIMEPAY_COLLECTION_BASE}/api/v2/transaction/fetch-status/${encodeURIComponent(externalReference)}`;

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      ...buildAuthHeader(apiKey),
    },
  });

  if (response.status === 404) return null;

  const text = await response.text();
  if (!response.ok) {
    throw new Error(`PrimePay status check error (${response.status}): ${text.substring(0, 200)}`);
  }

  return JSON.parse(text) as PrimePayCollectionStatusResponse;
};

/**
 * Map PrimePay final_status code to our internal payment status.
 * 300 = success, 301 = failed, 283 = pending/in-progress, others = pending
 */
export const mapCollectionStatus = (finalStatus: number): 'completed' | 'failed' | 'pending' => {
  if (finalStatus === 300) return 'completed';
  if (finalStatus === 301 || finalStatus === 289) return 'failed';
  return 'pending';
};

/**
 * Initiate a card payment. Returns a redirect_url the customer must visit
 * to complete 3DS authentication. After payment, PrimePay redirects to
 * the redirect_url you supplied with ?external_ref=...&status=SUCCESSFUL/FAILED&reason=...
 */
export const initiateCardPayment = async (
  payload: PrimePayCardRequest,
  apiKey: string
): Promise<PrimePayCardResponse> => {
  if (!PRIMEPAY_CARD_BASE) throw new Error('Card payments are not configured (PRIMEPAY_CARD_BASE_URL is not set).');
  const url = `${PRIMEPAY_CARD_BASE}/payments/charge-request`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...buildAuthHeader(apiKey),
    },
    body: JSON.stringify(payload),
  });

  const text = await response.text();
  let body: Record<string, unknown> = {};
  try { body = JSON.parse(text); } catch { /* non-JSON */ }

  if (response.status === 201 || response.status === 200) {
    return { redirect_url: String(body.redirect_url || '') };
  }

  if (response.status === 401) {
    throw new Error('PrimePay card authentication failed — check credentials');
  }
  if (response.status === 400) {
    throw new Error(String(body.message || 'Invalid card payment request'));
  }
  throw new Error(`PrimePay card error (${response.status}): ${text.substring(0, 200)}`);
};
