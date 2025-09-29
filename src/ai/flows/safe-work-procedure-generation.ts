
'use server';

/**
 * Safe Work Procedure (SWP) Generator
 *
 * Hybrid model: Uses deterministic logic for structure and AI for specific safety details.
 * Produces schema-compliant, predictable results enriched with AI-generated precautions.
 */

import { z } from 'zod';
import { getGuidelines } from '@/ai/tools';
import { ai } from '@/ai/genkit';
import type { jsPDF } from 'jspdf';
import { 
    GenerateSwpInputSchema, 
    GenerateSwpOutputSchema, 
    SwpDataSchema,
    type GenerateSwpInput, 
    type GenerateSwpOutput,
    type SwpData
} from './safe-work-procedure-schemas';


// -----------------------------
// Utility: Fetch Guidelines
// -----------------------------
async function fetchGuidelines() {
  try {
    const g = await getGuidelines({ toolId: 'swp' });
    return {
      baseline: typeof g?.baseline === 'string' ? g.baseline : 'Follow baseline SWP principles.',
      template: typeof g?.template === 'string' ? g.template : 'Use ISO 45001 and company-specific structure.',
      emergency: typeof g?.emergencyProcedures === 'string' ? g.emergencyProcedures : 'Evacuate to assembly point.',
      authorization:
        typeof g?.authorizationRequirements === 'string'
          ? g.authorizationRequirements
          : 'All work must be signed off by a supervisor.',
    };
  } catch {
    return {
      baseline: 'Follow baseline SWP principles.',
      template: 'Use ISO 45001 and company-specific structure.',
      emergency: 'Evacuate to assembly point.',
      authorization: 'All work must be signed off by a supervisor.',
    };
  }
}

// -----------------------------
// Utility: Generate Steps with AI
// -----------------------------
async function generateSteps(taskDescription: string, ppe: string[], stepsCount: number, templateHint: string) {
  const baseActions = [
    `Prepare work area for ${taskDescription}. Conduct toolbox talk.`,
    'Identify hazards and set up necessary controls, signage, and permits.',
    `Perform the task as per safe method statement and ${templateHint}.`,
    'Complete task, inspect work area, and secure the site.',
  ];

  // Add more generic steps if requested
  for (let i = baseActions.length + 1; i <= stepsCount; i++) {
    baseActions.push(`Additional task step ${i - baseActions.length} for ${taskDescription}.`);
  }

  const stepPromises = baseActions.slice(0, stepsCount).map(async (action, index) => {
    const aiPrompt = `For the task of "${taskDescription}", what is a critical, concise safety precaution during this action: "${action}"?`;
    const { text } = await ai.generate({
      prompt: aiPrompt,
      config: { temperature: 0.2 },
    });
    
    // Fallback if AI fails to respond
    let safetyPrecaution = text() || 'Follow general safety practices and supervisor instructions.';

    // Add PPE check for the first step
    if (index === 0) {
      safetyPrecaution = `Ensure all personnel wear required PPE: ${ppe.join(', ')}. ${safetyPrecaution}`;
    }

    return {
      stepNumber: index + 1,
      action: action,
      safetyPrecaution: safetyPrecaution.trim(),
    };
  });

  return Promise.all(stepPromises);
}

// -----------------------------
// PDF Generation
// -----------------------------
interface jsPDFWithAutoTable extends jsPDF {
  autoTable: (options: any) => jsPDFWithAutoTable;
}

async function createPdf(data: SwpData): Promise<string> {
    const { jsPDF } = await import('jspdf');
    const { default: autoTable } = await import('jspdf-autotable');
    
    const doc = new jsPDF() as jsPDFWithAutoTable;
    let y = 15;

    // Header
    doc.setFontSize(18);
    doc.setFont(undefined, 'bold');
    doc.text(data.header.title, doc.internal.pageSize.width / 2, y, { align: 'center' });
    y += 10;

    // Document Details
    autoTable(doc, {
        startY: y,
        theme: 'grid',
        body: [
            ['Company:', data.header.companyName],
            ['Project:', data.header.projectName],
            ['Location:', data.header.siteLocation],
            ['Date:', data.header.date],
            ['Version:', data.header.version],
        ],
        styles: { fontSize: 10 },
        columnStyles: { 0: { fontStyle: 'bold', cellWidth: 40 } },
    });
    y = (doc as any).lastAutoTable.finalY + 10;

    // Personnel and PPE
    autoTable(doc, {
      startY: y,
      theme: 'grid',
      body: [
          ['Personnel Involved:', data.procedure.personnel.join(', ')],
          ['Required PPE:', data.procedure.requiredPpe.join(', ')],
      ],
      styles: { fontSize: 10 },
      columnStyles: { 0: { fontStyle: 'bold', cellWidth: 40 } },
    });
    y = (doc as any).lastAutoTable.finalY + 10;

    // Steps Table
    doc.setFontSize(12);
    doc.setFont(undefined, 'bold');
    doc.text('Procedure Steps', 14, y);
    y += 6;

    const head = [['#', 'Action', 'Safety Precaution']];
    const body = data.procedure.steps.map(step => [
        step.stepNumber,
        step.action,
        step.safetyPrecaution
    ]);

    autoTable(doc, {
        startY: y,
        head: head,
        body: body,
        theme: 'grid',
        styles: { fontSize: 9, cellPadding: 2 },
        headStyles: { fillColor: [41, 128, 185], textColor: 255, fontStyle: 'bold' },
        columnStyles: {
            0: { cellWidth: 8 },
            1: { cellWidth: 'auto' },
            2: { cellWidth: 'auto' },
        },
    });
    y = (doc as any).lastAutoTable.finalY + 10;
    
    // Emergency Info
    if (y > doc.internal.pageSize.height - 40) doc.addPage();
    doc.setFontSize(12);
    doc.setFont(undefined, 'bold');
    doc.text('Emergency Information', 14, y);
    y+= 6;
    autoTable(doc, {
      startY: y,
      theme: 'grid',
      body: [
          ['Emergency Contact:', data.emergency.emergencyContact],
          ['Assembly Point:', data.emergency.assemblyPoint],
      ],
      styles: { fontSize: 10 },
      columnStyles: { 0: { fontStyle: 'bold', cellWidth: 40 } },
    });
    y = (doc as any).lastAutoTable.finalY + 15;


    // Authorization
    if (y > doc.internal.pageSize.height - 40) doc.addPage();
    doc.setFontSize(12);
    doc.setFont(undefined, 'bold');
    doc.text('Authorization', 14, y);
    y+= 6;
    autoTable(doc, {
        startY: y,
        head: [['Prepared By', 'Approved By']],
        body: [[data.authorization.preparedBy, data.authorization.approvedBy]],
        theme: 'grid',
        styles: { fontSize: 10 },
    });

    return doc.output('datauristring');
}

// -----------------------------
// Main Function
// -----------------------------
export async function generateSafeWorkProcedure(input: GenerateSwpInput): Promise<GenerateSwpOutput> {
  const parsedInput = GenerateSwpInputSchema.parse(input);
  const guidelines = await fetchGuidelines();

  const dateStr = new Date().toISOString().split('T')[0];
  const version = '1.0';

  const steps = await generateSteps(parsedInput.taskDescription, parsedInput.requiredPpe, parsedInput.stepsCount, guidelines.template);

  const outputData: SwpData = {
    header: {
      title: `Safe Work Procedure — ${parsedInput.taskDescription}`,
      companyName: parsedInput.companyName,
      projectName: parsedInput.projectName,
      siteLocation: parsedInput.siteLocation,
      version,
      date: dateStr,
    },
    procedure: {
      taskDescription: parsedInput.taskDescription,
      personnel: parsedInput.personnel,
      requiredPpe: parsedInput.requiredPpe,
      steps,
    },
    emergency: {
      emergencyContact: parsedInput.emergencyContact,
      assemblyPoint: parsedInput.assemblyPoint,
    },
    authorization: {
      preparedBy: parsedInput.preparedBy,
      approvedBy: parsedInput.approvedBy,
    },
  };

  const validatedOutput = SwpDataSchema.parse(outputData);
  const pdfDataUri = await createPdf(validatedOutput);

  return { swpDocument: pdfDataUri };
}
