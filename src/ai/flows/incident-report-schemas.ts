import { z } from 'zod';

export const GenerateIncidentReportInputSchema = z.object({
  incidentDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Incident date must be in YYYY-MM-DD format'),
  incidentTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, 'Incident time must be in HH:mm format'),
  siteLocation: z.string().min(1, 'Site location is required'),
  incidentType: z.enum([
    'Injury',
    'Near Miss',
    'Property Damage',
    'Theft',
    'Environmental',
  ]),
  companyName: z.string().min(1, 'Company name is required'),
  incidentDescription: z.string().min(20, 'Description must be at least 20 characters'),
  reportedBy: z.string().min(1, 'Reporter name is required'),
  immediateActions: z.string().min(1, 'Immediate actions are required'),
  photoDataUris: z
    .array(z.string().url())
    .optional()
    .describe('Array of photo data URIs.'),
});

export type GenerateIncidentReportInput = z.infer<typeof GenerateIncidentReportInputSchema>;
