
'use server';

/**
 * generate-she-plan.ts
 * Full AI-integrated SHE Plan generator with enhanced error handling,
 * validation, and configurability.
 *
 * - Validates input with enhanced Zod schemas
 * - Fetches guidelines with improved fallback
 * - Constructs an AI prompt with better structure
 * - Calls ai.generate(...)
 * - Enhanced retry logic with exponential backoff
 * - Better error handling and logging
 * - Configurable timeouts and parameters
 */

import { ai } from '@/ai/genkit';
import { getGuidelines } from '@/ai/tools';
import { z } from 'zod';
import type { jsPDF } from 'jspdf';
import {
  GenerateShePlanInputSchema,
  AiShePlanOutputSchema,
  SheGuidelinesSchema,
  type GenerateShePlanInput,
  type AiShePlanOutput,
  type SheGuidelines,
  type jsPDFWithAutoTable
} from './she-plan-generation-schemas';

/* ------------------ CONFIG ------------------ */
const CONFIG = {
  TIMEOUT_MS: Number(process.env.SHE_PLAN_TIMEOUT_MS) || 30_000, // 30s per generation attempt
  RETRY_ATTEMPTS: Number(process.env.SHE_PLAN_RETRY_ATTEMPTS) || 3, // increased from 2
  MAX_OUTPUT_TOKENS: Number(process.env.SHE_PLAN_MAX_TOKENS) || 8000, // increased from 6000
  TEMPERATURE: Number(process.env.SHE_PLAN_TEMPERATURE) || 0.15, // slightly lower for consistency
  BASE_DELAY_MS: 1000, // increased base delay
  MAX_JITTER_MS: 500,
} as const;

/* ------------------ CUSTOM ERRORS ------------------ */
class SHEPlanError extends Error {
  constructor(message: string, public readonly code: string, public readonly cause?: Error) {
    super(message);
    this.name = 'SHEPlanError';
  }
}

class SHEPlanTimeoutError extends SHEPlanError {
  constructor(timeoutMs: number, cause?: Error) {
    super(`SHE Plan generation timed out after ${timeoutMs}ms`, 'TIMEOUT', cause);
  }
}

class SHEPlanValidationError extends SHEPlanError {
  constructor(message: string, cause?: Error) {
    super(`SHE Plan validation failed: ${message}`, 'VALIDATION', cause);
  }
}

class SHEPlanAIError extends SHEPlanError {
  constructor(message: string, cause?: Error) {
    super(`AI generation failed: ${message}`, 'AI_GENERATION', cause);
  }
}

export type GenerateShePlanOutput = { shePlanPdf: string };



/* ------------------ ENHANCED HELPERS ------------------ */

/** Enhanced timeout wrapper with better error handling */
async function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  const timeoutPromise = new Promise<T>((_, reject) => {
    const timeoutId = setTimeout(() => {
      reject(new SHEPlanTimeoutError(timeoutMs));
    }, timeoutMs);
    
    promise.finally(() => clearTimeout(timeoutId));
  });

  return Promise.race([promise, timeoutPromise]);
}

/** Enhanced exponential backoff retry with jitter */
async function retryWithBackoff<T>(
  fn: () => Promise<T>, 
  maxAttempts = CONFIG.RETRY_ATTEMPTS,
  baseDelayMs = CONFIG.BASE_DELAY_MS
): Promise<T> {
  let lastError: unknown;
  
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const isLastAttempt = attempt === maxAttempts;
      
      console.warn(`generateShePlan: attempt ${attempt}/${maxAttempts} failed`, {
        error: error instanceof Error ? error.message : String(error),
        attempt,
        isLastAttempt,
      });
      
      if (isLastAttempt) break;
      
      const exponentialDelay = baseDelayMs * Math.pow(2, attempt - 1);
      const jitter = Math.random() * CONFIG.MAX_JITTER_MS;
      const totalDelay = Math.min(exponentialDelay + jitter, 10000); // cap at 10s
      
      console.info(`Retrying in ${Math.round(totalDelay)}ms...`);
      await new Promise(resolve => setTimeout(resolve, totalDelay));
    }
  }
  
  if (lastError instanceof Error) {
    throw new SHEPlanError(
      `All ${maxAttempts} attempts failed. Last error: ${lastError.message}`,
      'MAX_RETRIES_EXCEEDED',
      lastError
    );
  }
  throw new SHEPlanError(
    `All ${maxAttempts} attempts failed with unknown error`,
    'MAX_RETRIES_EXCEEDED'
  );
}

/** Enhanced guidelines fetching with better fallbacks */
async function fetchGuidelinesWithFallback(): Promise<SheGuidelines> {
  const defaultGuidelines: SheGuidelines = {
    baseline: 'Follow OHS Act 85 of 1993, Construction Regulations 2014, ISO 45001:2018, and ISO 14001:2015 principles',
    example1: 'Include comprehensive HIRA, detailed SWP index with method statements, complete emergency contact lists with roles',
    example2: 'Detail training matrix with competency requirements, clear responsibility assignments, and reporting hierarchies',
    example3: 'Specify PPE requirements per task, chemical handling procedures, and environmental impact controls',
    additionalRequirements: 'Ensure compliance with South African labour laws and municipal bylaws',
  };

  try {
    const startTime = Date.now();
    const raw = await withTimeout(
      getGuidelines({ toolId: 'shePlan' }), 
      5000 // 5s timeout for guidelines fetch
    );
    
    console.info(`Guidelines fetched in ${Date.now() - startTime}ms`);
    
    if (!raw || typeof raw !== 'object') {
      console.warn('Guidelines fetch returned invalid data, using defaults');
      return defaultGuidelines;
    }
    
    const parsed = SheGuidelinesSchema.parse(raw);
    return { ...defaultGuidelines, ...parsed };
    
  } catch (error) {
    console.warn('Guidelines fetch failed, using defaults:', {
      error: error instanceof Error ? error.message : String(error)
    });
    return defaultGuidelines;
  }
}

/** Enhanced prompt construction with better structure */
function constructShePlanPrompt(input: GenerateShePlanInput, guidelines: SheGuidelines): string {
  const sections: string[] = [];
  sections.push(`You are an expert South African Health, Safety & Environment (SHE) consultant with deep knowledge of:`);
  sections.push(`- OHS Act 85 of 1993 and all applicable regulations`);
  sections.push(`- Construction Regulations 2014`);
  sections.push(`- ISO 45001:2018 (Occupational Health & Safety Management)`);
  sections.push(`- ISO 14001:2015 (Environmental Management)`);
  sections.push(`- NEMA and other South African environmental legislation`);
  sections.push(``);
  sections.push(`CRITICAL: Produce ONLY a valid JSON object (no markdown, no extra text) that exactly matches the required schema.`);
  sections.push(``);
  sections.push(`PROJECT DETAILS:`);
  sections.push(`Company: ${input.companyName}`);
  sections.push(`Project: ${input.projectName}`);
  sections.push(`Location: ${input.projectLocation}`);
  sections.push(`CEO/Responsible Person: ${input.ceoName}`);
  sections.push(`Industry Type: ${input.industryType}`);
  sections.push(``);

  const contextSections = [
    { key: 'legalComplianceSummary', label: 'Legal Compliance Context' },
    { key: 'responsibilities', label: 'Organizational Responsibilities' },
    { key: 'riskManagementSummary', label: 'Risk Management Context' },
    { key: 'operationalControlsSummary', label: 'Operational Controls Context' },
    { key: 'emergencyProcedures', label: 'Emergency Procedures Context' },
    { key: 'incidentManagementSummary', label: 'Incident Management Context' },
    { key: 'trainingSummary', label: 'Training Program Context' },
    { key: 'healthManagementSummary', label: 'Health Management Context' },
    { key: 'environmentalManagementSummary', label: 'Environmental Management Context' },
  ];

  let hasContext = false;
  contextSections.forEach(({ key, label }) => {
    const value = input[key as keyof GenerateShePlanInput];
    if (value && typeof value === 'string' && value.trim()) {
      if (!hasContext) {
        sections.push(`ADDITIONAL CONTEXT:`);
        hasContext = true;
      }
      sections.push(`${label}: ${value.trim()}`);
    }
  });
  
  if (hasContext) sections.push(``);

  sections.push(`GUIDELINES:`);
  if (guidelines.baseline) sections.push(`Baseline Requirements: ${guidelines.baseline}`);
  if (guidelines.example1) sections.push(`Implementation Example: ${guidelines.example1}`);
  if (guidelines.example2) sections.push(`Structure Example: ${guidelines.example2}`);
  if (guidelines.example3) sections.push(`Detail Example: ${guidelines.example3}`);
  if (guidelines.additionalRequirements) sections.push(`Additional Requirements: ${guidelines.additionalRequirements}`);
  if (guidelines.industrySpecific) sections.push(`Industry-Specific Requirements: ${guidelines.industrySpecific}`);
  sections.push(``);

  sections.push(`DETAILED REQUIREMENTS:`);
  sections.push(`1. policyAndCommitment: Include a comprehensive SHE policy statement and visible management commitment`);
  sections.push(`2. legalFramework: List applicable legislation, standards, and codes with reference numbers`);
  sections.push(`3. organizationAndResponsibilities: Create detailed role matrix and competent person appointments`);
  sections.push(`4. riskManagement: Specify risk assessment methodology and provide risk register structure`);
  sections.push(`5. operationalControls: Detail SWP index structure, PPE programs, and chemical management`);
  sections.push(`6. emergencyManagement: Include response plans, evacuation procedures, and contact lists`);
  sections.push(`7. incidentManagement: Provide reporting flowcharts and investigation procedures`);
  sections.push(`8. trainingAndCompetence: Create training matrices and induction program outlines`);
  sections.push(`9. healthManagement: Detail occupational health programs and fitness requirements`);
  sections.push(`10. environmentalManagement: Include environmental controls and incident response`);
  sections.push(`11. performanceMonitoring: Specify measurable KPIs and management review processes`);
  sections.push(`12. documentationControl: Detail document control procedures and record keeping`);
  sections.push(``);

  sections.push(`OUTPUT FORMAT REQUIREMENTS:`);
  sections.push(`- Return ONLY valid JSON (no markdown blocks, no explanatory text)`);
  sections.push(`- Include all required schema fields`);
  sections.push(`- Use practical, actionable content (not generic placeholders)`);
  sections.push(`- Include specific South African regulatory references where applicable`);
  sections.push(`- Ensure all text fields meet minimum length requirements`);
  sections.push(`- Use proper business English formatting`);

  return sections.join('\n');
}

/* ------------------ PDF Generation ------------------ */
async function createPdf(data: AiShePlanOutput, input: GenerateShePlanInput): Promise<string> {
    const { jsPDF } = await import('jspdf');
    const { default: autoTable } = await import('jspdf-autotable');

    const doc = new jsPDF() as jsPDFWithAutoTable;
    const pageHeight = doc.internal.pageSize.height;
    let y = 15;
    const margin = 14;
    const maxWidth = doc.internal.pageSize.width - margin * 2;

    const addText = (text: string, size: number, isBold = false, indent = 0) => {
      const splitText = doc.splitTextToSize(text, maxWidth - indent);
      const textHeight = doc.getTextDimensions(splitText).h;
      if (y + textHeight > pageHeight - margin) {
        doc.addPage();
        y = margin;
      }
      doc.setFontSize(size);
      doc.setFont(undefined, isBold ? 'bold' : 'normal');
      doc.text(splitText, margin + indent, y);
      y += textHeight + 2;
    };

    const addSectionHeader = (title: string) => {
        if (y + 15 > pageHeight - margin) {
            doc.addPage();
            y = margin;
        }
        y += 8;
        addText(title, 14, true);
        y+= 2;
    };
    
    const addSubSection = (title: string, content: string) => {
        addText(title, 11, true);
        addText(content, 10);
        y += 4;
    };

    // Title Page
    doc.setFontSize(22);
    doc.setFont(undefined, 'bold');
    doc.text('Safety, Health, and Environment (SHE) Plan', doc.internal.pageSize.width / 2, y + 10, { align: 'center' });
    y += 40;

    autoTable(doc, {
        startY: y,
        theme: 'plain',
        body: [
            ['Project:', input.projectName],
            ['Company:', input.companyName],
            ['Location:', input.projectLocation],
            ['Industry:', input.industryType],
            ['CEO / 16.1 Appointee:', input.ceoName],
            ['Date:', new Date().toLocaleDateString()],
            ['Version:', '1.0'],
        ],
        styles: { fontSize: 12 },
        columnStyles: { 0: { fontStyle: 'bold', cellWidth: 50 } },
    });

    // Main Content
    doc.addPage();
    y = margin;

    const sections = [
      { title: '1. Policy and Commitment', content: data.policyAndCommitment, subs: [{k: 'policyStatement', t: '1.1 Policy Statement'}, {k: 'managementCommitment', t: '1.2 Management Commitment'}] },
      { title: '2. Legal and Other Requirements', content: data.legalFramework, subs: [{k: 'legislationRegister', t: '2.1 Legislation Register'}, {k: 'standardsAndCodes', t: '2.2 Standards and Codes'}] },
      { title: '3. Organization and Responsibilities', content: data.organizationAndResponsibilities, subs: [{k: 'roleMatrix', t: '3.1 Role Matrix & Responsibilities'}, {k: 'competentPersonAppointments', t: '3.2 Competent Person Appointments'}] },
      { title: '4. Risk Management', content: data.riskManagement, subs: [{k: 'riskAssessmentMethodology', t: '4.1 Risk Assessment Methodology'}, {k: 'riskRegisterSummary', t: '4.2 Risk Register Summary'}] },
      { title: '5. Operational Controls', content: data.operationalControls, subs: [{k: 'swpIndex', t: '5.1 Safe Work Procedure (SWP) Index'}, {k: 'ppeProgram', t: '5.2 PPE Program'}, {k: 'chemicalManagement', t: '5.3 Chemical Management'}] },
      { title: '6. Emergency Management', content: data.emergencyManagement, subs: [{k: 'emergencyResponsePlan', t: '6.1 Emergency Response Plan'}, {k: 'evacuationProcedure', t: '6.2 Evacuation Procedure'}, {k: 'emergencyContacts', t: '6.3 Emergency Contacts'}] },
      { title: '7. Incident Management', content: data.incidentManagement, subs: [{k: 'reportingFlowchart', t: '7.1 Incident Reporting Flowchart'}, {k: 'investigationProcedure', t: '7.2 Investigation Procedure'}] },
      { title: '8. Training and Competence', content: data.trainingAndCompetence, subs: [{k: 'trainingMatrix', t: '8.1 Training Matrix'}, {k: 'inductionProgram', t: '8.2 Induction Program'}] },
      { title: '9. Health Management', content: data.healthManagement, subs: [{k: 'occupationalHealthProgram', t: '9.1 Occupational Health Program'}, {k: 'fitnessForDuty', t: '9.2 Fitness For Duty'}] },
      { title: '10. Environmental Management', content: data.environmentalManagement, subs: [{k: 'environmentalControls', t: '10.1 Environmental Controls'}, {k: 'incidentResponse', t: '10.2 Incident Response'}] },
      { title: '11. Performance Monitoring', content: data.performanceMonitoring, subs: [{k: 'kpis', t: '11.1 Key Performance Indicators (KPIs)'}, {k: 'managementReview', t: '11.2 Management Review'}] },
      { title: '12. Documentation and Control', content: data.documentationControl, subs: [{k: 'documentControlProcedure', t: '12.1 Document Control Procedure'}, {k: 'recordKeeping', t: '12.2 Record Keeping'}] },
    ];
    
    for (const section of sections) {
        addSectionHeader(section.title);
        for(const sub of section.subs) {
            // @ts-ignore
            addSubSection(sub.t, section.content[sub.k]);
        }
    }

    return doc.output('datauristring');
}


/* ------------------ ENHANCED AI CALL ------------------ */

/** Enhanced single-shot generation with better validation */
async function generateFromModel(prompt: string): Promise<AiShePlanOutput> {
  let result;
  try {
    console.info('Starting SHE Plan AI generation...', {
      promptLength: prompt.length,
      temperature: CONFIG.TEMPERATURE,
      maxTokens: CONFIG.MAX_OUTPUT_TOKENS,
    });

    const generationPromise = ai.generate({
      prompt,
      output: {
        schema: AiShePlanOutputSchema,
      },
      config: {
        temperature: CONFIG.TEMPERATURE,
        maxOutputTokens: CONFIG.MAX_OUTPUT_TOKENS,
      },
    });

    result = await withTimeout(generationPromise, CONFIG.TIMEOUT_MS);
    
  } catch (error) {
    if (error instanceof SHEPlanTimeoutError) {
      throw error;
    }
    throw new SHEPlanAIError(
      `Generation failed: ${error instanceof Error ? error.message : String(error)}`,
      error instanceof Error ? error : undefined
    );
  }

  if (!result?.output) {
    throw new SHEPlanAIError('AI generation returned no output');
  }

  try {
    const validated = AiShePlanOutputSchema.parse(result.output);
    console.info('SHE Plan generation successful', {
      sections: Object.keys(validated).length,
    });
    return validated;
  } catch (validationError) {
    throw new SHEPlanValidationError(
      `Output validation failed: ${validationError instanceof Error ? validationError.message : String(validationError)}`,
      validationError instanceof Error ? validationError : undefined
    );
  }
}

/* ------------------ PUBLIC API ------------------ */

export async function generateShePlan(input: GenerateShePlanInput): Promise<GenerateShePlanOutput> {
  const startTime = Date.now();
  
  try {
    console.info('Starting SHE Plan generation process...', {
      companyName: input.companyName,
      projectName: input.projectName,
      industryType: input.industryType,
    });

    let parsedInput: GenerateShePlanInput;
    try {
      parsedInput = GenerateShePlanInputSchema.parse(input);
    } catch (validationError) {
      throw new SHEPlanValidationError(
        `Input validation failed: ${validationError instanceof Error ? validationError.message : String(validationError)}`,
        validationError instanceof Error ? validationError : undefined
      );
    }

    const guidelines = await fetchGuidelinesWithFallback();
    const prompt = constructShePlanPrompt(parsedInput, guidelines);

    const output = await retryWithBackoff(
      () => generateFromModel(prompt),
      CONFIG.RETRY_ATTEMPTS,
      CONFIG.BASE_DELAY_MS
    );

    const pdfDataUri = await createPdf(output, parsedInput);

    const duration = Date.now() - startTime;
    console.info('SHE Plan generation completed successfully', {
      duration: `${duration}ms`,
      companyName: parsedInput.companyName,
      projectName: parsedInput.projectName,
    });

    return { shePlanPdf: pdfDataUri };

  } catch (error) {
    const duration = Date.now() - startTime;
    console.error('SHE Plan generation failed', {
      duration: `${duration}ms`,
      error: error instanceof Error ? error.message : String(error),
      errorType: error instanceof SHEPlanError ? error.code : 'UNKNOWN',
    });

    if (error instanceof SHEPlanError) {
      throw error;
    }

    throw new SHEPlanError(
      `Unexpected error during SHE Plan generation: ${error instanceof Error ? error.message : String(error)}`,
      'UNEXPECTED_ERROR',
      error instanceof Error ? error : undefined
    );
  }
}

    