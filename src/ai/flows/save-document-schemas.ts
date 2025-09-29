import { z } from 'zod';

export const SaveDocumentInputSchema = z.object({
  documentData: z.string().refine((s) => s.startsWith('data:application/pdf;base64,'), "Document must be a base64 PDF data URI"),
  fileName: z.string().min(1, "File name is required."),
  tool: z.string().min(1, "Tool name is required."),
  userId: z.string().min(1, "User ID is required."),
});
export type SaveDocumentInput = z.infer<typeof SaveDocumentInputSchema>;

export const SaveDocumentOutputSchema = z.object({
  success: z.boolean(),
  documentId: z.string(),
  message: z.string(),
});
export type SaveDocumentOutput = z.infer<typeof SaveDocumentOutputSchema>;
