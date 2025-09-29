import { z } from 'zod';
import { type Timestamp } from 'firebase/firestore';

// -------------------------------
// SCHEMAS
// -------------------------------

export const IncidentSchema = z.object({
  id: z.string(),
  date: z.string().refine((val) => !isNaN(Date.parse(val)), { message: 'Invalid date format' }),
  description: z.string().min(1, 'Description is required'),
});

export type Incident = z.infer<typeof IncidentSchema>;

export const LtirDataSchema = z.object({
  companyId: z.string(),
  companyName: z.string(),
  totalLostTimeInjuries: z.number().int().min(0),
  totalHoursWorked: z.number().min(0),
  employeeCount: z.number().int().min(1),
  hoursPerEmployeePerYear: z.number().min(1),
  incidentHistory: z.array(IncidentSchema),
  updatedAt: z.date(), // validated as JS Date object
});

export type LtirData = z.infer<typeof LtirDataSchema>;

export const GetLtirDataInputSchema = z.object({
  companyId: z.string(),
  companyName: z.string(),
});

export type GetLtirDataInput = z.infer<typeof GetLtirDataInputSchema>;

export const AddInjuryInputSchema = z.object({
  companyId: z.string(),
  date: z.string().refine((val) => !isNaN(Date.parse(val)), { message: 'Invalid date format' }),
  description: z.string().min(1, 'Description is required'),
});

export type AddInjuryInput = z.infer<typeof AddInjuryInputSchema>;

export const UpdateWorkforceInputSchema = z.object({
  companyId: z.string(),
  employeeCount: z.number().int().min(1),
  hoursPerEmployeePerYear: z.number().min(1),
});

export type UpdateWorkforceInput = z.infer<typeof UpdateWorkforceInputSchema>;

// -------------------------------
// HELPER FUNCTIONS
// -------------------------------

/**
 * Converts a Firestore data object, ensuring Timestamps are converted to JS Dates.
 * This prepares the data before Zod parsing.
 */
export function convertToLtirData(data: any): LtirData {
  const dataWithDate = { ...data };

  // Ensure updatedAt is a JS Date object for Zod validation
  if (data.updatedAt && typeof data.updatedAt.toDate === 'function') {
    dataWithDate.updatedAt = (data.updatedAt as Timestamp).toDate();
  } else if (!(data.updatedAt instanceof Date)) {
    dataWithDate.updatedAt = new Date();
  }

  // Ensure incidentHistory is always an array with proper date strings
  dataWithDate.incidentHistory = (data.incidentHistory || []).map((inc: any) => ({
    ...inc,
    date: String(inc.date),
  }));

  return LtirDataSchema.parse(dataWithDate);
}
