'use server';

/**
 * @fileOverview A flow for securely saving generated documents to Firestore and Firebase Storage.
 *
 * - saveDocument - Saves a document, ensuring it's associated with the user's company.
 */

import { doc, getDoc, addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { ref, uploadString, getDownloadURL } from 'firebase/storage';
import { db, storage } from '@/lib/firebase';
import {
  SaveDocumentInputSchema,
  type SaveDocumentInput,
  type SaveDocumentOutput,
} from './save-document-schemas';

/**
 * Saves a generated document to Firebase Storage and creates a metadata entry in Firestore.
 * This function enforces security by storing the document under the user's company ID.
 *
 * @param {SaveDocumentInput} input The document data, filename, tool, and user ID.
 * @returns {Promise<SaveDocumentOutput>} The result of the save operation.
 */
export async function saveDocument(input: SaveDocumentInput): Promise<SaveDocumentOutput> {
  try {
    const { documentData, fileName, tool, userId } = SaveDocumentInputSchema.parse(input);

    // 1. Fetch User Profile to get companyId for security
    const userDocRef = doc(db, 'users', userId);
    const userDocSnap = await getDoc(userDocRef);

    if (!userDocSnap.exists()) {
      throw new Error('User profile not found. Cannot save document.');
    }

    const userProfile = userDocSnap.data();
    const companyId = userProfile?.companyId;

    if (!companyId) {
      throw new Error('User is not associated with a company. Cannot save document.');
    }

    // 2. Prepare file for upload
    const newDocId = doc(collection(db, 'id_generator')).id; // Generate a unique ID
    const storagePath = `generatedDocuments/${companyId}/${newDocId}-${fileName}`;
    const storageRef = ref(storage, storagePath);

    // 3. Upload to Firebase Storage
    // The `uploadString` function with 'data_url' handles the base64 string directly.
    const uploadResult = await uploadString(storageRef, documentData, 'data_url');
    const downloadURL = await getDownloadURL(uploadResult.ref);

    // 4. Create metadata in Firestore
    const docRef = await addDoc(collection(db, 'generatedDocuments'), {
      fileName,
      tool,
      downloadURL,
      storagePath,
      companyId,
      companyName: userProfile.companyName || 'Unknown Company',
      createdBy: userId,
      createdAt: serverTimestamp(),
    });

    console.log(`Document saved with ID: ${docRef.id} for company ${companyId}`);

    return {
      success: true,
      documentId: docRef.id,
      message: 'Document saved successfully.',
    };
  } catch (error) {
    console.error('Error saving document:', error);
    const message = error instanceof Error ? error.message : 'An unknown error occurred.';
    // We are not wrapping this in a custom error class for now
    // but re-throwing a clear error is good practice.
    throw new Error(`Failed to save document: ${message}`);
  }
}
