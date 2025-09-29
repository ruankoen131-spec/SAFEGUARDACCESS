'use server';

/**
 * @fileOverview Manages persistent LTIR data for companies in Firestore.
 */

import { z } from 'zod';
import { db } from '@/lib/firebase';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  arrayUnion,
  serverTimestamp,
  collection,
} from 'firebase/firestore';
import {
  IncidentSchema,
  Incident,
  LtirDataSchema,
  LtirData,
  GetLtirDataInputSchema,
  GetLtirDataInput,
  AddInjuryInputSchema,
  AddInjuryInput,
  UpdateWorkforceInputSchema,
  UpdateWorkforceInput,
  convertToLtirData,
} from './ltir-schemas';

// -------------------------------
// CORE FUNCTIONS
// -------------------------------

/**
 * Retrieves or creates an LTIR data record for a company.
 * The document ID in 'ltirRecords' collection is the companyId.
 */
export async function getLtirDataForCompany(
  input: GetLtirDataInput
): Promise<LtirData> {
  const { companyId, companyName } = GetLtirDataInputSchema.parse(input);
  const docRef = doc(db, 'ltirRecords', companyId);
  const docSnap = await getDoc(docRef);

  if (docSnap.exists()) {
    return convertToLtirData(docSnap.data());
  }

  // Initialize new LTIR record if it doesn’t exist
  const newRecord: Omit<LtirData, 'updatedAt'> & { updatedAt: any } = {
    companyId,
    companyName,
    totalLostTimeInjuries: 0,
    totalHoursWorked: 200000, // Default baseline
    employeeCount: 100, // Default
    hoursPerEmployeePerYear: 2000, // Default (~40h/week * 50 weeks)
    incidentHistory: [],
    updatedAt: serverTimestamp(),
  };

  await setDoc(docRef, newRecord);

  // Return schema-valid object with client-side updatedAt
  return {
    ...newRecord,
    updatedAt: new Date(),
  } as LtirData;
}

/**
 * Adds a new lost-time injury to a company's record.
 */
export async function addLostTimeInjury(
  input: AddInjuryInput
): Promise<LtirData> {
  const { companyId, date, description } = AddInjuryInputSchema.parse(input);
  const docRef = doc(db, 'ltirRecords', companyId);
  const docSnap = await getDoc(docRef);

  if (!docSnap.exists()) {
    throw new Error('LTIR record not found for this company. Please initialize it first.');
  }

  const currentData = docSnap.data();
  const newTotalInjuries = currentData.totalLostTimeInjuries + 1;
  const newIncident = {
    id: doc(collection(db, 'idGenerator')).id,
    date,
    description,
  };

  await updateDoc(docRef, {
    totalLostTimeInjuries: newTotalInjuries,
    incidentHistory: arrayUnion(newIncident),
    updatedAt: serverTimestamp(),
  });

  const updatedDoc = await getDoc(docRef);
  return convertToLtirData(updatedDoc.data());
}

/**
 * Updates the workforce numbers and recalculates total hours worked.
 */
export async function updateWorkforceData(
  input: UpdateWorkforceInput
): Promise<LtirData> {
  const { companyId, employeeCount, hoursPerEmployeePerYear } =
    UpdateWorkforceInputSchema.parse(input);

  const docRef = doc(db, 'ltirRecords', companyId);
  const docSnap = await getDoc(docRef);

  if (!docSnap.exists()) {
    throw new Error('LTIR record not found for this company.');
  }

  const totalHoursWorked = employeeCount * hoursPerEmployeePerYear;

  await updateDoc(docRef, {
    employeeCount,
    hoursPerEmployeePerYear,
    totalHoursWorked,
    updatedAt: serverTimestamp(),
  });

  const updatedDoc = await getDoc(docRef);
  return convertToLtirData(updatedDoc.data());
}
