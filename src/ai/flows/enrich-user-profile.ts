'use server';

/**
 * @fileOverview User profile enrichment flow using AI summarization.
 *
 * - enrichUserProfile - A function that enriches the user profile with AI-summarized skills.
 * - EnrichUserProfileInput - Input type (user freeform text).
 * - EnrichUserProfileOutput - Output type (summarized skills string).
 */

import { ai } from '@/ai/genkit';
import { z } from 'genkit';

// Input schema
const EnrichUserProfileInputSchema = z.object({
  freeformResponses: z
    .string()
    .describe('Free-form text responses from the user describing their site safety expertise.'),
});
export type EnrichUserProfileInput = z.infer<typeof EnrichUserProfileInputSchema>;

// Output schema
const EnrichUserProfileOutputSchema = z.object({
  summarizedSkills: z
    .string()
    .describe('AI-summarized and categorized skills derived from the user responses.'),
});
export type EnrichUserProfileOutput = z.infer<typeof EnrichUserProfileOutputSchema>;

// Main function
export async function enrichUserProfile(input: EnrichUserProfileInput): Promise<EnrichUserProfileOutput> {
  return enrichUserProfileFlow(input);
}

// Prompt template
const prompt = ai.definePrompt({
  name: 'enrichUserProfilePrompt',
  input: { schema: EnrichUserProfileInputSchema },
  output: { schema: EnrichUserProfileOutputSchema },
  prompt: `
You are an AI expert in summarizing user skills in the field of site safety.

Analyze the user's free-form responses and extract clear, categorized skills and areas of expertise.

Return the summary in the following format:

- Category: Skill 1, Skill 2
- Category: Skill 3, Skill 4

Responses:
{{{freeformResponses}}}
`,
});

// Flow definition
const enrichUserProfileFlow = ai.defineFlow(
  {
    name: 'enrichUserProfileFlow',
    inputSchema: EnrichUserProfileInputSchema,
    outputSchema: EnrichUserProfileOutputSchema,
  },
  async input => {
    const { output } = await prompt(input);
    if (!output) {
      throw new Error('Failed to generate summarized skills.');
    }
    return output;
  }
);
