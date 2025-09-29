
import { z } from 'zod';

// -----------------------------
// Input Schema & Types
// -----------------------------
export const GenerateSwpInputSchema = z.object({
  companyName: z.string().min(1, 'Company name is required'),
  projectName: z.string().min(1, 'Project name is required'),
  siteLocation: z.string().min(1, 'Site location is required'),
  taskDescription: z.string().min(1, 'Task description is required'),
  requiredPpe: z.array(z.string().min(1, 'PPE cannot be empty')).min(1, 'At least one PPE is required'),
  personnel: z.array(z.string().min(1, 'Personnel cannot be empty')).min(1, 'At least one personnel required'),
  emergencyContact: z.string().min(1, 'Emergency contact is required'),
  assemblyPoint: z.string().min(1, 'Assembly point is required'),
  preparedBy: z.string().min(1, 'Prepared by is required'),
  approvedBy: z.string().min(1, 'Approved by is required'),
  stepsCount: z.number().int().positive().default(4),
});

export type GenerateSwpInput = z.infer<typeof GenerateSwpInputSchema>;

// -----------------------------
// Internal & Output Schemas
// -----------------------------
// This is the internal schema for the structured data before PDF conversion.
export const SwpDataSchema = z.object({
  header: z.object({
    title: z.string(),
    companyName: z.string(),
    projectName: z.string(),
    siteLocation: z.string(),
    version: z.string(),
    date: z.string(),
  }),
  procedure: z.object({
    taskDescription: z.string(),
    personnel: z.array(z.string()),
    requiredPpe: z.array(z.string()),
    steps: z.array(
      z.object({
        stepNumber: z.number(),
        action: z.string(),
        safetyPrecaution: z.string(),
      })
    ),
  }),
  emergency: z.object({
    emergencyContact: z.string(),
    assemblyPoint: z.string(),
  }),
  authorization: z.object({
    preparedBy: z.string(),
    approvedBy: z.string(),
  }),
});
export type SwpData = z.infer<typeof SwpDataSchema>;

// This is the final public output schema for the flow.
export const GenerateSwpOutputSchema = z.object({
  swpDocument: z.string().describe("The generated Safe Work Procedure as a PDF data URI."),
});
export type GenerateSwpOutput = z.infer<typeof GenerateSwpOutputSchema>;
