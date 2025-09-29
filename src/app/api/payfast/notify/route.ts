
import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/firebase";
import { doc, updateDoc, serverTimestamp, collection, addDoc } from "firebase/firestore";
import { payfastConfig } from "@/config/payfast";
import * as crypto from "crypto";
import { add } from "date-fns";

// Helper to check if an IP is within a CIDR range
function isIpInCidr(ip: string, cidr: string): boolean {
  try {
    const [range, bitsStr] = cidr.split('/');
    const bits = parseInt(bitsStr, 10);
    
    const ipParts = ip.split('.').map(Number);
    const rangeParts = range.split('.').map(Number);

    if (ipParts.length !== 4 || rangeParts.length !== 4) return false;

    const ipLong = ipParts.reduce((acc, part) => (acc << 8) | part, 0) >>> 0;
    const rangeLong = rangeParts.reduce((acc, part) => (acc << 8) | part, 0) >>> 0;
    
    const mask = (bits === 0) ? 0 : (~0 << (32 - bits)) >>> 0;

    return (ipLong & mask) === (rangeLong & mask);
  } catch (error) {
    console.error(`Error checking IP ${ip} against CIDR ${cidr}:`, error);
    return false;
  }
}

/**
 * Generates the signature from the ITN data object by sorting keys alphabetically.
 * This is CRITICAL for validating the incoming notification.
 */
function generateSignatureFromData(data: Record<string, string>, passphrase?: string): string {
    // 1. Create a new object to store the data for signature generation, excluding the 'signature' field itself.
    const dataForSignature: Record<string, string> = {};
    for (const key in data) {
        if (key !== 'signature') {
            dataForSignature[key] = data[key];
        }
    }
    
    // 2. Sort the keys alphabetically
    const sortedKeys = Object.keys(dataForSignature).sort();

    // 3. Create the parameter string from the sorted keys
    let paramString = sortedKeys
        .map(key => `${key}=${encodeURIComponent(dataForSignature[key].trim()).replace(/%20/g, '+')}`)
        .join('&');

    // 4. Append passphrase if it exists
    if (passphrase) {
        paramString += `&passphrase=${encodeURIComponent(passphrase.trim())}`;
    }

    // 5. Hash the final string
    return crypto.createHash('md5').update(paramString).digest('hex');
}


export async function POST(req: NextRequest) {
  const requestIp = req.ip || req.headers.get('x-forwarded-for') || 'unknown';

  // 1. Check if the request is from a whitelisted PayFast IP
  const isAllowedIp = payfastConfig.ipWhitelist.some(cidr => isIpInCidr(requestIp, cidr));
  
  if (!isAllowedIp && process.env.NODE_ENV === 'production') {
    console.warn(`PayFast ITN request from non-whitelisted IP: ${requestIp}`);
    return NextResponse.json({ error: "Unauthorized IP" }, { status: 403 });
  }

  try {
    const formData = await req.formData();
    const data: Record<string, string> = {};
    formData.forEach((value, key) => {
      // Important: Do not trim values here as it will invalidate the signature.
      // The signature must be checked against the raw, untrimmed data.
      data[key] = value.toString();
    });

    console.log("Received PayFast ITN:", data);

    const receivedSignature = data['signature'];
    if (!receivedSignature) {
        console.error("PayFast ITN Error: No signature received.");
        return NextResponse.json({ error: "No signature" }, { status: 400 });
    }
    
    const passphrase = process.env.PAYFAST_PASSPHRASE;

    const expectedSignature = generateSignatureFromData(data, passphrase);
    
    if (receivedSignature !== expectedSignature) {
      console.error("PayFast ITN Signature Mismatch:", { receivedSignature, expectedSignature });
      return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
    }

    // 2. Perform server-to-server validation of the transaction
    const validationResponse = await fetch(payfastConfig.validateUrl, {
      method: 'POST',
      body: new URLSearchParams(data),
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    });
    
    const validationBody = await validationResponse.text();

    if (validationBody !== 'VALID') {
        console.error("PayFast ITN validation failed:", { validationBody });
        return NextResponse.json({ error: "Transaction validation failed" }, { status: 400 });
    }

    // 3. Process the payment notification
    const userId = data.custom_str1;
    const paymentStatus = data.payment_status;
    const amountGross = data.amount_gross;
    const itemName = data.item_name;

    if (!userId) {
      console.error("PayFast ITN missing userId (custom_str1)");
      return NextResponse.json({ error: "Missing user identifier" }, { status: 400 });
    }

    const userDocRef = doc(db, "users", userId);
    let updateData: Record<string, any> = {
        lastPaymentStatus: paymentStatus,
        lastPaymentUpdate: serverTimestamp(),
    };

    if (paymentStatus === 'COMPLETE') {
      const now = new Date();
      const nextDueDate = add(now, { days: 30 });
      updateData = {
          ...updateData,
          subscriptionStatus: 'active',
          lastPaymentDate: now,
          subscriptionDueDate: nextDueDate,
      };

      // Create a record in the paymentHistory collection
      await addDoc(collection(db, "paymentHistory"), {
          userId,
          amount: parseFloat(amountGross),
          description: itemName,
          status: paymentStatus,
          paymentDate: now,
          payfastPaymentId: data.pf_payment_id,
      });

    } else if (paymentStatus === 'FAILED') {
      updateData.subscriptionStatus = 'inactive';
    }
    
    await updateDoc(userDocRef, updateData);

    console.log(`Updated user ${userId} subscription status based on ITN.`);

    return NextResponse.json({ status: "success" });
  } catch (error) {
    console.error("Error processing PayFast ITN:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
