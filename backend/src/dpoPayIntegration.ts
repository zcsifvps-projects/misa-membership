/**
 * DPO Pay Payment Integration Module
 * Handles secure payment processing with DPO Pay hosted checkout
 */

export interface DPOPayConfig {
  companyToken: string;
  serviceType: string; // e.g., "MISA Membership"
  currency: string; // ZMW
  return_url: string;
  return_url_failed?: string;
  notify_url?: string;
}

export interface DPOPayRequest {
  companyToken: string;
  serviceType: string;
  serviceDescription: string;
  serviceDate: string; // YYYY-MM-DD
  serviceDefaultDescription: string;
  userFirstName: string;
  userLastName: string;
  userEmail: string;
  userPhone: string;
  userAddress?: string;
  userCity?: string;
  userPostalCode?: string;
  userCountry: string;
  transactionAmount: number; // ZMW amount
  transactionCurrency: string; // ZMW
  transactionReference: string;
  transactionComments?: string;
  redirectURL: string;
  returnUrl?: string;
  returnUrlFailed?: string;
  notifyUrl?: string;
}

export interface DPOPayResponse {
  success: boolean;
  transactionToken?: string;
  transactionRef?: string;
  redirectUrl?: string;
  error?: string;
}

export interface DPOPayVerifyRequest {
  transactionToken: string;
  transactionRef: string;
}

export interface DPOPayVerifyResponse {
  success: boolean;
  status: 'COMPLETE' | 'PENDING' | 'FAILED' | 'CANCELLED';
  statusReason?: string;
  transactionAmount: number;
  transactionCurrency: string;
  paymentMethod?: string;
}

/**
 * Initialize DPO Pay payment request
 */
export const initiateDPOPayPayment = async (
  request: DPOPayRequest
): Promise<DPOPayResponse> => {
  try {
    const DPO_API_URL = process.env.DPO_PAY_API_URL || 'https://secure1.dpo.co.za/API/v6/';

    const payload = {
      CompanyToken: request.companyToken,
      Request: 'CreateToken',
      Transaction: {
        PaymentAmount: (request.transactionAmount * 100).toString(), // Convert to cents
        PaymentCurrency: request.transactionCurrency,
        PaymentReference: request.transactionReference,
        CompanyRef: request.transactionReference,
        RedirectURL: request.redirectURL,
        BackURL: request.returnUrl,
        BackURLFailed: request.returnUrlFailed,
        NotifyURL: request.notifyUrl,
        PaymentDate: request.serviceDate,
      },
      Services: {
        Service: {
          ServiceType: request.serviceType,
          ServiceDescription: request.serviceDescription,
          ServiceDate: request.serviceDate,
        },
      },
      Customer: {
        Title: '',
        FirstName: request.userFirstName,
        LastName: request.userLastName,
        CompanyName: '',
        Cell: request.userPhone,
        Email: request.userEmail,
        CountryCode: 'ZA', // Default to South Africa regional code
        AddressLine1: request.userAddress || '',
        AddressLine2: '',
        CityTown: request.userCity || '',
        PostalCode: request.userPostalCode || '',
        Comments: request.transactionComments || '',
      },
    };

    const response = await fetch(`${DPO_API_URL}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`DPO Pay API error: ${response.statusText}`);
    }

    const result = await response.json();

    if (result.Result === '000') {
      return {
        success: true,
        transactionToken: result.TransToken,
        transactionRef: result.TransRef,
        redirectUrl: `https://secure1.dpo.co.za/payv2.aspx?token=${result.TransToken}`,
      };
    } else {
      return {
        success: false,
        error: result.ResultExplanation || 'Failed to create payment token',
      };
    }
  } catch (error) {
    console.error('DPO Pay initiation error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Payment initiation failed',
    };
  }
};

/**
 * Verify DPO Pay payment status
 */
export const verifyDPOPayPayment = async (
  transactionToken: string,
  transactionRef: string,
  companyToken: string
): Promise<DPOPayVerifyResponse> => {
  try {
    const DPO_API_URL = process.env.DPO_PAY_API_URL || 'https://secure1.dpo.co.za/API/v6/';

    const payload = {
      CompanyToken: companyToken,
      Request: 'VerifyToken',
      TransactionToken: transactionToken,
    };

    const response = await fetch(`${DPO_API_URL}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`DPO Pay verification error: ${response.statusText}`);
    }

    const result = await response.json();

    // Map DPO Pay status to our internal status
    let status: 'COMPLETE' | 'PENDING' | 'FAILED' | 'CANCELLED' = 'PENDING';
    if (result.Status === '2') status = 'COMPLETE';
    else if (result.Status === '0') status = 'PENDING';
    else if (result.Status === '1') status = 'FAILED';
    else if (result.Status === '3') status = 'CANCELLED';

    return {
      success: result.Result === '000',
      status,
      statusReason: result.StatusExplanation || undefined,
      transactionAmount: parseInt(result.TransactionAmount || '0') / 100,
      transactionCurrency: result.TransactionCurrency || 'ZMW',
      paymentMethod: result.PaymentMethod || undefined,
    };
  } catch (error) {
    console.error('DPO Pay verification error:', error);
    return {
      success: false,
      status: 'FAILED',
      statusReason: error instanceof Error ? error.message : 'Verification failed',
      transactionAmount: 0,
      transactionCurrency: 'ZMW',
    };
  }
};

/**
 * Format membership payment request for DPO Pay
 */
export const createMembershipPaymentRequest = (
  userId: string,
  email: string,
  firstName: string,
  lastName: string,
  phone: string,
  membershipTier: string,
  membershipAmount: number,
  companyToken: string,
  callbackBaseUrl: string
): DPOPayRequest => {
  const now = new Date();
  const serviceDate = now.toISOString().split('T')[0]; // YYYY-MM-DD

  const tierLabels: Record<string, string> = {
    bronze: 'Bronze Membership',
    silver: 'Silver Membership',
    gold: 'Gold Membership',
    student: 'Student Membership',
    institution: 'Institutional Membership',
  };

  return {
    companyToken,
    serviceType: 'Membership',
    serviceDescription: `MISA ${tierLabels[membershipTier] || membershipTier}`,
    serviceDate,
    serviceDefaultDescription: `Annual ${tierLabels[membershipTier] || membershipTier} - MISA Zambia`,
    userFirstName: firstName,
    userLastName: lastName,
    userEmail: email,
    userPhone: phone,
    userCountry: 'ZA', // Zambia regional code
    transactionAmount: membershipAmount,
    transactionCurrency: 'ZMW',
    transactionReference: `MISA-${userId}-${Date.now()}`,
    transactionComments: `MISA Membership registration for ${firstName} ${lastName}`,
    redirectURL: `${callbackBaseUrl}/api/payments/dpo-callback`,
    returnUrl: `${callbackBaseUrl}/membership/payment-success`,
    returnUrlFailed: `${callbackBaseUrl}/membership/payment-failed`,
    notifyUrl: `${callbackBaseUrl}/api/payments/dpo-webhook`,
  };
};

/**
 * Parse DPO Pay webhook notification
 */
export const parseDPOPayWebhook = (
  data: Record<string, unknown>
): { transactionRef: string; status: string; amount: number; currency: string } | null => {
  try {
    return {
      transactionRef: String(data.TransactionRef || data.CompanyRef),
      status: String(data.Status),
      amount: parseInt(String(data.TransactionAmount) || '0') / 100,
      currency: String(data.TransactionCurrency) || 'ZMW',
    };
  } catch (error) {
    console.error('Failed to parse DPO Pay webhook:', error);
    return null;
  }
};
