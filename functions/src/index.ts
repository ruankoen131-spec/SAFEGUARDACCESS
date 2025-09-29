
// functions/src/index.ts
import * as admin from "firebase-admin";
import { HttpsError, onCall } from "firebase-functions/v2/https";

admin.initializeApp();

// Valid document generator tools
const VALID_GENERATORS = ["SHE_PLAN", "METHOD_STATEMENT"];

export const createDocumentAndGetUploadUrl = onCall(
  { maxInstances: 2 },
  async (request) => {
    // 1. Authentication Check
    if (!request.auth || !request.auth.uid) {
      throw new HttpsError("unauthenticated", "Authentication required.");
    }
    const uid = request.auth.uid;
    const companyId = request.auth.token.companyId;

    if (!companyId) {
      throw new HttpsError(
        "permission-denied",
        "User is not associated with a company."
      );
    }

    // 2. Input Validation
    const {
      fileName,
      category,
      section,
      subSection,
      isReferenceFor,
      contentType, // let client specify for signed URL
    } = request.data;

    if (
      !fileName ||
      typeof fileName !== "string" ||
      !category ||
      typeof category !== "string" ||
      !section ||
      typeof section !== "string" ||
      !subSection ||
      typeof subSection !== "string"
    ) {
      throw new HttpsError("invalid-argument", "Invalid request data.");
    }

    if (
      isReferenceFor &&
      !VALID_GENERATORS.includes(isReferenceFor as string)
    ) {
      throw new HttpsError(
        "invalid-argument",
        `Invalid value for isReferenceFor. Must be one of: ${VALID_GENERATORS.join(
          ", "
        )}.`
      );
    }

    const firestore = admin.firestore();
    const bucketName = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET;

    if (!bucketName) {
      console.error("Storage bucket environment variable not set.");
      throw new HttpsError("internal", "Storage bucket not configured.");
    }
    const bucket = admin.storage().bucket(bucketName);


    // 3. Create Document Record in Firestore
    const documentRef = firestore.collection("documents").doc();
    const documentId = documentRef.id;

    try {
      await documentRef.set({
        name: fileName,
        category,
        section,
        subSection,
        companyId,
        createdBy: uid,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        status: "processing",
        ...(isReferenceFor && { isReferenceFor: isReferenceFor }),
      });
    } catch (error) {
      console.error("Error creating document record in Firestore:", error);
      throw new HttpsError("internal", "Could not create document record.");
    }

    // 4. Generate Signed URL for Upload
    const filePath = `document-library/${companyId}/${documentId}-${fileName}`;
    const file = bucket.file(filePath);

    try {
      const [url] = await file.getSignedUrl({
        action: "write",
        expires: Date.now() + 15 * 60 * 1000, // 15 minutes
        ...(contentType && { contentType }), // pass through if provided
      });

      // After generating the URL, update the document with the storage path and final URL
      // This happens after a successful upload on the client, but for simplicity we can add it here
      // On second thought, the client will handle the final status update.
      // Let's return the necessary info to the client.

      return {
        success: true,
        url,
        documentId,
        storagePath: filePath, // The client might need this for display or other ops
      };
    } catch (error) {
      console.error("Error generating signed URL:", error);
      // Clean up the created document record if URL generation fails
      await documentRef.delete();
      throw new HttpsError("internal", "Could not generate upload URL.");
    }
  }
);

export const createUser = onCall(async (request) => {
  // 1. Authentication & Authorization Check
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Authentication required.");
  }

  const callerUid = request.auth.uid;
  const userRecord = await admin.auth().getUser(callerUid);
  const customClaims = userRecord.customClaims || {};

  // Check role membership (future-proof for multiple roles)
  const roles: string[] = Array.isArray(customClaims.roles)
    ? customClaims.roles
    : customClaims.role
    ? [customClaims.role]
    : [];

  if (!roles.includes("admin")) {
    throw new HttpsError("permission-denied", "Admin privileges required.");
  }

  // 2. Input Validation
  const {
    email,
    password,
    companyName,
    aiToolsUsageLimit,
    aiConsultantUsageLimit,
  } = request.data;

  if (
    typeof email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw new HttpsError("invalid-argument", "Invalid or missing email.");
  }

  if (typeof password !== "string" || password.length < 6) {
    throw new HttpsError(
      "invalid-argument",
      "Password must be at least 6 characters."
    );
  }

  if (typeof companyName !== "string" || companyName.trim().length === 0) {
    throw new HttpsError("invalid-argument", "Company name is required.");
  }

  if (typeof aiToolsUsageLimit !== "number" || aiToolsUsageLimit <= 0) {
    throw new HttpsError(
      "invalid-argument",
      "aiToolsUsageLimit must be a positive number."
    );
  }

  if (
    typeof aiConsultantUsageLimit !== "number" ||
    aiConsultantUsageLimit <= 0
  ) {
    throw new HttpsError(
      "invalid-argument",
      "aiConsultantUsageLimit must be a positive number."
    );
  }

  let newUserRecord;
  try {
    // 3. Create User in Firebase Auth
    newUserRecord = await admin.auth().createUser({ email, password });

    // 4. Set Custom Claims for Role-Based Access Control
    await admin.auth().setCustomUserClaims(newUserRecord.uid, {
      roles: ["client"],
    });

    // The companyId will be the same as the new user's UID
    const companyId = newUserRecord.uid;
    const firestore = admin.firestore();

    // 5. Use a Batch Write for Atomic Operations
    const batch = firestore.batch();

    // Create user profile in Firestore
    const userDocRef = firestore.collection("users").doc(newUserRecord.uid);
    batch.set(userDocRef, {
      uid: newUserRecord.uid,
      email,
      companyName,
      companyId, // Set the companyId for the user
      aiToolsUsageLimit,
      aiConsultantUsageLimit,
      role: "client", // Also store role in Firestore for front-end access
      subscriptionStatus: "active",
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      profileComplete: true, // Admin-created profiles are considered complete
    });

    // Create corresponding LTIR record
    const ltirDocRef = firestore.collection("ltirRecords").doc(companyId);
    batch.set(ltirDocRef, {
      companyId,
      companyName,
      totalLostTimeInjuries: 0,
      totalHoursWorked: 200000, // Default baseline
      employeeCount: 100, // Default
      hoursPerEmployeePerYear: 2000, // Default
      incidentHistory: [],
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    // Commit the batch
    await batch.commit();

    return { success: true, uid: newUserRecord.uid };
  } catch (error: any) {
    console.error("Error creating user:", error);

    // 6. Rollback user creation on failure
    if (newUserRecord) {
      try {
        await admin.auth().deleteUser(newUserRecord.uid);
        console.log(`Rolled back user ${newUserRecord.uid} due to failure.`);
      } catch (rollbackError) {
        console.error("Rollback failed:", rollbackError);
        // Potentially log this to a more persistent error tracker
      }
    }

    // 7. Provide specific error messages back to the client
    if (error.code === "auth/email-already-exists") {
      throw new HttpsError("already-exists", "Email already in use.");
    }
    if (error.code === "auth/invalid-password") {
      throw new HttpsError(
        "invalid-argument",
        "Password must be at least 6 characters."
      );
    }

    throw new HttpsError(
      "internal",
      `Unexpected error: ${error.code || "unknown"}`
    );
  }
});

    