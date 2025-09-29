
import { NextResponse, type NextRequest } from 'next/server';
import { payfastConfig } from '@/config/payfast';

export function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const status = searchParams.get('status');

  if (status === 'success') {
    // Redirect to a success page, perhaps the billing page with a success message
    const redirectUrl = new URL('/billing', payfastConfig.appBaseUrl);
    redirectUrl.searchParams.set('payment', 'success');
    return NextResponse.redirect(redirectUrl);
  }

  if (status === 'cancelled') {
    // Redirect to a cancellation page or back to billing with a message
    const redirectUrl = new URL('/billing', payfastConfig.appBaseUrl);
    redirectUrl.searchParams.set('payment', 'cancelled');
    return NextResponse.redirect(redirectUrl);
  }

  // Default redirect if status is unknown
  return NextResponse.redirect(new URL('/billing', payfastConfig.appBaseUrl));
}
