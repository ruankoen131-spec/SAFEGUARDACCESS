import { z } from 'zod';

// -------------------------------
// INPUT SCHEMA
// -------------------------------

/**
 * Input schema for generating an LTIR report.
 */
export const GenerateLtirReportInputSchema = z.object({
  companyId: z.string().min(1, 'Company ID is required'),
  companyName: z.string().min(1, 'Company name is required'),
  reportPeriodStart: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Start date must be YYYY-MM-DD'),
  reportPeriodEnd: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'End date must be YYYY-MM-DD'),

  // Core metrics
  lostTimeInjuries: z.number().int().min(0),
  employeeCount: z.number().int().min(1),
  hoursPerDay: z.number().min(1).max(24),
  workDays: z.number().min(1).max(366),

  // Contextual info
  industry: z.string().min(1, 'Industry is required'),
  companySize: z.string().min(1, 'Company size is required'),
});

export type GenerateLtirReportInput = z.infer<typeof GenerateLtirReportInputSchema>;

// -------------------------------
// OUTPUT SCHEMA
// -------------------------------

/**
 * Schema describing a generated LTIR report.
 */
export const GenerateLtirReportOutputSchema = z.object({
  metadata: z.object({
    reportId: z.string().describe('Unique identifier for the LTIR report'),
    generatedDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Generated date must be YYYY-MM-DD'),
    companyId: z.string(),
    companyName: z.string(),
    reportPeriodStart: z.string(),
    reportPeriodEnd: z.string(),
  }),
  metrics: z.object({
    lostTimeInjuries: z.number().int().min(0),
    totalHoursWorked: z.number().min(0),
    employeeCount: z.number().int().min(1),
    hoursPerDay: z.number().min(1).max(24),
    workDays: z.number().min(1).max(366),
    ltirRate: z
      .number()
      .min(0)
      .describe(
        'Calculated LTIR rate: (Lost Time Injuries × 200,000) / Total Hours Worked'
      ),
  }),
  analysis: z.object({
    summary: z.string().describe('Plain-language summary of the LTIR performance'),
    trend: z.enum(['Improving', 'Worsening', 'Stable']).describe('Performance trend'),
    recommendations: z.array(z.string()).describe('Safety improvement recommendations'),
  }),
});

export type GenerateLtirReportOutput = z.infer<typeof GenerateLtirReportOutputSchema>;
