/**
 * Modular Payment Service Adapter (Test / Simulated Mode).
 * Structured so a production Razorpay / Stripe / PhonePe UPI gateway
 * can be swapped in without changing checkout UI components.
 */

export interface SimulatedUpiIntent {
  upiUri: string;
  referenceId: string;
  amount: number;
  vpa: string;
  merchantName: string;
  isTestMode: true;
}

export function createSimulatedUpiIntent(params: {
  vpa: string;
  merchantName: string;
  amount: number;
  orderNumber: string;
}): SimulatedUpiIntent {
  const referenceId = `TEST-UPI-${Date.now().toString(36).toUpperCase()}`;
  const upiUri = `upi://pay?pa=${encodeURIComponent(params.vpa)}&pn=${encodeURIComponent(
    params.merchantName
  )}&am=${params.amount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(
    `MenuPulse Test Order ${params.orderNumber}`
  )}&tr=${referenceId}`;

  return {
    upiUri,
    referenceId,
    amount: params.amount,
    vpa: params.vpa,
    merchantName: params.merchantName,
    isTestMode: true,
  };
}

export async function simulatePaymentVerification(
  referenceId: string
): Promise<{ verified: boolean; referenceId: string; mode: 'simulated' }> {
  await new Promise((resolve) => setTimeout(resolve, 900));
  return {
    verified: true,
    referenceId,
    mode: 'simulated',
  };
}
