
'use server';

/**
 * @fileOverview AI Flow for generating a detailed Method Statement compliant with South African OHS Act 85/1993 and ISO 45001.
 *
 * Exports:
 * - generateMethodStatement       → Public function to generate Method Statement.
 * - MethodStatementInput          → Input type.
 * - MethodStatementOutput         → Output type.
 */

import { ai } from '@/ai/genkit';
import { z, ZodError } from 'zod';
import { getGuidelines } from '@/ai/tools';
import type { jsPDF } from 'jspdf';

/* =========================
   CONFIG
   ========================= */
const MAX_RETRY_ATTEMPTS = 3;
const BASE_RETRY_DELAY_MS = 800;
const AI_TIMEOUT_MS = 30000;
const MAX_PROMPT_LENGTH = 10000;

/* =========================
   TYPES
   ========================= */
type Guidelines = {
  baseline?: string;
  example1?: string;
  example2?: string;
  example3?: string;
};

type ErrorDetails = {
  originalError?: string;
  zodErrors?: z.ZodIssue[];
  retryAttempts?: number;
  timeout?: boolean;
};

// Extend jsPDF with autoTable
interface jsPDFWithAutoTable extends jsPDF {
  autoTable: (options: any) => jsPDFWithAutoTable;
}

/* =========================
   SCHEMAS
   ========================= */
const MethodStatementInputSchema = z.object({
  companyName: z.string().min(1).max(100),
  projectName: z.string().min(1).max(200),
  siteLocation: z.string().min(1).max(300),
  taskDescription: z.string().min(1).max(2000),
  keyRisks: z.string().max(600).optional().default(''),
  additionalRequirements: z.string().max(600).optional().default(''),
});
export type MethodStatementInput = z.infer<typeof MethodStatementInputSchema>;

const AiMethodStatementOutputSchema = z.object({
  title: z.string().min(1).max(200),
  companyName: z.string().min(1),
  projectName: z.string().min(1),
  siteLocation: z.string().min(1),
  preparedBy: z.string().min(1),
  preparedDate: z
    .string()
    .regex(/^\d{2}\/\d{2}\/\d{4}$/, 'Date must be in DD/MM/YYYY format'),
  emergencyProcedures: z.string().min(1),
  emergencyContact: z.object({
    name: z.string().min(1),
    phone: z
      .string()
      .regex(/^(\+27|0)\d{9}$/, 'Invalid South African phone number'),
  }),
  requiredPPE: z.array(z.string()).min(1),
  steps: z
    .array(
      z.object({
        sequence: z.number().int().positive(),
        description: z.string().min(1),
        hazards: z.array(z.string()).min(1),
        controls: z.array(z.string()).min(1),
        responsiblePerson: z.string().optional(),
      })
    )
    .min(5)
    .max(20)
    .refine(
      (steps) => steps.every((s, i) => s.sequence === i + 1),
      'Steps must have sequential numbers starting from 1'
    ),
  approvals: z
    .array(
      z.object({
        name: z.string().min(1),
        role: z.string().min(1),
        date: z
          .string()
          .regex(/^\d{2}\/\d{2}\/\d{4}$/, 'Date must be in DD/MM/YYYY format'),
      })
    )
    .min(1)
    .max(3),
});
type AiMethodStatementOutput = z.infer<typeof AiMethodStatementOutputSchema>;
export type MethodStatementOutput = { methodStatementPdf: string };

/* =========================
   CUSTOM ERRORS
   ========================= */
class MethodStatementError extends Error {
  constructor(message: string, public details?: ErrorDetails) {
    super(message);
    this.name = 'MethodStatementError';
  }
}
class ValidationError extends MethodStatementError {}
class AIGenerationError extends MethodStatementError {}
class TimeoutError extends MethodStatementError {}

/* =========================
   UTIL: Sanitization & Formatting
   ========================= */
function sanitizeString(s: string, max = 1000): string {
  return (s || '')
    .replace(/[<>{}`$"'\\]/g, '')
    .replace(/\s+/g, ' ')
    .replace(/\r\n|\r/g, '\n')
    .trim()
    .slice(0, max);
}

function sanitizeInput(input: MethodStatementInput): MethodStatementInput {
  return {
    companyName: sanitizeString(input.companyName, 100),
    projectName: sanitizeString(input.projectName, 200),
    siteLocation: sanitizeString(input.siteLocation, 300),
    taskDescription: sanitizeString(input.taskDescription, 2000),
    keyRisks: sanitizeString(input.keyRisks ?? '', 600),
    additionalRequirements: sanitizeString(input.additionalRequirements ?? '', 600),
  };
}

function formatDateDDMMYYYY(d = new Date()): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

/* =========================
   UTIL: Timeout & Backoff
   ========================= */
async function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  const timer = new Promise<never>((_, reject) => {
    setTimeout(() => reject(new TimeoutError(`Timeout after ${ms} ms`, { timeout: true })), ms);
  });
  return Promise.race([promise, timer]);
}
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/* =========================
   GUIDELINES FETCH
   ========================= */
async function fetchGuidelinesWithRetry(toolId: string, retries = MAX_RETRY_ATTEMPTS): Promise<Guidelines> {
  try {
    const guidelines = await getGuidelines({ toolId });
    return {
      baseline: guidelines.baseline ?? '',
      example1: guidelines.example1 ?? '',
      example2: guidelines.example2 ?? '',
      example3: guidelines.example3 ?? '',
    };
  } catch {
    if (retries <= 0) {
      return {
        baseline: 'Follow OHS Act 85 of 1993 and ISO 45001 practices for site-specific method statements.',
      };
    }
    const delayMs = BASE_RETRY_DELAY_MS * Math.pow(2, MAX_RETRY_ATTEMPTS - retries);
    await sleep(delayMs);
    return fetchGuidelinesWithRetry(toolId, retries - 1);
  }
}

/* =========================
   PROMPT BUILDER
   ========================= */
function buildPrompt(input: MethodStatementInput, guidelines: Guidelines): string {
  const now = formatDateDDMMYYYY();
  const prompt = `
You are an expert Health & Safety consultant specializing in South African OHS law (OHS Act 85/1993) and ISO 45001.
Produce a site-specific Method Statement for the project.

**Instructions:**
- Output ONLY valid JSON matching the provided AiMethodStatementOutputSchema.
- Dates must use DD/MM/YYYY.
- Provide 5–20 steps numbered sequentially.
- Include realistic names, not placeholders.

**Project Details:**
- Company: ${input.companyName}
- Project: ${input.projectName}
- Location: ${input.siteLocation}
- Task: ${input.taskDescription}
- Key Risks: ${input.keyRisks || 'None provided'}
- Additional Requirements: ${input.additionalRequirements || 'None'}
- Date Prepared: ${now}

**Guidelines:**
${guidelines.baseline || ''}
${guidelines.example1 || ''}
${guidelines.example2 || ''}
${guidelines.example3 || ''}

**Output Format:** JSON only, valid against AiMethodStatementOutputSchema.
`;
  if (prompt.length > MAX_PROMPT_LENGTH) {
    throw new MethodStatementError('Prompt too long', { originalError: 'Exceeded token limit' });
  }
  return prompt;
}

/* =========================
   AI CALL WITH VALIDATION & REPAIR
   ========================= */
async function callAiAndValidate(prompt: string): Promise<AiMethodStatementOutput> {
  let lastZodError: ZodError | null = null;
  const originalPrompt = prompt;

  for (let attempt = 1; attempt <= MAX_RETRY_ATTEMPTS; attempt++) {
    try {
      const genPromise = ai.generate({
        prompt,
        output: { schema: AiMethodStatementOutputSchema },
        config: { temperature: 0.1, maxOutputTokens: 4096, topK: 40, topP: 0.95 },
      });

      const response = await withTimeout(genPromise, AI_TIMEOUT_MS);
      const raw = (response as any).output;

      if (!raw) throw new AIGenerationError('AI returned no output', { retryAttempts: attempt });

      return AiMethodStatementOutputSchema.parse(raw);
    } catch (err) {
      if (err instanceof ZodError) {
        lastZodError = err;
        const issues = err.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
        prompt = originalPrompt + `\n\nREPAIR: Previous output failed validation: ${issues}. Ensure valid JSON output.`;
        await sleep(BASE_RETRY_DELAY_MS * Math.pow(2, attempt - 1));
      } else if (err instanceof TimeoutError) {
        if (attempt === MAX_RETRY_ATTEMPTS) throw err;
        await sleep(BASE_RETRY_DELAY_MS * Math.pow(2, attempt - 1));
      } else {
        throw err instanceof Error ? err : new AIGenerationError('Unknown AI error');
      }
    }
  }

  throw new AIGenerationError('Failed to produce valid method statement', {
    zodErrors: lastZodError?.issues,
    retryAttempts: MAX_RETRY_ATTEMPTS,
  });
}

/* =========================
   PDF GENERATION (SAFE FIELD ACCESS)
   ========================= */
async function createPdf(data: AiMethodStatementOutput): Promise<string> {
  const { jsPDF } = await import('jspdf');
  const { default: autoTable } = await import('jspdf-autotable');

  const doc = new jsPDF() as jsPDFWithAutoTable;
  let y = 15;

  const addText = (text: string | undefined, x: number, size: number, bold = false) => {
    if (y > 270) {
      doc.addPage();
      y = 15;
    }
    doc.setFontSize(size);
    doc.setFont(undefined, bold ? 'bold' : 'normal');
    doc.text(text ?? 'N/A', x, y);
    y += size / 2.5;
  };

  // Title
  doc.setFontSize(18);
  doc.setFont(undefined, 'bold');
  doc.text(data.title ?? 'Method Statement', doc.internal.pageSize.width / 2, y, { align: 'center' });
  y += 12;

  // Project details
  autoTable(doc, {
    startY: y,
    theme: 'grid',
    body: [
      ['Company', data.companyName ?? 'N/A'],
      ['Project', data.projectName ?? 'N/A'],
      ['Site Location', data.siteLocation ?? 'N/A'],
      ['Prepared By', data.preparedBy ?? 'N/A'],
      ['Date', data.preparedDate ?? formatDateDDMMYYYY()],
    ],
    styles: { fontSize: 10 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 40 } },
  });
  y = (doc as any).lastAutoTable.finalY + 10;

  // PPE
  addText('Required PPE', 14, 12, true);
  addText(
    Array.isArray(data.requiredPPE) && data.requiredPPE.length > 0
      ? data.requiredPPE.join(', ')
      : 'N/A',
    14,
    10
  );
  y += 6;

  // Emergency Procedures
  addText('Emergency Procedures', 14, 12, true);
  const emergencyLines = doc.splitTextToSize(data.emergencyProcedures ?? 'N/A', 180);
  emergencyLines.forEach((line: string) => addText(line, 14, 10));
  y += 6;

  // Emergency Contact
  const contactName = data.emergencyContact?.name ?? 'N/A';
  const contactPhone = data.emergencyContact?.phone ?? 'N/A';
  addText(`Emergency Contact: ${contactName} - ${contactPhone}`, 14, 10, true);
  y += 10;

  // Steps
  addText('Work Procedure Steps', 14, 12, true);
  autoTable(doc, {
    startY: y,
    head: [['#', 'Description', 'Hazards', 'Controls', 'Responsible']],
    body: (data.steps || []).map((s) => [
      s.sequence,
      s.description ?? 'N/A',
      (s.hazards || []).join('\n') || 'N/A',
      (s.controls || []).join('\n') || 'N/A',
      s.responsiblePerson ?? 'N/A',
    ]),
    styles: { fontSize: 9, cellPadding: 2 },
    headStyles: { fillColor: [41, 128, 185], textColor: 255 },
  });
  y = (doc as any).lastAutoTable.finalY + 10;

  // Approvals
  addText('Approvals', 14, 12, true);
  autoTable(doc, {
    startY: y,
    head: [['Name', 'Role', 'Date', 'Signature']],
    body: (data.approvals || []).map((a) => [
      a.name ?? 'N/A',
      a.role ?? 'N/A',
      a.date ?? 'N/A',
      '',
    ]),
    styles: { fontSize: 10 },
    headStyles: { fillColor: [41, 128, 185], textColor: 255 },
  });

  return doc.output('datauristring');
}


/* =========================
   MAIN PUBLIC FUNCTION
   ========================= */
export async function generateMethodStatement(inputUnknown: unknown): Promise<MethodStatementOutput> {
  try {
    const validatedInput = MethodStatementInputSchema.parse(inputUnknown);
    const sanitized = sanitizeInput(validatedInput);
    const guidelines = await fetchGuidelinesWithRetry('methodStatement');
    const prompt = buildPrompt(sanitized, guidelines);
    const validatedOutput = await callAiAndValidate(prompt);
    const finalOutput = AiMethodStatementOutputSchema.parse(validatedOutput);
    const pdf = await createPdf(finalOutput);
    return { methodStatementPdf: pdf };
  } catch (err) {
    if (err instanceof ZodError) {
      throw new ValidationError('Invalid input', { zodErrors: err.issues });
    }
    throw err;
  }
}
