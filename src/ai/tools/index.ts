'use server';

/**
 * @fileOverview AI tools that can be used by flows.
 */

import { ai } from '@/ai/genkit';
import { z } from 'zod';

// This is a placeholder for a real implementation that might fetch from a database or a file system.
const guidelinesDb = {
  hira: {
    baseline: `Apply South African OHS Act 85 of 1993 and SANS 10142 principles for workplace hazard identification and risk assessment.`,
    example1: `Follow Section 8(2)(d) of OHS Act: "Every employer shall provide such information, instruction, training and supervision as may be necessary to ensure the health and safety at work of his employees."`,
    example2: `Reference Construction Regulations 2014 for any construction-related work.`,
    example3: `Use the hierarchy of controls (Elimination, Substitution, Engineering, Administrative, PPE) as the primary framework for risk mitigation.`
  }
};

export const getGuidelines = ai.defineTool(
  {
    name: 'getGuidelines',
    description: 'Retrieves reference documents and style guides for generating compliance documents.',
    inputSchema: z.object({
      toolId: z.string().describe('The unique identifier for the tool needing guidelines, e.g., "hira".'),
    }),
    outputSchema: z.object({
      baseline: z.string().optional(),
      example1: z.string().optional(),
      example2: z.string().optional(),
      example3: z.string().optional(),
    }),
  },
  async ({ toolId }) => {
    console.log(`Fetching guidelines for tool: ${toolId}`);
    // In a real application, this could fetch data from Firestore, a CMS, or a configuration file.
    // @ts-ignore
    return guidelinesDb[toolId] || {};
  }
);
