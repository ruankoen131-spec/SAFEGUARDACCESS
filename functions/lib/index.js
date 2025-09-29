"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.createUser = void 0;
const admin = __importStar(require("firebase-admin"));
const https_1 = require("firebase-functions/v2/https");
admin.initializeApp();
exports.createUser = (0, https_1.onCall)(async (request) => {
    if (!request.auth) {
        throw new https_1.HttpsError("unauthenticated", "Authentication required.");
    }
    const callerUid = request.auth.uid;
    const userRecord = await admin.auth().getUser(callerUid);
    const customClaims = userRecord.customClaims || {};
    // Check role membership (future-proof for multiple roles)
    const roles = Array.isArray(customClaims.roles)
        ? customClaims.roles
        : customClaims.role
            ? [customClaims.role]
            : [];
    if (!roles.includes("admin")) {
        throw new https_1.HttpsError("permission-denied", "Admin privileges required.");
    }
    const { email, password, companyName, aiUsageLimit } = request.data;
    // Input validation
    if (typeof email !== "string" ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new https_1.HttpsError("invalid-argument", "Invalid or missing email.");
    }
    if (typeof password !== "string" || password.length < 6) {
        throw new https_1.HttpsError("invalid-argument", "Password must be at least 6 characters.");
    }
    if (typeof companyName !== "string" || companyName.trim().length === 0) {
        throw new https_1.HttpsError("invalid-argument", "Company name is required.");
    }
    if (typeof aiUsageLimit !== "number" || aiUsageLimit <= 0) {
        throw new https_1.HttpsError("invalid-argument", "aiUsageLimit must be a positive number.");
    }
    let newUserRecord;
    try {
        // Create the user in Firebase Auth
        newUserRecord = await admin.auth().createUser({ email, password });
        // Assign client role via custom claims
        await admin.auth().setCustomUserClaims(newUserRecord.uid, {
            roles: ["client"],
        });
        const companyId = newUserRecord.uid;
        const firestore = admin.firestore();
        // Batch Firestore operations for atomicity
        const batch = firestore.batch();
        const userDocRef = firestore.collection("users").doc(newUserRecord.uid);
        batch.set(userDocRef, {
            uid: newUserRecord.uid,
            email,
            companyName,
            companyId,
            aiUsageLimit,
            // Also store role in Firestore for front-end access
            role: "client",
            subscriptionStatus: "active",
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            profileComplete: true, // Admin-created profiles are considered complete
        });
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
        // Commit batch
        await batch.commit();
        return { success: true, uid: newUserRecord.uid };
    }
    catch (error) {
        console.error("Error creating user:", error);
        // Roll back user if Firestore failed after Auth creation
        if (newUserRecord) {
            try {
                await admin.auth().deleteUser(newUserRecord.uid);
                console.log(`Rolled back user ${newUserRecord.uid} due to failure.`);
            }
            catch (rollbackError) {
                console.error("Rollback failed:", rollbackError);
            }
        }
        if (error.code === "auth/email-already-exists") {
            throw new https_1.HttpsError("already-exists", "Email already in use.");
        }
        if (error.code === "auth/invalid-password") {
            throw new https_1.HttpsError("invalid-argument", "Password must be at least 6 characters.");
        }
        throw new https_1.HttpsError("internal", `Unexpected error: ${error.code || "unknown"}`);
    }
});
//# sourceMappingURL=index.js.map