
'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useUserProfileStore } from '../../providers';
import { getLtirDataForCompany, addLostTimeInjury, updateWorkforceData, type LtirData } from '@/ai/flows/ltir-management';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { AlertCircle, PlusCircle, UserCog, Building } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';

// Zod Schemas for form validation
const addInjurySchema = z.object({
  date: z.string().min(1, 'Date is required'),
  description: z.string().min(1, 'Description is required'),
});

const updateWorkforceSchema = z.object({
    employeeCount: z.coerce.number().int().min(1, 'Must be at least 1'),
    hoursPerEmployeePerYear: z.coerce.number().int().min(1, 'Must be at least 1'),
});

const LtirDisplay = ({ ltir, totalHours }: { ltir: number; totalHours: number }) => {
  const getLtirColor = () => {
    if (ltir === 0) return "text-primary";
    if (ltir <= 2.0) return "text-yellow-500";
    return "text-destructive";
  };

  return (
    <Card className="w-full">
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle>Current LTIR Score</CardTitle>
        <AlertCircle className={cn('h-6 w-6', getLtirColor())} />
      </CardHeader>
      <CardContent>
        <div className={cn("text-7xl font-bold tracking-tighter", getLtirColor())}>
          {ltir.toFixed(3)}
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          Calculated based on {totalHours.toLocaleString()} total hours worked.
        </p>
      </CardContent>
    </Card>
  );
};

const AddInjuryForm = ({ companyId, onUpdate }: { companyId: string, onUpdate: (data: LtirData) => void }) => {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const form = useForm({
    resolver: zodResolver(addInjurySchema),
    defaultValues: { date: new Date().toISOString().split('T')[0], description: '' },
  });

  const onSubmit = async (values: z.infer<typeof addInjurySchema>) => {
    setIsSubmitting(true);
    try {
      const updatedData = await addLostTimeInjury({ ...values, companyId });
      toast({ title: 'Success', description: 'New lost time injury has been recorded.' });
      form.reset({ date: new Date().toISOString().split('T')[0], description: '' });
      onUpdate(updatedData);
    } catch (error) {
      toast({ variant: 'destructive', title: 'Error', description: (error as Error).message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><PlusCircle /> Add Lost Time Injury</CardTitle>
        <CardDescription>Record a new incident that resulted in lost work time.</CardDescription>
      </CardHeader>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <CardContent className="space-y-4">
            <FormField
              control={form.control}
              name="date"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Date of Incident</FormLabel>
                  <FormControl><Input type="date" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Brief Description</FormLabel>
                  <FormControl><Input placeholder="e.g., Sprained ankle from slip" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
          <CardFooter>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Adding...' : 'Add Injury'}
            </Button>
          </CardFooter>
        </form>
      </Form>
    </Card>
  );
};

const UpdateWorkforceForm = ({ ltirData, onUpdate }: { ltirData: LtirData, onUpdate: (data: LtirData) => void }) => {
    const { toast } = useToast();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const form = useForm<z.infer<typeof updateWorkforceSchema>>({
      resolver: zodResolver(updateWorkforceSchema),
      defaultValues: {
        employeeCount: ltirData.employeeCount,
        hoursPerEmployeePerYear: ltirData.hoursPerEmployeePerYear,
      },
    });
  
    useEffect(() => {
        form.reset({
            employeeCount: ltirData.employeeCount,
            hoursPerEmployeePerYear: ltirData.hoursPerEmployeePerYear,
        });
    }, [ltirData, form]);

    const onSubmit = async (values: z.infer<typeof updateWorkforceSchema>) => {
      setIsSubmitting(true);
      try {
        const updatedData = await updateWorkforceData({ ...values, companyId: ltirData.companyId });
        toast({ title: 'Success', description: 'Workforce data has been updated.' });
        onUpdate(updatedData);
      } catch (error) {
        toast({ variant: 'destructive', title: 'Error', description: (error as Error).message });
      } finally {
        setIsSubmitting(false);
      }
    };
  
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><UserCog /> Update Workforce Data</CardTitle>
          <CardDescription>Keep your total hours worked accurate by updating these figures annually or as they change.</CardDescription>
        </CardHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)}>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="employeeCount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Current Number of Employees</FormLabel>
                    <FormControl><Input type="number" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="hoursPerEmployeePerYear"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Average Hours Worked per Employee per Year</FormLabel>
                    <FormControl><Input type="number" {...field} /></FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
            <CardFooter>
              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Updating...' : 'Update Data'}
              </Button>
            </CardFooter>
          </form>
        </Form>
      </Card>
    );
};

const InjuryHistory = ({ incidents }: { incidents: LtirData['incidentHistory'] }) => (
  <Card>
    <CardHeader>
      <CardTitle>Incident History</CardTitle>
      <CardDescription>A log of all recorded lost time injuries.</CardDescription>
    </CardHeader>
    <CardContent>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Description</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {incidents.length > 0 ? (
            [...incidents].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map(incident => (
              <TableRow key={incident.id}>
                <TableCell>{format(new Date(incident.date), 'PPP')}</TableCell>
                <TableCell>{incident.description}</TableCell>
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell colSpan={2} className="text-center">No incidents recorded. Great job!</TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </CardContent>
  </Card>
);

const CompanyLtirCard = ({ initialData }: { initialData: LtirData }) => {
    const [ltirData, setLtirData] = useState<LtirData>(initialData);
    const [ltir, setLtir] = useState(0);
  
    useEffect(() => {
        setLtirData(initialData);
    }, [initialData]);

    useEffect(() => {
      if (ltirData && ltirData.totalHoursWorked > 0) {
        const calculatedLtir = (ltirData.totalLostTimeInjuries / ltirData.totalHoursWorked) * 200000;
        setLtir(calculatedLtir);
      } else {
        setLtir(0);
      }
    }, [ltirData]);
    
    const handleDataUpdate = (data: LtirData) => {
      setLtirData(data);
    };
  
    return (
        <Card className="w-full bg-muted/20">
            <CardHeader>
                <CardTitle className="flex items-center gap-2 text-xl"><Building /> {ltirData.companyName}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-8">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    <div className="lg:col-span-1 flex flex-col gap-8">
                        <LtirDisplay ltir={ltir} totalHours={ltirData.totalHoursWorked}/>
                        <UpdateWorkforceForm ltirData={ltirData} onUpdate={handleDataUpdate} />
                    </div>
                    <div className="lg:col-span-2 flex flex-col gap-8">
                        <AddInjuryForm companyId={ltirData.companyId} onUpdate={handleDataUpdate} />
                        <InjuryHistory incidents={ltirData.incidentHistory} />
                    </div>
                </div>
            </CardContent>
        </Card>
    );
};

export default function LtirTrackerPage() {
  const { profile } = useUserProfileStore();
  const [allLtirData, setAllLtirData] = useState<LtirData[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    setLoading(true);

    let dataQuery;
    if (profile.role === 'admin') {
      // Admin: Fetch all LTIR records
      dataQuery = query(collection(db, 'ltirRecords'));
    } else if (profile.companyId && profile.companyName) {
      // Client: Fetch only their own company's data
      dataQuery = query(collection(db, 'ltirRecords'), where('companyId', '==', profile.companyId));
    } else {
      setLoading(false);
      return; // No query to run if user has no companyId
    }

    const unsubscribe = onSnapshot(dataQuery, async (snapshot) => {
        const dataPromises = snapshot.docs.map(doc => 
            getLtirDataForCompany({ 
                companyId: doc.data().companyId, 
                companyName: doc.data().companyName 
            })
        );
        const results = await Promise.all(dataPromises);
        setAllLtirData(results);
        setLoading(false);
    }, (error) => {
        console.error('Failed to fetch LTIR data', error);
        setLoading(false);
    });

    return () => unsubscribe();
  }, [profile]);


  if (loading) {
    return (
        <div className="space-y-4">
            <Skeleton className="h-10 w-1/3" />
            <Skeleton className="h-8 w-2/3" />
            <div className="space-y-8 mt-4">
                <Skeleton className="h-96 w-full" />
                <Skeleton className="h-96 w-full" />
            </div>
        </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">LTIR Tracker</h1>
        <p className="text-muted-foreground">
          {profile?.role === 'admin' 
            ? "Oversee all client companies' Lost Time Injury Rates."
            : `Persistently track your company's Lost Time Injury Rate.`
          }
        </p>
      </div>

      {allLtirData.length > 0 ? (
        <div className="space-y-8">
          {allLtirData.map(data => (
            <CompanyLtirCard key={data.companyId} initialData={data} />
          ))}
        </div>
      ) : (
        <p>No LTIR data found. For clients, ensure your profile is complete. For admins, ensure client data exists.</p>
      )}
    </div>
  );
}
