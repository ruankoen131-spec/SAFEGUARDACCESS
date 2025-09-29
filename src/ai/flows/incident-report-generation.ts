'use server';

/**
 * @fileOverview Incident report generation flow.
 * This file contains the complete, self-contained logic for generating
 * a compliant incident report PDF based on user input.
 */

import { ai } from '@/ai/genkit';
import { z, ZodError } from 'zod';
import { getGuidelines } from '@/ai/tools';
import type { jsPDF } from 'jspdf';
import { GenerateIncidentReportInputSchema, type GenerateIncidentReportInput } from './incident-report-schemas';

// -------------------------------
// ERROR CLASSES
// -------------------------------

class IncidentReportValidationError extends Error {
  constructor(message: string, public details?: ZodError) {
    super(message);
    this.name = 'IncidentReportValidationError';
  }
}

class IncidentReportGenerationError extends Error {
  constructor(message: string, public cause?: Error | ZodError) {
    super(message);
    this.name = 'IncidentReportGenerationError';
  }
}

// -------------------------------
// SCHEMAS (Internal and Output)
// -------------------------------

const CorrectiveActionSchema = z.object({
  action: z.string().describe('Specific corrective action to be taken.'),
  responsibility: z.string().describe('Person or department responsible for the action.'),
  priority: z.enum(['High', 'Medium', 'Low']).describe('Priority level of the action.'),
});

const GenerateIncidentReportOutputSchema = z.object({
  metadata: z.object({
    reportId: z.string().describe('Unique identifier for the report.'),
    generatedDate: z.string().describe('Date the report was generated (YYYY-MM-DD).'),
    reviewDate: z.string().describe('Date the report should be reviewed (YYYY-MM-DD).'),
    reportedBy: z.string().describe('Name of the person who reported the incident.'),
    investigatedBy: z.string().describe('AI-assigned investigator (default to "AI Safety Officer").'),
  }),
  incidentDetails: z.object({
    companyName: z.string(),
    siteLocation: z.string(),
    incidentDate: z.string(),
    incidentTime: z.string(),
    incidentType: z.enum(['Injury', 'Near Miss', 'Property Damage', 'Theft', 'Environmental']),
    incidentDescription: z.string(),
  }),
  analysis: z.object({
    contributingFactors: z.array(z.string()).describe('List of factors that contributed to the incident.'),
    rootCause: z.string().describe('The primary root cause of the incident.'),
  }),
  correctiveActions: z.array(CorrectiveActionSchema),
  photos: z.array(z.string().url()).optional().describe("Array of photo data URIs included in the report."),
});

type AiIncidentReportOutput = z.infer<typeof GenerateIncidentReportOutputSchema>;
export type IncidentReportOutput = { incidentReportPdf: string };

// -------------------------------
// UTILS
// -------------------------------
const sanitizeString = (input: string): string => {
  return typeof input === 'string' ? input.trim() : '';
};

function generateReportId(): string {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const random = Math.floor(1000 + Math.random() * 9000); // 4-digit random number
  return `INC-${year}${month}${day}-${random}`;
}

function calculateReviewDate(months: number = 6): string {
  const date = new Date();
  date.setMonth(date.getMonth() + months);
  return date.toISOString().split('T')[0];
}

function mapZodError(error: ZodError): IncidentReportValidationError {
  const errorDetails = error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join(', ');
  return new IncidentReportValidationError(`Input validation failed: ${errorDetails}`, error);
}

// -------------------------------
// PROMPT CONSTRUCTION
// -------------------------------

const SA_COMPLIANCE = {
  primaryAct: 'Occupational Health and Safety Act 85 of 1993',
  reportingRequirement: 'Section 24: Reporting of incidents to an inspector within 7 days for major incidents.',
  investigationRequirement: 'General Administrative Regulations, 2003 - Regulation 9: Investigation of incidents by employer.',
};

interface Guidelines {
  baseline?: string;
  [key: string]: unknown;
}

async function fetchGuidelinesWithFallback(toolId: string): Promise<Guidelines> {
  try {
    const guidelines = await getGuidelines({ toolId });
    return {
      baseline: `Apply South African OHS Act 85 of 1993 and its regulations.`,
      ...guidelines,
    };
  } catch (error) {
    console.warn('Failed to fetch guidelines, proceeding with defaults', error);
    return {
      baseline: `Apply South African OHS Act 85 of 1993 and its regulations.`,
    };
  }
}

function buildEnhancedPrompt(input: GenerateIncidentReportInput, guidelines: Guidelines): string {
  return `
You are an AI Safety Officer for a South African company. Your task is to generate a formal incident report based on the details provided.
The report must be objective, comprehensive, and compliant with the South African Occupational Health and Safety Act 85 of 1993.

**Compliance Framework:**
- Primary Legislation: ${SA_COMPLIANCE.primaryAct}
- Reporting Requirement: ${SA_COMPLIANCE.reportingRequirement}
- Investigation Requirement: ${SA_COMPLIANCE.investigationRequirement}
- Style Guide: ${guidelines.baseline || 'Standard formal report format.'}

**Input Data:**
- Company: ${input.companyName}
- Reported By: ${input.reportedBy}
- Incident Date: ${input.incidentDate}
- Incident Time: ${input.incidentTime}
- Site Location: ${input.siteLocation}
- Incident Type: ${input.incidentType}
- Actions Already Taken: "${input.immediateActions}"
- Incident Description: "${input.incidentDescription}"
${input.photoDataUris && input.photoDataUris.length > 0 ? `- Photos: There are ${input.photoDataUris.length} photos available for analysis.` : ''}

**Your Tasks:**
1.  **Analyze the incident description** to determine the most likely contributing factors and the single most probable root cause.
2.  **Develop a set of corrective actions** based on the hierarchy of controls (Elimination, Substitution, Engineering, Administrative, PPE). Assign a priority (High, Medium, Low) and a responsible party (e.g., "Site Supervisor", "Safety Manager") for each action.
3.  **Set 'investigatedBy'** in the metadata to "AI Safety Officer".
4.  **Format the entire output** as a single, valid JSON object that strictly adheres to the provided schema. Do not include any text or formatting outside of the JSON object.

Begin the JSON output now.
`.trim();
}

// -------------------------------
// PDF GENERATION
// -------------------------------

interface jsPDFWithAutoTable extends jsPDF {
  autoTable: (options: any) => jsPDFWithAutoTable;
}

async function createPdf(report: AiIncidentReportOutput): Promise<string> {
  const { jsPDF } = await import('jspdf');
  const { default: autoTable } = await import('jspdf-autotable');

  const doc = new jsPDF() as jsPDFWithAutoTable;

  doc.setFontSize(16);
  doc.text(`INCIDENT REPORT: ${report.metadata.reportId}`, 10, 20);

  doc.setFontSize(10);
  doc.text(`Generated: ${report.metadata.generatedDate}`, 10, 30);
  doc.text(`Reported By: ${report.metadata.reportedBy}`, 10, 36);
  doc.text(`Investigated By: ${report.metadata.investigatedBy}`, 10, 42);

  doc.setFontSize(12);
  doc.text('INCIDENT DETAILS:', 10, 55);
  doc.setFontSize(10);

  let yPosition = 65;
  const addText = (text: string, maxWidth: number = 180) => {
    const lines = doc.splitTextToSize(text, maxWidth);
    if (yPosition + (lines.length * 7) > 280) {
      doc.addPage();
      yPosition = 20;
    }
    doc.text(lines, 10, yPosition);
    yPosition += lines.length * 7;
  };

  addText(`Company: ${report.incidentDetails.companyName}`);
  addText(`Location: ${report.incidentDetails.siteLocation}`);
  addText(`Date: ${report.incidentDetails.incidentDate}`);
  if (report.incidentDetails.incidentTime) {
    addText(`Time: ${report.incidentDetails.incidentTime}`);
  }
  addText(`Type: ${report.incidentDetails.incidentType}`);
  addText(`Description: ${report.incidentDetails.incidentDescription}`);

  if (yPosition > 200) {
    doc.addPage();
    yPosition = 20;
  } else {
    yPosition += 10;
  }

  doc.setFontSize(12);
  doc.text('CORRECTIVE ACTIONS:', 10, yPosition);
  yPosition += 10;

  report.correctiveActions.forEach((ca, i) => {
    if (yPosition > 270) {
      doc.addPage();
      yPosition = 20;
    }

    doc.setFontSize(10);
    const actionText = `${i + 1}. ${ca.action} [Priority: ${ca.priority}] - Responsible: ${ca.responsibility}`;
    const lines = doc.splitTextToSize(actionText, 180);
    doc.text(lines, 10, yPosition);
    yPosition += lines.length * 7 + 2;
  });

  const pdfDataUri = doc.output('datauristring');
  return pdfDataUri;
}

// -------------------------------
// AI FLOW
// -------------------------------

const INCIDENT_CONFIG = {
  retryAttempts: 3,
  timeoutMs: 30000,
  maxOutputTokens: 8192,
} as const;

async function generateWithRepairLoop(prompt: string): Promise<AiIncidentReportOutput> {
  let lastError: ZodError | null = null;
  let currentPrompt = prompt;

  for (let attempt = 1; attempt <= INCIDENT_CONFIG.retryAttempts; attempt++) {
    try {
      const generation = await ai.generate({
        prompt: currentPrompt,
        output: { schema: GenerateIncidentReportOutputSchema },
        config: {
          temperature: 0.2,
          maxOutputTokens: INCIDENT_CONFIG.maxOutputTokens,
        },
      });
      const { output } = generation;
      if (!output) {
        throw new IncidentReportGenerationError('AI failed to generate valid incident report');
      }
      return output;
    } catch (err) {
      if (err instanceof ZodError) {
        lastError = err;
        const validationMsg = err.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ');
        currentPrompt += `\n\nThe previous output failed validation due to: ${validationMsg}. Please regenerate a valid JSON report strictly following the schema.`;
      } else {
        throw err;
      }
    }
  }
  throw new IncidentReportGenerationError('Failed to generate valid report after multiple attempts', lastError || undefined);
}

// -------------------------------
// PUBLIC API
// -------------------------------

export async function generateIncidentReport(
  input: GenerateIncidentReportInput
): Promise<IncidentReportOutput> {
  try {
    const validatedInput = GenerateIncidentReportInputSchema.parse(input);

    const sanitizedInput: GenerateIncidentReportInput = {
      ...validatedInput,
      incidentDate: validatedInput.incidentDate.trim(),
      incidentTime: validatedInput.incidentTime.trim(),
      siteLocation: sanitizeString(validatedInput.siteLocation),
      companyName: sanitizeString(validatedInput.companyName),
      incidentDescription: sanitizeString(validatedInput.incidentDescription),
      reportedBy: sanitizeString(validatedInput.reportedBy),
      immediateActions: sanitizeString(validatedInput.immediateActions),
    };

    const guidelines = await fetchGuidelinesWithFallback('incidentReport');
    const prompt = buildEnhancedPrompt(sanitizedInput, guidelines);

    const output = await generateWithRepairLoop(prompt);

    const enhancedOutput: AiIncidentReportOutput = {
      ...output,
      metadata: {
        ...output.metadata,
        reportId: generateReportId(),
        generatedDate: new Date().toISOString().split('T')[0],
        reportedBy: sanitizedInput.reportedBy,
        reviewDate: calculateReviewDate(),
        investigatedBy: "AI Safety Officer",
      },
      incidentDetails: {
        ...output.incidentDetails,
        companyName: sanitizedInput.companyName,
        siteLocation: sanitizedInput.siteLocation,
        incidentDate: sanitizedInput.incidentDate,
        incidentTime: sanitizedInput.incidentTime,
        incidentType: sanitizedInput.incidentType,
        incidentDescription: sanitizedInput.incidentDescription,
      },
      photos: sanitizedInput.photoDataUris,
    };

    const finalReport = GenerateIncidentReportOutputSchema.parse(enhancedOutput);
    const pdfDataUri = await createPdf(finalReport);

    return { incidentReportPdf: pdfDataUri };

  } catch (error) {
    if (error instanceof ZodError) {
      throw mapZodError(error);
    }
    if (error instanceof IncidentReportGenerationError || error instanceof IncidentReportValidationError) {
      throw error;
    }
    throw new IncidentReportGenerationError(
      'Unknown error during report generation',
      error instanceof Error ? error : undefined
    );
  }
}
