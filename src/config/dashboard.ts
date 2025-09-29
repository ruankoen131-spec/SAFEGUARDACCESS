
import type { LucideIcon } from "lucide-react";
import {
  LayoutGrid,
  FileText,
  BrainCircuit,
  CreditCard,
  UserCog,
  ShieldQuestion,
  Wrench,
  Users,
  Truck,
  HardHat,
  HeartPulse,
  PenSquare,
  FilePlus,
  ClipboardList,
  Building,
  LifeBuoy,
  BookUser,
  FileBox,
  Newspaper,
  Warehouse,
  KanbanSquare,
} from "lucide-react";

export type NavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  label?: string;
  disabled?: boolean;
  role?: "admin" | "client";
  items?: NavItem[];
};

export const navItems: NavItem[] = [
  {
    title: "Dashboard",
    href: "/dashboard",
    icon: LayoutGrid,
  },
  {
    title: "Document Library",
    href: "/documents",
    icon: FileBox,
  },
  {
    title: "Generated Documents",
    href: "/generated-documents",
    icon: FileText,
  },
  {
    title: "AI Tools",
    href: "/tools",
    icon: BrainCircuit,
    items: [
      {
        title: "HIRA Generator",
        href: "/tools/hira-generation",
        icon: ClipboardList,
      },
      {
        title: "Method Statement",
        href: "/tools/method-statement-generation",
        icon: PenSquare,
      },
      {
        title: "Safe Work Procedure",
        href: "/tools/safe-work-procedure-generation",
        icon: ClipboardList,
      },
      {
        title: "SHE Plan Generator",
        href: "/tools/she-plan-generation",
        icon: FilePlus,
      },
      {
        title: "Incident Report",
        href: "/tools/incident-report-generation",
        icon: FileText,
      },
    ],
  },
  {
    title: "Management Tools",
    href: "#",
    icon: Wrench,
    items: [
      {
        title: "Resource Tracker",
        href: "/tools/resource-tracker",
        icon: KanbanSquare,
      },
      {
        title: "Storeroom",
        href: "/tools/storeroom",
        icon: Warehouse,
      },
      {
        title: "PPE Issuance",
        href: "/tools/ppe-issuance",
        icon: HardHat,
      },
      {
        title: "Employee Training",
        href: "/tools/employee-training-tracker",
        icon: Users,
      },
      {
        title: "Vehicle Tracker",
        href: "/tools/vehicle-tracker",
        icon: Truck,
      },
      {
        title: "LTIR Tracker",
        href: "/tools/ltir-tracker",
        icon: HeartPulse,
      },
    ],
  },
  {
    title: "AI Consultant",
    href: "/tools/ai-consultant-wilson",
    icon: ShieldQuestion,
  },
  {
    title: "News",
    href: "/news",
    icon: Newspaper,
  },
  {
    title: "How-to Guide",
    href: "/guide",
    icon: LifeBuoy,
  },
  {
    title: "Billing",
    href: "/billing",
    icon: CreditCard,
  },
  {
    title: "Profile",
    href: "/profile-setup",
    icon: BookUser,
  },
  {
    title: "Admin",
    href: "/admin",
    icon: UserCog,
    role: "admin",
  },
];

export type ToolCardItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  description: string;
  slug: string;
  interfaceType?: "form" | "chat" | "page";
  inputs?: {
    name: string;
    label: string;
    type: "text" | "textarea" | "file" | "checkbox" | "number" | "select";
    placeholder?: string;
    required?: boolean;
    accept?: string;
    options?: string[];
  }[];
  flow?: string;
  pdfFlow?: string;
  outputs?: string[];
};

export const toolCards: ToolCardItem[] = [
  {
    title: "HIRA Generator",
    href: "/tools/hira-generation",
    icon: ClipboardList,
    description: "Generate Hazard Identification and Risk Assessments.",
    slug: "hira-generation",
    interfaceType: "form",
    inputs: [
      { name: "companyName", label: "Company Name", type: "text", placeholder: "e.g., ACME Inc.", required: true },
      { name: "companyLogo", label: "Company Logo", type: "file", accept: "image/png, image/jpeg" },
      { name: "scopeOfWork", label: "Scope of Work", type: "textarea", placeholder: "e.g., Installation of new roofing materials...", required: true },
      { name: "site", label: "Site Location", type: "text", placeholder: "e.g., 123 Main St, Anytown", required: true },
      { name: "workers", label: "Number of Workers", type: "number", placeholder: "e.g., 5", required: true },
      { name: "atHeights", label: "Work at Heights?", type: "checkbox" },
      { name: "tools", label: "Tools & Equipment", type: "textarea", placeholder: "e.g., Scaffolding, drills, harnesses...", required: true },
    ],
    flow: "generateHira",
    outputs: ["hiraDocument"],
  },
  {
    title: "AI Consultant (Wilson)",
    href: "/tools/ai-consultant-wilson",
    icon: ShieldQuestion,
    description: "Consult with Wilson on South African OHS and related acts.",
    slug: "ai-consultant-wilson",
    interfaceType: "chat",
    inputs: [
      { name: "query", label: "Your Query", type: "textarea", placeholder: "Ask Wilson about South African OHS, COID, NEMA acts...", required: true },
      { name: "uploadedDocument", label: "Fine-tune with Document (Optional)", type: "file", accept: ".doc,.docx" },
    ],
    flow: "aiConsultantWilson",
    outputs: ["advice"],
  },
  {
    title: "Storeroom Management",
    href: "/tools/storeroom",
    icon: Warehouse,
    description: "Manage and track your PPE and equipment inventory.",
    slug: "storeroom",
    interfaceType: "page",
  },
   {
    title: "PPE Issuance",
    href: "/tools/ppe-issuance",
    icon: HardHat,
    description: "Issue PPE to employees and automatically track stock.",
    slug: "ppe-issuance",
    interfaceType: "page",
  },
   {
    title: "Resource Tracker",
    href: "/tools/resource-tracker",
    icon: KanbanSquare,
    description: "Visually track and allocate site resources in real-time.",
    slug: "resource-tracker",
    interfaceType: "page",
  },
  {
    title: "Employee Training Tracker",
    href: "/tools/employee-training-tracker",
    icon: Users,
    description: "Track compliance and manage renewals for employee training.",
    slug: "employee-training-tracker",
    interfaceType: "page",
  },
  {
    title: "Vehicle Tracker",
    href: "/tools/vehicle-tracker",
    icon: Truck,
    description: "Manage your vehicle fleet and track damage reports interactively.",
    slug: "vehicle-tracker",
    interfaceType: "page",
  },
  {
    title: "LTIR Tracker",
    href: "/tools/ltir-tracker",
    icon: HeartPulse,
    description: "Persistently track your company's LTIR score over time.",
    slug: "ltir-tracker",
    interfaceType: "page",
  },
  {
    title: "SHE Plan Generator",
    href: "/tools/she-plan-generation",
    icon: FilePlus,
    description: "Generate comprehensive SHE plans for your projects.",
    slug: "she-plan-generation",
    interfaceType: "form",
    inputs: [
      { name: "companyName", label: "Company Name", type: "text", placeholder: "e.g., ACME Construction", required: true },
      { name: "projectName", label: "Project Name", type: "text", placeholder: "e.g., Skyline Tower", required: true },
      { name: "projectLocation", label: "Project Location", type: "text", placeholder: "e.g., 123 Main St, Sandton", required: true },
      { name: "ceoName", label: "CEO / 16.1 Appointee", type: "text", placeholder: "e.g., John Doe", required: true },
      { name: "industryType", label: "Industry Type", type: "text", placeholder: "e.g., High-Rise Construction", required: true },
    ],
    flow: "generateShePlan",
    outputs: ["shePlanPdf"],
  },
  {
    title: "Method Statement Generator",
    href: "/tools/method-statement-generation",
    icon: PenSquare,
    description: "Generate detailed method statements for various tasks.",
    slug: "method-statement-generation",
    interfaceType: "form",
    inputs: [
      { name: "companyName", label: "Company Name", type: "text", placeholder: "e.g., Your Company Ltd.", required: true },
      { name: "projectName", label: "Project Name", type: "text", placeholder: "e.g., New Warehouse Construction", required: true },
      { name: "siteLocation", label: "Site Location", type: "text", placeholder: "e.g., 123 Industrial Rd, Johannesburg", required: true },
      { name: "taskDescription", label: "Task Description", type: "textarea", placeholder: "e.g., Installation of structural steel framework...", required: true },
      { name: "keyRisks", label: "Key Risks (Optional)", type: "textarea", placeholder: "e.g., Working at heights, heavy lifting, welding fumes" },
      { name: "additionalRequirements", label: "Additional Requirements (Optional)", type: "textarea", placeholder: "e.g., All personnel must have valid working at heights certification." },
    ],
    flow: "generateMethodStatement",
    outputs: ["methodStatementPdf"],
  },
  {
    title: "Safe Work Procedure Generator",
    href: "/tools/safe-work-procedure-generation",
    icon: ClipboardList,
    description: "Create safe work procedures tailored to your job tasks.",
    slug: "safe-work-procedure-generation",
    interfaceType: "form",
    inputs: [
      { name: "companyName", label: "Company Name", type: "text", placeholder: "e.g., ACME Construction", required: true },
      { name: "projectName", label: "Project Name", type: "text", placeholder: "e.g., Site A Renovations", required: true },
      { name: "siteLocation", label: "Site Location", type: "text", placeholder: "e.g., 123 Main St, Johannesburg", required: true },
      { name: "taskDescription", label: "Task Description", type: "textarea", placeholder: "e.g., Welding of steel beams on level 2", required: true },
      { name: "requiredPpe", label: "Required PPE (comma-separated)", type: "textarea", placeholder: "e.g., Hard hat, Safety glasses, Welding mask", required: true },
      { name: "personnel", label: "Personnel Involved (comma-separated)", type: "textarea", placeholder: "e.g., Supervisor, Certified Welder, Fire Watcher", required: true },
      { name: "emergencyContact", label: "Emergency Contact", type: "text", placeholder: "e.g., Site Manager - 082 123 4567", required: true },
      { name: "assemblyPoint", label: "Emergency Assembly Point", type: "text", placeholder: "e.g., Main site entrance gate", required: true },
      { name: "preparedBy", label: "Prepared By", type: "text", placeholder: "e.g., John Doe (Safety Officer)", required: true },
      { name: "approvedBy", label: "Approved By", type: "text", placeholder: "e.g., Jane Smith (Site Manager)", required: true },
      { name: "stepsCount", label: "Number of Steps", type: "number", placeholder: "4", required: true },
    ],
    flow: "generateSafeWorkProcedure",
    outputs: ["swpDocument"],
  },
  {
    title: "Incident Report Generator",
    href: "/tools/incident-report-generation",
    icon: FileText,
    description: "Generate detailed incident and accident reports.",
    slug: "incident-report-generation",
    interfaceType: "form",
    inputs: [
        { name: "companyName", label: "Company Name", type: "text", placeholder: "Your Company Name", required: true },
        { name: "siteLocation", label: "Site/Location of Incident", type: "text", placeholder: "e.g., Workshop Area 2", required: true },
        { name: "incidentDate", label: "Incident Date", type: "text", placeholder: "YYYY-MM-DD", required: true },
        { name: "incidentTime", label: "Incident Time", type: "text", placeholder: "HH:MM (24h)", required: true },
        { name: "reportedBy", label: "Reported By", type: "text", placeholder: "Your Full Name", required: true },
        {
            name: "incidentType",
            label: "Type of Incident",
            type: "select",
            options: ['Injury', 'Near Miss', 'Property Damage', 'Theft', 'Environmental'],
            required: true,
        },
        { name: "incidentDescription", label: "Full Description of Incident", type: "textarea", placeholder: "Describe what happened in detail...", required: true },
        { name: "immediateActions", label: "Immediate Actions Taken", type: "textarea", placeholder: "e.g., First aid administered, area secured...", required: true },
        { name: "photoDataUris", label: "Upload Photos (Optional)", type: "file", accept: "image/*" },
    ],
    flow: "generateIncidentReport",
    outputs: ["incidentReportPdf"],
  },
];
