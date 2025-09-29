
'use server';
/**
 * @fileOverview A flow for generating abstract banner images based on a title.
 *
 * - generateBanner - Generates an image.
 * - GenerateBannerInput - Input type.
 * - GenerateBannerOutput - Output type.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';

export const GenerateBannerInputSchema = z.object({
  title: z.string().describe('The title of the page to generate a banner for.'),
});
export type GenerateBannerInput = z.infer<typeof GenerateBannerInputSchema>;

export const GenerateBannerOutputSchema = z.object({
  imageUrl: z.string().describe('The data URI of the generated banner image.'),
});
export type GenerateBannerOutput = z.infer<typeof GenerateBannerOutputSchema>;

export async function generateBanner(input: GenerateBannerInput): Promise<GenerateBannerOutput> {
  const { title } = GenerateBannerInputSchema.parse(input);

  const prompt = `Generate an abstract, industrial, futuristic banner image. The image should be dark, with steel and charcoal textures, and have vibrant orange highlights and geometric patterns. The theme is related to the concept of "${title}". Do not include any text in the image.`;

  try {
    const { media } = await ai.generate({
      model: 'googleai/imagen-4.0-fast-generate-001',
      prompt: prompt,
    });

    if (!media.url) {
      throw new Error('Image generation failed to return a URL.');
    }

    return { imageUrl: media.url };
  } catch (error) {
    console.error('Error generating banner image:', error);
    // In case of an error, we can return a default or throw.
    // For now, let's throw to make the error visible.
    throw new Error('Failed to generate banner image.');
  }
}
