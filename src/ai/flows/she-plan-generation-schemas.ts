import { z } from 'zod';
import type { jsPDF } from 'jspdf';


/* ------------------ ENHANCED SCHEMAS ------------------ */

/* Input schema with improved validation */
export const GenerateShePlanInputSchema = z.object({
  companyName: z.string()
    .min(1, "Company name is required")
    .max(200, "Company name too long")
    .trim()
    .refine(name => name.length > 0, "Company name cannot be empty after trimming"),
  
  projectName: z.string()
    .min(1, "Project name is required")
    .max(300, "Project name too long")
    .trim()
    .refine(name => name.length > 0, "Project name cannot be empty after trimming"),
  
  projectLocation: z.string()
    .min(1, "Project location is required")
    .max(500, "Project location too long")
    .trim()
    .refine(location => location.length > 0, "Project location cannot be empty after trimming"),
  
  ceoName: z.string()
    .min(1, "CEO name is required")
    .max(100, "CEO name too long")
    .trim()
    .refine(name => name.length > 0, "CEO name cannot be empty after trimming"),
  
  industryType: z.string()
    .min(1, "Industry type is required")
    .max(100, "Industry type too long")
    .trim()
    .refine(type => type.length > 0, "Industry type cannot be empty after trimming"),

  // Optional fields with validation
  legalComplianceSummary: z.string().max(2000, "Legal compliance summary too long").trim().optional(),
  responsibilities: z.string().max(2000, "Responsibilities too long").trim().optional(),
  riskManagementSummary: z.string().max(2000, "Risk management summary too long").trim().optional(),
  operationalControlsSummary: z.string().max(2000, "Operational controls summary too long").trim().optional(),
  emergencyProcedures: z.string().max(2000, "Emergency procedures too long").trim().optional(),
  incidentManagementSummary: z.string().max(2000, "Incident management summary too long").trim().optional(),
  trainingSummary: z.string().max(2000, "Training summary too long").trim().optional(),
  healthManagementSummary: z.string().max(2000, "Health management summary too long").trim().optional(),
  environmentalManagementSummary: z.string().max(2000, "Environmental management summary too long").trim().optional(),
});

export type GenerateShePlanInput = z.infer<typeof GenerateShePlanInputSchema>;

/* Enhanced output schema with better validation */
export const AiShePlanOutputSchema = z.object({
  policyAndCommitment: z.object({
    policyStatement: z.string().min(50, "Policy statement too short").max(3000, "Policy statement too long"),
    managementCommitment: z.string().min(50, "Management commitment too short").max(2000, "Management commitment too long"),
  }),
  legalFramework: z.object({
    legislationRegister: z.string().min(30, "Legislation register too short").max(2000, "Legislation register too long"),
    standardsAndCodes: z.string().min(30, "Standards and codes too short").max(2000, "Standards and codes too long"),
  }),
  organizationAndResponsibilities: z.object({
    roleMatrix: z.string().min(50, "Role matrix too short").max(3000, "Role matrix too long"),
    competentPersonAppointments: z.string().min(30, "Competent person appointments too short").max(2000, "Competent person appointments too long"),
  }),
  riskManagement: z.object({
    riskAssessmentMethodology: z.string().min(50, "Risk assessment methodology too short").max(2000, "Risk assessment methodology too long"),
    riskRegisterSummary: z.string().min(50, "Risk register summary too short").max(2000, "Risk register summary too long"),
  }),
  operationalControls: z.object({
    swpIndex: z.string().min(50, "SWP index too short").max(3000, "SWP index too long"),
    ppeProgram: z.string().min(50, "PPE program too short").max(2000, "PPE program too long"),
    chemicalManagement: z.string().min(30, "Chemical management too short").max(2000, "Chemical management too long"),
  }),
  emergencyManagement: z.object({
    emergencyResponsePlan: z.string().min(50, "Emergency response plan too short").max(2000, "Emergency response plan too long"),
    evacuationProcedure: z.string().min(50, "Evacuation procedure too short").max(2000, "Evacuation procedure too long"),
    emergencyContacts: z.string().min(30, "Emergency contacts too short").max(1000, "Emergency contacts too long"),
  }),
  incidentManagement: z.object({
    reportingFlowchart: z.string().min(50, "Reporting flowchart too short").max(2000, "Reporting flowchart too long"),
    investigationProcedure: z.string().min(50, "Investigation procedure too short").max(2000, "Investigation procedure too long"),
  }),
  trainingAndCompetence: z.object({
    trainingMatrix: z.string().min(50, "Training matrix too short").max(2000, "Training matrix too long"),
    inductionProgram: z.string().min(50, "Induction program too short").max(2000, "Induction program too long"),
  }),
  healthManagement: z.object({
    occupationalHealthProgram: z.string().min(50, "Occupational health program too short").max(2000, "Occupational health program too long"),
    fitnessForDuty: z.string().min(30, "Fitness for duty too short").max(1500, "Fitness for duty too long"),
  }),
  environmentalManagement: z.object({
    environmentalControls: z.string().min(50, "Environmental controls too short").max(2000, "Environmental controls too long"),
    incidentResponse: z.string().min(50, "Environmental incident response too short").max(2000, "Environmental incident response too long"),
  }),
  performanceMonitoring: z.object({
    kpis: z.string().min(50, "KPIs too short").max(2000, "KPIs too long"),
    managementReview: z.string().min(50, "Management review too short").max(2000, "Management review too long"),
  }),
  documentationControl: z.object({
    documentControlProcedure: z.string().min(50, "Document control procedure too short").max(2000, "Document control procedure too long"),
    recordKeeping: z.string().min(50, "Record keeping too short").max(2000, "Record keeping too long"),
  }),
});

export type AiShePlanOutput = z.infer<typeof AiShePlanOutputSchema>;

/* Enhanced guidelines schema */
export const SheGuidelinesSchema = z.object({
  baseline: z.string().optional(),
  example1: z.string().optional(),
  example2: z.string().optional(),
  example3: z.string().optional(),
  additionalRequirements: z.string().optional(),
  industrySpecific: z.string().optional(),
}).passthrough();

export type SheGuidelines = z.infer<typeof SheGuidelinesSchema>;

export interface jsPDFWithAutoTable extends jsPDF {
  autoTable: (options: any) => jsPDFWithAutoTable;
}
