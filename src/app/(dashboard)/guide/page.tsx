
"use client";

import { CodeBlock } from "@/components/code-block";
import { toolCards } from "@/config/dashboard";
import { LifeBuoy } from "lucide-react";

export default function GuidePage() {
  // Filter for tools that have a guide entry. We can derive this from the existing toolCards config.
  const toolsWithGuides = toolCards.filter(tool => 
    [
      "hira-generation", 
      "method-statement-generation",
      "safe-work-procedure-generation",
      "incident-report-generation",
      "storeroom",
      "site-resource-tracking",
      "employee-training-gap-analysis",
      "vehicle-damage-analysis",
      "ppe-issuance",
      "ltir-tracker",
      "ai-consultant-wilson"
    ].includes(tool.slug)
  );

  const guideContent: Record<string, { description: string, howTo: string[], example: string }> = {
    "hira-generation": {
        description: "The HIRA Generator creates a comprehensive Hazard Identification and Risk Assessment document, compliant with the South African OHS Act 85 of 1993 and relevant SANS standards.",
        howTo: [
            "Navigate to the AI Tools and open the HIRA Generator.",
            "Fill in all required fields with accurate project and company details.",
            "For 'Scope of Work' and 'Tools & Equipment', be as descriptive as possible.",
            "Optionally, upload your company logo for branding.",
            "Click 'Generate' and wait for the AI to create your PDF document.",
        ],
        example: `
Company Name: "ProBuild Construction"
Company Logo: (upload your logo.png file)
Scope of Work: "Excavation and laying of foundation for a new single-story residential building. Includes trenching up to 1.5 meters deep."
Site Location: "123 Rhino Street, Midrand, Gauteng"
Number of Workers: "8"
Work at Heights?: (checkbox unchecked)
Tools & Equipment: "One 5-ton excavator, one plate compactor, shovels, wheelbarrows, laser level, personal protective equipment (PPE)."
`,
    },
    "method-statement-generation": {
        description: "The Method Statement Generator produces a detailed, step-by-step document compliant with the OHS Act and ISO 45001, outlining how a specific work task will be carried out safely.",
        howTo: [
            "Open the Method Statement Generator from the AI Tools menu.",
            "Enter the company, project, and site details.",
            "Provide a thorough description of the task. Be specific about the work involved.",
            "Optionally, list any known key risks or extra requirements to give the AI more context.",
            "Click 'Generate' to receive a structured PDF method statement.",
        ],
        example: `
Company Name: "Spark Electricals (Pty) Ltd"
Project Name: "Mall of Africa - Retail Unit Fit-out"
Site Location: "Shop 21, Upper Level, Mall of Africa, Midrand"
Task Description: "Installation of all electrical wiring, distribution board, and light fittings for a new retail store. Work includes running conduits, pulling cables, and connecting all final points."
Key Risks: "Working on ladders, live electrical testing, dust from drilling."
Additional Requirements: "Work must be completed outside of mall trading hours. All connections must be torque-sealed."
`,
    },
    "safe-work-procedure-generation": {
        description: "This tool generates a Safe Work Procedure (SWP) document that provides a clear, step-by-step guide on how to perform a specific task safely, enriched with AI-powered safety precautions.",
        howTo: [
            "Find and open the Safe Work Procedure Generator in the AI Tools section.",
            "Complete all fields with the relevant company, project, and task information.",
            "List the required PPE and personnel involved, separating each item with a comma.",
            "Provide emergency contact details and the location of the assembly point.",
            "Specify who prepared and approved the procedure.",
            "Choose the number of steps you want the procedure to have.",
            "Click 'Generate' to produce your PDF document.",
        ],
        example: `
Company Name: "ClearView Window Cleaners"
Project Name: "Corporate HQ Facade Cleaning"
Site Location: "101 Main Street, Cape Town"
Task Description: "High-rise window cleaning using a suspended platform (cradle)."
Required PPE: "Full-body harness, safety helmet, non-slip boots, gloves"
Personnel Involved: "Platform Operator, Safety Supervisor, Ground Crew"
Emergency Contact: "Site Foreman - 083 987 6543"
Assembly Point: "Parking Area B, next to the main entrance"
Prepared By: "Sarah Lee (H&S Officer)"
Approved By: "Tom Khumalo (Operations Manager)"
Number of Steps: "6"
`,
    },
    "incident-report-generation": {
        description: "This tool helps you quickly generate a formal, compliant incident report. It analyzes the details you provide to suggest root causes and corrective actions, formatting everything into a professional PDF.",
        howTo: [
            "Open the Incident Report Generator from the AI Tools menu.",
            "Fill in all the details about the incident, including date, time, location, and type.",
            "Write a clear, objective description of what happened in the 'Full Description' field.",
            "Describe the immediate actions that were taken right after the incident occurred.",
            "Optionally, upload any photos taken at the scene for better context.",
            "Click 'Generate' to have the AI create a comprehensive incident report document.",
        ],
        example: `
Company Name: "Logistics Pro"
Site/Location of Incident: "Loading Bay 4, Warehouse B"
Incident Date: "2024-08-15"
Incident Time: "10:30"
Reported By: "David Chen"
Type of Incident: "Near Miss"
Full Description of Incident: "While a pallet of goods was being lifted by forklift, the load shifted. One box fell from a height of approximately 2 meters, landing 1 meter away from a worker who was walking past. The box did not hit the worker."
Immediate Actions Taken: "Work was immediately halted in the area. The fallen box was removed and the area was cordoned off. A toolbox talk on load stability was conducted with the forklift operator."
Upload Photos: (optional photo of the scene)
`,
    },
    "storeroom": {
        description: "The Storeroom Management tool helps you maintain a real-time inventory of your equipment and PPE. Add items, categorize them, and track stock levels to ensure your teams are always equipped.",
        howTo: [
            "Navigate to the Storeroom from the Management Tools menu.",
            "Use the 'Add New Item' form to add equipment or PPE to your inventory.",
            "Define a name, category, initial quantity, and a low-stock threshold.",
            "Your inventory is displayed in the table below, with low-stock items highlighted.",
            "Stock levels are automatically updated when you use the 'PPE Issuance' tool.",
        ],
        example: `
Item Name: "M12 Galvanized Hex Nut"
Category: "Consumables"
Initial Quantity: "500"
Low Stock Alert: "100"
`,
    },
    "site-resource-tracking": {
        description: "The Site & Resource Tracker uses AI to analyze your site activities, available resources, and past incidents. It provides recommendations to optimize resource allocation, assess risks, and suggest preventive measures to improve overall site safety.",
        howTo: [
            "Navigate to the Management Tools and open the Site & Resource Tracker.",
            "In the 'Site Data' field, describe the current work site, including its size, location, and the main activities being performed.",
            "In the 'Resource Data' field, list the available personnel, key equipment, and materials.",
            "In the 'Accident Reports' field, paste any relevant historical accident or near-miss reports from the site.",
            "Click 'Generate' for an AI-powered analysis of your site safety.",
        ],
        example: `
Site Data: "Construction of a 3-story office block in Sandton. Currently on the second floor, focusing on concrete slab work. Total site area is 2000 sqm."
Resource Data: "Personnel: 15 general laborers, 2 supervisors, 1 crane operator, 1 safety officer. Equipment: 1 tower crane, 2 concrete mixers, scaffolding for the entire perimeter."
Accident Reports: "Near Miss Report (2024-08-10): A hammer was dropped from the second floor, landing in a restricted area. No injuries."
`,
    },
    "employee-training-gap-analysis": {
        description: "The Employee Training Tracker helps you identify gaps in your team's training. By providing a list of your employees and their completed courses, along with a list of all required training, the AI will generate a report detailing who needs what training.",
        howTo: [
            "Open the Employee Training Tracker from the Management Tools menu.",
            "In the 'Employee Records' field, paste your employee data. This can be in a CSV-like format or just a simple list. Include name, role, and completed courses for each employee.",
            "In the 'Required Training List' field, list all the training courses that are mandatory for different roles or departments.",
            "Click 'Generate' to receive a gap analysis report.",
        ],
        example: `
## Employee Records ##
John Doe, Electrician, Completed: First Aid Level 1, Working at Heights
Jane Smith, Plumber, Completed: First Aid Level 1, Confined Space Entry
Sipho Moyo, General Worker, Completed: First Aid Level 1

## Required Training List ##
All roles: First Aid Level 1, Fire Fighting
Electrician: Working at Heights, Electrical Safety
Plumber: Confined Space Entry, Water Safety
`,
    },
    "vehicle-damage-analysis": {
        description: "This tool analyzes vehicle damage and inspection reports to identify trends, common failure points, and suggest preventative maintenance strategies.",
        howTo: [
            "Open the Vehicle Damage Tracker from the Management Tools menu.",
            "Paste all relevant vehicle damage and inspection reports into the text area.",
            "Include details like vehicle ID, date of incident, type of damage, and any inspection notes.",
            "Click 'Generate' to receive an analysis of trends and preventative measures.",
        ],
        example: `
Report 1: Vehicle: NP200-01, Date: 2024-07-20, Damage: Cracked windshield. Cause: Stone chip from highway driving.
Report 2: Vehicle: HILUX-04, Date: 2024-07-22, Damage: Dent in rear tailgate. Cause: Reversed into a pole.
Report 3: Vehicle: NP200-01, Date: 2024-07-25, Inspection finding: Left front tire tread is low (3mm).
`,
    },
    "ppe-issuance": {
        description: "The PPE Issuance tool allows you to formally issue items from your storeroom to employees. This creates a digital paper trail and automatically updates your inventory levels in real-time.",
        howTo: [
            "Navigate to the PPE Issuance tool from the Management Tools menu.",
            "Select an employee from the dropdown list.",
            "Select a PPE item from the dropdown. The current stock level is shown.",
            "Click 'Issue Item' to record the transaction.",
            "The item's quantity will be decremented in the Storeroom, and a record will appear in the Issuance History.",
        ],
        example: `
1. Select Employee: "John Doe"
2. Select PPE Item: "Safety Harness (Stock: 12)"
3. Click "Issue Item"
`,
    },
    "ltir-tracker": {
        description: "This tool provides a persistent way to track your company's Lost Time Injury Rate (LTIR). Record incidents and update workforce data to maintain an accurate, ongoing safety score.",
        howTo: [
            "Open the LTIR Tracker from the Management Tools menu.",
            "To record a new incident, use the 'Add Lost Time Injury' form.",
            "To keep your total hours calculation accurate, update the 'Number of Employees' and 'Average Hours Worked' in the 'Update Workforce Data' form.",
            "The LTIR score will automatically recalculate when data changes.",
        ],
        example: `
# Add an Injury
Date: (select date)
Description: "Worker slipped on wet floor, sprained ankle."
-> Click "Add Injury"

# Update Workforce
Current Number of Employees: "155"
Average Hours Worked per Employee per Year: "2080"
-> Click "Update Data"
`,
    },
    "ai-consultant-wilson": {
        description: "'Wilson' is your AI-powered consultant specializing in South African OHS, COID, NEMA, and other related acts. Use this tool to ask questions, get explanations, and receive advice on compliance matters.",
        howTo: [
            "Navigate to the 'AI Consultant' from the main menu.",
            "Type your question directly into the chat box at the bottom.",
            "Press Enter or click the Send button to get a response.",
            "To provide Wilson with more context, you can upload a document (e.g., a policy or an incident report). Click the upload icon, select a file, and then send your message. Wilson will consider the document's content in its response.",
        ],
        example: `
# Simple Question
User: "What are the requirements for a Section 16(2) appointee under the OHS Act?"

# Question with Document Context
1. User clicks the upload button and selects a "Company_Safety_Policy.docx" file.
2. User then types and sends the message: "Based on our attached company policy, are we fully compliant with the incident reporting procedures outlined in the General Administrative Regulations?"
`,
    },
  };


  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">How-to Guide</h1>
        <p className="text-muted-foreground">
          Learn how to use the AI tools to their full potential by reviewing the sections below.
        </p>
      </div>

      <div className="space-y-6">
        {toolsWithGuides.map((tool) => {
            const content = guideContent[tool.slug];
            if (!content) return null;

            return (
                <div key={tool.slug} className="rounded-xl border bg-card text-card-foreground shadow-sm overflow-hidden">
                    <div className="p-6 flex items-center gap-4 bg-muted/30">
                        <div className="bg-primary/10 p-3 rounded-lg">
                            <tool.icon className="h-6 w-6 text-primary" />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold tracking-tight">{tool.title}</h2>
                            <p className="text-sm text-muted-foreground mt-1">{content.description}</p>
                        </div>
                    </div>

                    <div className="p-6 grid md:grid-cols-2 gap-x-8 gap-y-6">
                        <div className="space-y-3">
                            <h3 className="font-semibold text-lg">How to Use It</h3>
                            <ul className="space-y-2 text-muted-foreground text-sm list-decimal list-outside pl-5">
                                {content.howTo.map((step, i) => <li key={i} className="pl-1">{step}</li>)}
                            </ul>
                        </div>
                        <div className="space-y-3">
                            <h3 className="font-semibold text-lg">Input Example</h3>
                            <p className="text-sm text-muted-foreground">
                                Providing detailed information like this will result in a more accurate and useful document.
                            </p>
                            <CodeBlock>{content.example}</CodeBlock>
                        </div>
                    </div>
                </div>
            )
        })}
         <div className="rounded-xl border bg-card text-card-foreground shadow-sm overflow-hidden">
            <div className="p-6 flex items-center gap-4 bg-muted/30">
                <div className="bg-primary/10 p-3 rounded-lg">
                    <LifeBuoy className="h-6 w-6 text-primary" />
                </div>
                <div>
                    <h2 className="text-xl font-bold tracking-tight">Need More Help?</h2>
                    <p className="text-sm text-muted-foreground mt-1">If you have questions not covered here, feel free to reach out to our support team.</p>
                </div>
            </div>
        </div>

      </div>
    </div>
  );
}
