'use server';

/**
 * @fileOverview AI consultant specializing in South African OHS and related acts,
 * with role-based control for uploading Word documents.
 *
 * - aiConsultantWilson - A function that provides AI consulting based on South African OHS acts.
 * - AiConsultantWilsonInput - Input type (query, role, optional Word doc for admin).
 * - AiConsultantWilsonOutput - Output type with advice string.
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

// Define schema with role-based upload enforcement
const AiConsultantWilsonInputSchema = z.object({
  query: z.string().describe('The user query related to South African OHS acts.'),
  role: z.enum(['admin', 'client']).describe('User role: either "admin" or "client".'),
  uploadedDocument: z
    .string()
    .regex(
      /^data:(application\/msword|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document);base64,.+$/,
      {
        message: 'Only .doc or .docx Word documents (Base64 encoded) are allowed.',
      }
    )
    .optional()
    .describe(
      'Optional: Admins can upload a Word document (.doc or .docx in Base64 Data URI format). Clients cannot upload.'
    ),
}).refine(data => {
  if (data.role === 'admin') return true;
  return !data.uploadedDocument;
}, {
  message: 'Clients are not allowed to upload documents.',
  path: ['uploadedDocument'],
});

export type AiConsultantWilsonInput = z.infer<typeof AiConsultantWilsonInputSchema>;

const AiConsultantWilsonOutputSchema = z.object({
  advice: z.string().describe("The AI consultant's advice based on the query and uploaded document."),
});

export type AiConsultantWilsonOutput = z.infer<typeof AiConsultantWilsonOutputSchema>;

// Main function
export async function aiConsultantWilson(input: AiConsultantWilsonInput): Promise<AiConsultantWilsonOutput> {
  return aiConsultantWilsonFlow(input);
}

// Prompt definition
const prompt = ai.definePrompt({
  name: 'aiConsultantWilsonPrompt',
  input: { schema: AiConsultantWilsonInputSchema },
  output: { schema: AiConsultantWilsonOutputSchema },
  prompt: `
You are an AI consultant specializing in South African OHS Act, COID Act, NEMA Act, Employment Equity Act, Basic Conditions of Employment Act, and Labour Law of South Africa.

Provide detailed advice based on the user's query.

Query: {{{query}}}

{{#if uploadedDocument}}
The user has uploaded a Word document. Please reference its contents where relevant.
Uploaded Document: {{media url=uploadedDocument}}
{{/if}}
`,
});

// Flow definition
const aiConsultantWilsonFlow = ai.defineFlow(
  {
    name: 'aiConsultantWilsonFlow',
    inputSchema: AiConsultantWilsonInputSchema,
    outputSchema: AiConsultantWilsonOutputSchema,
  },
  async input => {
    const { output } = await prompt(input);
    if (!output) {
      throw new Error('AI prompt did not generate a response.');
    }
    return output;
  }
);
