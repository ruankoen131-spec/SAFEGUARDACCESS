'use server';

import { z } from 'zod';
import { payfastConfig } from '@/config/payfast';
import * as crypto from 'crypto';

const paymentIdentifierInputSchema = z.object({
  amount: z.string(),
  itemName: z.string(),
  itemDescription: z.string().optional(),
  user: z.object({
    uid: z.string(),
    firstName: z.string().optional(),
    lastName: z.string().optional(),
    email: z.string().email(),
    cellNumber: z.string().optional(),
  }),
});

type PaymentIdentifierInput = z.infer<typeof paymentIdentifierInputSchema>;

type PaymentIdentifierOutput = {
  uuid?: string;
  error?: string;
};

function dataToString(data: Record<string, string>): string {
  const keys = Object.keys(data).sort();
  return keys
    .filter(key => data[key] !== '')
    .map(key => `${key}=${encodeURIComponent(data[key].trim()).replace(/%20/g, '+')}`)
    .join('&');
}

export async function generatePaymentIdentifier(
  input: PaymentIdentifierInput
): Promise<PaymentIdentifierOutput> {
  try {
    const validatedInput = paymentIdentifierInputSchema.parse(input);
    const { amount, itemName, itemDescription, user } = validatedInput;

    const paymentId = `INV-${user.uid.substring(0, 8)}-${crypto.randomUUID()}`;
    const formattedAmount = parseFloat(amount).toFixed(2);

    const postData: Record<string, string> = {
      merchant_id: payfastConfig.merchantId,
      merchant_key: payfastConfig.merchantKey,
      return_url: `${payfastConfig.appBaseUrl}/api/payfast/redirect?status=success`,
      cancel_url: `${payfastConfig.appBaseUrl}/api/payfast/redirect?status=cancelled`,
      notify_url: `${payfastConfig.appBaseUrl}/api/payfast/notify`,
      name_first: (user.firstName || '').trim(),
      name_last: (user.lastName || '').trim(),
      email_address: user.email.trim(),
      cell_number: (user.cellNumber || '').trim(),
      m_payment_id: paymentId,
      amount: formattedAmount,
      item_name: itemName.trim().substring(0, 100),
      item_description: (itemDescription || '').trim().substring(0, 255),
      custom_str1: user.uid,
    };

    const passphrase = process.env.PAYFAST_PASSPHRASE;
    if (!passphrase) {
      throw new Error('PayFast passphrase not configured. Please set PAYFAST_PASSPHRASE.');
    }

    const paramString = dataToString(postData);
    const signature = crypto
      .createHash('md5')
      .update(`${paramString}&passphrase=${encodeURIComponent(passphrase)}`)
      .digest('hex');
    postData['signature'] = signature;

    // Redact log
    const safeLog = { ...postData, merchant_key: '***', signature: '***' };
    console.log('PayFast request payload:', safeLog);

    const response = await fetch(payfastConfig.onsiteProcessUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(postData),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      console.error('PayFast API Error:', errorBody);
      return { error: `PayFast API responded with status ${response.status}.` };
    }

    let result;
    try {
      result = await response.json();
    } catch {
      const raw = await response.text();
      console.error('Invalid JSON from PayFast:', raw);
      return { error: 'Invalid response format from PayFast.' };
    }

    if (result.uuid) {
      return { uuid: result.uuid };
    } else {
      console.error('PayFast response missing UUID:', result);
      return { error: 'Failed to retrieve payment identifier from PayFast.' };
    }

  } catch (error) {
    console.error('Error in generatePaymentIdentifier:', error);
    const message = error instanceof Error ? error.message : 'An unknown error occurred.';
    return { error: message };
  }
}
