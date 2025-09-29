
import type { Timestamp } from "firebase/firestore";

export type UserProfile = {
  uid: string;
  email: string;
  firstName?: string;
  lastName?: string;
  displayName?: string;
  cellNumber?: string;
  photoURL?: string;
  profileComplete: boolean;
  summarizedSkills?: string;
  createdAt: Timestamp | Date;
  role: "admin" | "client";
  subscriptionStatus: "active" | "paused" | "inactive";
  companyName?: string;
  companyId?: string;
  aiToolsUsageLimit?: number;
  aiConsultantUsageLimit?: number;
  lastPaymentDate?: Timestamp | Date;
  subscriptionDueDate?: Timestamp | Date;
  lastPaymentStatus?: string;
  lastPaymentUpdate?: Timestamp | Date;
  id?: string; // compatibility convenience
};

export type NewsArticle = {
  id: string;
  title: string;
  content: string;
  imageUrl?: string;
  authorId: string;
  authorName: string;
  createdAt: Timestamp;
};

export type VehicleStatus = "Operational" | "Maintenance" | "Decommissioned";

export type Vehicle = {
  id: string;
  make: string;
  model: string;
  year: number;
  numberPlate: string;
  driver: string;
  status: VehicleStatus;
  companyId: string;
  createdAt: Timestamp;
  name: string;
};

export type DamageReport = {
  id: string;
  vehicleId: string;
  reportedBy: string;
  reportDate: Timestamp | Date;
  location: string;
  description: string;
  imageUrl?: string;
  status: "Reported" | "In Progress" | "Repaired";
  companyId: string;
};

export type PaymentRecord = {
    id: string;
    userId: string;
    amount: number;
    description: string;
    status: string;
    paymentDate: Timestamp | Date;
    payfastPaymentId: string;
};

export type ItemStatus = "Available" | "Needs Inspection" | "Under Maintenance" | "Broken (Awaiting Replacement)" | "Marked for Deletion";

export type StoreroomItem = {
  id: string;
  name: string;
  category: string;
  quantity: number;
  lowStockThreshold: number;
  status: ItemStatus;
  companyId: string;
};

export type Employee = {
  id: string;
  firstName: string;
  surname: string;
  idNumber?: string;
  role: string; // This is for 'position'
  companyId: string;
};

export type TrainingCourse = {
  id: string;
  name: string;
  validityInMonths: number;
  companyId: string;
};

export type TrainingRecord = {
    id: string;
    companyId: string;
    employeeId: string;
    courseId: string;
    completionDate: Timestamp | Date;
    expiryDate: Timestamp | Date;
    provider: string; // Training provider
    createdAt: Timestamp | Date;
};
