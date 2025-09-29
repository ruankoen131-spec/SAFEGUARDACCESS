
import { z } from 'zod';

export const GenerateLtirReportInputSchema = z.object({
  companyName: z.string(),
  ltir: z.number(),
  inputs: z.object({
    lostTimeInjuries: z.number(),
    employeeCount: z.number(),
    hoursPerDay: z.number(),
    workDays: z.number(),
    industry: z.string(),
    companySize: z.string(),
  }),
});

export type GenerateLtirReportInput = z.infer<typeof GenerateLtirReportInputSchema>;


export const GenerateLtirReportOutputSchema = z.object({
    report: z.string().describe("The full LTIR analysis and recommendation report in Markdown format."),
});

export type GenerateLtirReportOutput = z.infer<typeof GenerateLtirReportOutputSchema>;
