// src/ai/flows/hira-generation-schemas.ts

import { z } from "zod";

/**
 * Hazard schema - defines each identified hazard in the HIRA
 */
export const HazardSchema = z.object({
  id: z.string(),
  category: z.string(),
  hazard: z.string(),
  riskLevel: z.string(),
  likelihood: z.string(),
  severity: z.string(),
  residualRisk: z.string(),
  controlMeasures: z
    .record(z.array(z.string()))
    .optional()
    .default({}),
  monitoringRequirements: z.array(z.string()).optional().default([]),
  emergencyProcedures: z.array(z.string()).optional().default([]),
});

/**
 * Input schema - defines inputs required to generate a HIRA
 */
export const GenerateHiraInputSchema = z.object({
  companyName: z.string(),
  site: z.string(),
  scopeOfWork: z.string(),
  workers: z.number(),
  atHeights: z.boolean(),
  tools: z.string(),
  companyLogo: z.string().optional(),
});

/**
 * Output schema - defines what a generated HIRA must contain
 */
export const GenerateHiraOutputSchema = z.object({
  metadata: z.object({
    companyName: z.string(),
    site: z.string().optional(),
    scopeOfWork: z.string().optional(),
    tools: z.string().optional(),
    assessmentDate: z.string(), // ISO date
    reviewDate: z.string(), // ISO date
    companyLogo: z.string().optional(),
  }),

  hazards: z.array(HazardSchema),

  riskMatrix: z.object({
    overallRiskRating: z.string().optional(),
    totalHazards: z.number(),
    highRiskHazards: z.number(),
    recommendedActions: z.array(z.string()).optional().default([]),
  }),

  recommendations: z.object({
    immediate: z.array(z.string()).optional().default([]),
    shortTerm: z.array(z.string()).optional().default([]),
    longTerm: z.array(z.string()).optional().default([]),
  }),

  compliance: z.object({
    ohsActSections: z.array(z.string()).optional().default([]),
    regulations: z.array(z.string()).optional().default([]),
    sansStandards: z.array(z.string()).optional().default([]),
    permits: z.array(z.string()).optional().default([]),
    competentPerson: z.array(z.string()).optional().default([]),
  }),
});

/**
 * Types - inferred from schemas
 */
export type Hazard = z.infer<typeof HazardSchema>;
export type GenerateHiraInput = z.infer<typeof GenerateHiraInputSchema>;
export type AiHiraOutput = z.infer<typeof GenerateHiraOutputSchema>;
