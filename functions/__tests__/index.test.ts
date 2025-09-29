import * as admin from "firebase-admin";
import { HttpsError } from "firebase-functions/v2/https";
import { createDocumentAndGetUploadUrl } from "../src/index";

// Mock Firebase Admin SDK
const mockAuth = {
  verifyIdToken: jest.fn(),
};
const mockFirestore = {
  collection: jest.fn(() => mockFirestore),
  doc: jest.fn(() => mockFirestore),
  set: jest.fn(),
};
const mockStorage = {
  bucket: jest.fn(() => mockStorage),
  file: jest.fn(() => mockStorage),
  getSignedUrl: jest.fn(() => ["mock-signed-url"]),
};

jest.mock("firebase-admin", () => ({
  initializeApp: jest.fn(),
  credential: {
    cert: jest.fn(),
  },
  auth: jest.fn(() => mockAuth),
  firestore: jest.fn(() => mockFirestore),
  storage: jest.fn(() => mockStorage),
  // Mock FieldValue for serverTimestamp
  firestore: {
    FieldValue: {
      serverTimestamp: jest.fn(() => "mock-timestamp"),
    },
    // Add other Firestore methods if needed
    collection: jest.fn(() => mockFirestore),
    doc: jest.fn(() => mockFirestore),
    set: jest.fn(),
  },
}));

describe("createDocumentAndGetUploadUrl", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should throw unauthenticated error if request is not authenticated", async () => {
    const request: any = { data: {} };
    await expect(createDocumentAndGetUploadUrl(request)).rejects.toThrow(
      new HttpsError("unauthenticated", "Authentication required.")
    );
  });

  it("should throw permission-denied error if companyId is missing from auth token", async () => {
    const request: any = {
      auth: { uid: "test-uid", token: {} },
      data: {},
    };
    await expect(createDocumentAndGetUploadUrl(request)).rejects.toThrow(
      new HttpsError("permission-denied", "User is not associated with a company.")
    );
  });

  it("should throw invalid-argument error for invalid fileName", async () => {
    const request: any = {
      auth: { uid: "test-uid", token: { companyId: "test-company-id" } },
      data: {
        fileName: "",
        category: "Test Category",
        section: "Test Section",
        subSection: "Test SubSection",
      },
    };
    await expect(createDocumentAndGetUploadUrl(request)).rejects.toThrow(
      new HttpsError("invalid-argument", "Invalid request data.")
    );
  });

  it("should throw invalid-argument error for invalid category", async () => {
    const request: any = {
      auth: { uid: "test-uid", token: { companyId: "test-company-id" } },
      data: {
        fileName: "test.docx",
        category: "",
        section: "Test Section",
        subSection: "Test SubSection",
      },
    };
    await expect(createDocumentAndGetUploadUrl(request)).rejects.toThrow(
      new HttpsError("invalid-argument", "Invalid request data.")
    );
  });

  it("should throw invalid-argument error for invalid isReferenceFor value", async () => {
    const request: any = {
      auth: { uid: "test-uid", token: { companyId: "test-company-id" } },
      data: {
        fileName: "test.docx",
        category: "Test Category",
        section: "Test Section",
        subSection: "Test SubSection",
        isReferenceFor: "INVALID_GENERATOR",
      },
    };
    await expect(createDocumentAndGetUploadUrl(request)).rejects.toThrow(
      new HttpsError("invalid-argument", "Invalid value for isReferenceFor. Must be one of: SHE_PLAN, METHOD_STATEMENT.")
    );
  });

  it("should successfully create a document and return a signed URL", async () => {
    const request: any = {
      auth: { uid: "test-uid", token: { companyId: "test-company-id" } },
      data: {
        fileName: "test-document.docx",
        category: "Policies",
        section: "Safety",
        subSection: "General",
      },
    };

    const mockDocId = "mock-doc-id";
    mockFirestore.doc.mockReturnValueOnce({ set: mockFirestore.set, id: mockDocId });

    const result = await createDocumentAndGetUploadUrl(request);

    expect(mockFirestore.collection).toHaveBeenCalledWith("documents");
    expect(mockFirestore.doc).toHaveBeenCalled();
    expect(mockFirestore.set).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "test-document.docx",
        category: "Policies",
        section: "Safety",
        subSection: "General",
        companyId: "test-company-id",
        createdBy: "test-uid",
        status: "processing",
      }),
      
    );
    expect(mockStorage.bucket).toHaveBeenCalledWith();
    expect(mockStorage.file).toHaveBeenCalledWith(
      `document-library/test-company-id/${mockDocId}-test-document.docx`
    );
    expect(mockStorage.getSignedUrl).toHaveBeenCalledWith({
      action: "write",
      expires: expect.any(Number),
      contentType: "application/octet-stream",
    });
    expect(result).toEqual({
      success: true,
      url: "mock-signed-url",
      documentId: mockDocId,
      storagePath: `document-library/test-company-id/${mockDocId}-test-document.docx`,
    });
  });

  it("should handle errors during document creation", async () => {
    const request: any = {
      auth: { uid: "test-uid", token: { companyId: "test-company-id" } },
      data: {
        fileName: "error-document.docx",
        category: "Policies",
        section: "Safety",
        subSection: "General",
      },
    };

    mockFirestore.set.mockImplementationOnce(() => {
      throw new Error("Firestore write error");
    });

    await expect(createDocumentAndGetUploadUrl(request)).rejects.toThrow(
      new HttpsError("internal", "Could not create document record.")
    );
  });
});
