
'use server';

/**
 * @fileOverview Manages PPE issuance and updates storeroom inventory.
 */

import { z } from 'zod';
import { db } from '@/lib/firebase';
import {
  doc,
  writeBatch,
  collection,
  serverTimestamp,
  getDoc,
} from 'firebase/firestore';

// Schemas for input validation
const IssuePpeInputSchema = z.object({
  companyId: z.string().min(1),
  userId: z.string().min(1),
  userName: z.string().min(1),
  itemId: z.string().min(1),
  itemName: z.string().min(1),
  quantityToIssue: z.number().int().positive(),
});
export type IssuePpeInput = z.infer<typeof IssuePpeInputSchema>;

export type IssuePpeOutput = {
    success: boolean;
    issuanceId: string;
    message: string;
};

/**
 * Issues a specified quantity of a PPE item to a user and decrements the stock.
 * @param {IssuePpeInput} input The details of the issuance.
 * @returns {Promise<IssuePpeOutput>} The result of the operation.
 */
export async function issuePpe(input: IssuePpeInput): Promise<IssuePpeOutput> {
  const { companyId, userId, userName, itemId, itemName, quantityToIssue } = IssuePpeInputSchema.parse(input);

  const itemRef = doc(db, 'storeroomItems', itemId);
  const issuanceCollectionRef = collection(db, 'ppeIssuanceRecords');

  try {
    const itemSnap = await getDoc(itemRef);
    if (!itemSnap.exists()) {
      throw new Error('Item not found in storeroom.');
    }

    const currentQuantity = itemSnap.data().quantity as number;
    if (currentQuantity < quantityToIssue) {
      throw new Error(`Not enough stock. Available: ${currentQuantity}, Requested: ${quantityToIssue}`);
    }

    const batch = writeBatch(db);

    // 1. Update storeroom item quantity
    const newQuantity = currentQuantity - quantityToIssue;
    batch.update(itemRef, { quantity: newQuantity });

    // 2. Create a new issuance record
    const newIssuanceRef = doc(issuanceCollectionRef);
    batch.set(newIssuanceRef, {
      companyId,
      userId,
      userName,
      itemId,
      itemName,
      quantityIssued: quantityToIssue,
      issuedAt: serverTimestamp(),
    });

    await batch.commit();

    return {
      success: true,
      issuanceId: newIssuanceRef.id,
      message: `${quantityToIssue} of ${itemName} issued to ${userName} successfully.`,
    };

  } catch (error) {
    console.error('Error issuing PPE:', error);
    const message = error instanceof Error ? error.message : 'An unknown error occurred during PPE issuance.';
    throw new Error(message);
  }
}

    