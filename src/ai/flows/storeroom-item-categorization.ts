
'use server';

/**
 * @fileOverview Storeroom item categorization flow using AI. This flow is currently not used but is kept for potential future use.
 *
 * - categorizeStoreroomItem - A function that categorizes storeroom items based on their description.
 * - CategorizeStoreroomItemInput - The input type for the categorizeStoreroomItem function.
 * - CategorizeStoreroomItemOutput - The return type for the categorizeStoreroomItem function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const CategorizeStoreroomItemInputSchema = z.object({
  itemDescription: z
    .string()
    .describe('The description of the item to be categorized.'),
});
export type CategorizeStoreroomItemInput = z.infer<typeof CategorizeStoreroomItemInputSchema>;

const CategorizeStoreroomItemOutputSchema = z.object({
  category: z
    .string()
    .describe('The predicted category of the storeroom item.'),
  confidence: z
    .number()
    .describe('The confidence score (0-1) of the categorization.'),
});
export type CategorizeStoreroomItemOutput = z.infer<typeof CategorizeStoreroomItemOutputSchema>;

export async function categorizeStoreroomItem(input: CategorizeStoreroomItemInput): Promise<CategorizeStoreroomItemOutput> {
  return categorizeStoreroomItemFlow(input);
}

const prompt = ai.definePrompt({
  name: 'categorizeStoreroomItemPrompt',
  input: {schema: CategorizeStoreroomItemInputSchema},
  output: {schema: CategorizeStoreroomItemOutputSchema},
  prompt: `You are an AI expert in categorizing storeroom items.

  Based on the item description provided, determine the most appropriate category for the item from the following list: PPE, Hand Tools, Power Tools, Consumables, Safety Equipment, Other.
  Also provide a confidence score (0-1) indicating the certainty of the categorization.

  Item Description: {{{itemDescription}}}
  `,
});

const categorizeStoreroomItemFlow = ai.defineFlow(
  {
    name: 'categorizeStoreroomItemFlow',
    inputSchema: CategorizeStoreroomItemInputSchema,
    outputSchema: CategorizeStoreroomItemOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
