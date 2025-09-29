'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogClose,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';
import { useUserProfileStore } from '../../providers';
import { db } from '@/lib/firebase';
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  where,
  doc,
  deleteDoc,
  serverTimestamp,
  Timestamp,
  getDocs,
  writeBatch,
} from 'firebase/firestore';
import type {
  Employee,
  TrainingCourse,
  TrainingRecord,
} from '@/lib/types';
import { Users, BookCheck, PlusCircle, Trash2, CalendarClock } from 'lucide-react';
import { useForm, SubmitHandler } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { add, format, differenceInDays } from 'date-fns';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';

// --- Zod Schemas ---

const employeeSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  surname: z.string().min(1, 'Surname is required'),
  idNumber: z.string().optional(),
  role: z.string().min(1, 'Position is required'),
});

const trainingRecordSchema = z.object({
  courseId: z.string().min(1, 'Course is required'),
  completionDate: z
    .string()
    .refine((val) => !isNaN(Date.parse(val)), { message: 'Invalid date' }),
  provider: z.string().min(1, 'Training provider is required'),
});

// --- Sub-components for Managing Data ---

function ManageCourses({ companyId }: { companyId: string }) {
  const { toast } = useToast();
  const [courses, setCourses] = useState<TrainingCourse[]>([]);
  const [courseName, setCourseName] = useState('');
  const [validity, setValidity] = useState<number | ''>('');
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!isOpen || !companyId) return;
    const q = query(
      collection(db, 'trainingCourses'),
      where('companyId', '==', companyId)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setCourses(
        snapshot.docs.map(
          (doc) => ({ id: doc.id, ...doc.data() } as TrainingCourse)
        )
      );
    });
    return () => unsubscribe();
  }, [companyId, isOpen]);

  const handleAddCourse = async () => {
    if (!courseName.trim() || validity === '' || validity <= 0) {
      toast({
        variant: 'destructive',
        title: 'Missing fields',
        description:
          'Please provide a valid course name and validity period.',
      });
      return;
    }
    await addDoc(collection(db, 'trainingCourses'), {
      companyId,
      name: courseName,
      validityInMonths: validity,
    });
    toast({ title: 'Success', description: `${courseName} has been added.` });
    setCourseName('');
    setValidity('');
  };

  const handleDeleteCourse = async (courseId: string) => {
    if (
      window.confirm(
        'Are you sure you want to delete this course? This will remove all related training records.'
      )
    ) {
      await deleteDoc(doc(db, 'trainingCourses', courseId));
      toast({ title: 'Course Deleted' });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <BookCheck className="mr-2 h-4 w-4" /> Manage Courses
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>Manage Training Courses</DialogTitle>
          <DialogDescription>
            Define the required training courses and their certification
            validity periods.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <h4 className="font-medium">Add New Course</h4>
            <div className="flex items-center gap-2">
              <Input
                placeholder="Course Name"
                value={courseName}
                onChange={(e) => setCourseName(e.target.value)}
              />
              <Input
                type="number"
                placeholder="Validity (Months)"
                value={validity}
                onChange={(e) => setValidity(Number(e.target.value))}
              />
              <Button onClick={handleAddCourse} size="icon">
                <PlusCircle className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <div className="space-y-2">
            <h4 className="font-medium">Current Courses</h4>
            <div className="max-h-64 overflow-y-auto space-y-2 pr-2">
              {courses.length > 0 ? (
                courses.map((course) => (
                  <div
                    key={course.id}
                    className="flex justify-between items-center bg-muted p-2 rounded-md"
                  >
                    <div>
                      <p className="font-semibold">{course.name}</p>
                      <p className="text-sm text-muted-foreground">
                        Expires in {course.validityInMonths} months
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDeleteCourse(course.id)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No courses defined yet.
                </p>
              )}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button onClick={() => setIsOpen(false)}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AddEmployeeDialog({ companyId }: { companyId: string }) {
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const form = useForm<z.infer<typeof employeeSchema>>({
    resolver: zodResolver(employeeSchema),
    defaultValues: { firstName: '', surname: '', idNumber: '', role: '' },
  });

  const onSubmit: SubmitHandler<z.infer<typeof employeeSchema>> = async (
    data
  ) => {
    try {
      await addDoc(collection(db, 'employees'), { ...data, companyId });
      toast({
        title: 'Success',
        description: `${data.firstName} ${data.surname} has been added.`,
      });
      form.reset();
      setIsOpen(false);
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to add employee.',
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button>
          <Users className="mr-2 h-4 w-4" /> Add Employee
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add New Employee</DialogTitle>
          <DialogDescription>
            Enter the details for the new employee.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="firstName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>First Name</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="surname"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Surname</FormLabel>
                    <FormControl>
                      <Input {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <FormField
              control={form.control}
              name="idNumber"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>ID Number (Optional)</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="role"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Position / Role</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="ghost">Cancel</Button>
              </DialogClose>
              <Button type="submit">Save Employee</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

function AddTrainingDialog({
  employee,
  courses,
  companyId,
}: {
  employee: Employee;
  courses: TrainingCourse[];
  companyId: string;
}) {
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const form = useForm<z.infer<typeof trainingRecordSchema>>({
    resolver: zodResolver(trainingRecordSchema),
    defaultValues: {
      courseId: '',
      completionDate: new Date().toISOString().split('T')[0],
      provider: '',
    },
  });

  const onSubmit: SubmitHandler<z.infer<typeof trainingRecordSchema>> = async (
    data
  ) => {
    const course = courses.find((c) => c.id === data.courseId);
    if (!course) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Selected course not found.',
      });
      return;
    }

    const completion = new Date(data.completionDate);
    const expiry = add(completion, { months: course.validityInMonths });

    try {
      await addDoc(collection(db, 'trainingRecords'), {
        companyId,
        employeeId: employee.id,
        courseId: data.courseId,
        dateCompleted: Timestamp.fromDate(completion),
        expiryDate: Timestamp.fromDate(expiry),
        provider: data.provider,
        createdAt: serverTimestamp(),
      });
      toast({
        title: 'Success',
        description: `Training recorded for ${employee.firstName}.`,
      });
      form.reset();
      setIsOpen(false);
    } catch (error) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to record training.',
      });
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon">
          <PlusCircle className="h-4 w-4 text-primary" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            Add Training for {employee.firstName} {employee.surname}
          </DialogTitle>
          <DialogDescription>
            Record a completed training course for this employee.
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="courseId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Course Name</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a course" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {courses.map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="completionDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Completion Date</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="provider"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Training Provider</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="ghost">Cancel</Button>
              </DialogClose>
              <Button type="submit">Save Training</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

const TrainingStatusBadge = ({ record }: { record?: TrainingRecord }) => {
    if (!record || !record.expiryDate) {
        return <Badge variant="destructive">Missing</Badge>;
    }

    const expiryDate = record.expiryDate;

    // This check is crucial for client-side rendering to avoid hydration errors.
    const [daysUntilExpiry, setDaysUntilExpiry] = useState<number | null>(null);

    useEffect(() => {
        const today = new Date();
        // Ensure expiryDate is a Date object before using it
        const expiry = expiryDate instanceof Timestamp ? expiryDate.toDate() : expiryDate;
        setDaysUntilExpiry(differenceInDays(expiry, today));
    }, [expiryDate]);

    if (daysUntilExpiry === null) {
        return <Badge variant="outline">Calculating...</Badge>;
    }

    const expiry = expiryDate instanceof Timestamp ? expiryDate.toDate() : expiryDate;
    let status: 'Compliant' | 'Expiring' | 'Overdue' = 'Compliant';
    let variant: 'default' | 'secondary' | 'destructive' | 'outline' = 'default';
    let tooltipContent = `Expires on ${format(expiry, 'PPP')}`;

    if (daysUntilExpiry < 0) {
        status = 'Overdue';
        variant = 'destructive';
        tooltipContent = `Expired on ${format(expiry, 'PPP')}`;
    } else if (daysUntilExpiry <= 30) {
        status = 'Expiring';
        variant = 'secondary';
        tooltipContent = `Expires in ${daysUntilExpiry} days`;
    }

    return (
        <TooltipProvider>
            <Tooltip>
                <TooltipTrigger>
                    <Badge variant={variant}>{status}</Badge>
                </TooltipTrigger>
                <TooltipContent>
                    <p>{tooltipContent}</p>
                </TooltipContent>
            </Tooltip>
        </TooltipProvider>
    );
};


// --- Main Page Component ---

export default function EmployeeTrainingTrackerPage() {
  const profile = useUserProfileStore((state) => state.profile);
  const { toast } = useToast();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [courses, setCourses] = useState<TrainingCourse[]>([]);
  const [records, setRecords] = useState<TrainingRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile?.companyId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const companyId = profile.companyId;

    const unsubEmployees = onSnapshot(
      query(collection(db, 'employees'), where('companyId', '==', companyId)),
      (snapshot) => {
        setEmployees(
          snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as Employee))
        );
      }
    );

    const unsubCourses = onSnapshot(
      query(collection(db, 'trainingCourses'), where('companyId', '==', companyId)),
      (snapshot) => {
        setCourses(
          snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() } as TrainingCourse))
        );
      }
    );
      
    const unsubRecords = onSnapshot(
        query(collection(db, 'trainingRecords'), where('companyId', '==', companyId)),
        (snapshot) => {
            const fetchedRecords = snapshot.docs.map(doc => {
                const data = doc.data();
                return {
                    id: doc.id,
                    ...data,
                    // Convert timestamps to dates immediately after fetching
                    completionDate: data.completionDate instanceof Timestamp ? data.completionDate.toDate() : data.completionDate,
                    expiryDate: data.expiryDate instanceof Timestamp ? data.expiryDate.toDate() : data.expiryDate,
                    createdAt: data.createdAt instanceof Timestamp ? data.createdAt.toDate() : data.createdAt,
                } as TrainingRecord;
            });
            setRecords(fetchedRecords);
        }
    );

    // Combine loading states
    Promise.all([
        getDocs(query(collection(db, 'employees'), where('companyId', '==', companyId))),
        getDocs(query(collection(db, 'trainingCourses'), where('companyId', '==', companyId))),
        getDocs(query(collection(db, 'trainingRecords'), where('companyId', '==', companyId))),
    ]).then(() => {
        setLoading(false);
    }).catch(error => {
        console.error("Error fetching initial data:", error);
        setLoading(false);
    });

    return () => {
      unsubEmployees();
      unsubCourses();
      unsubRecords();
    };
  }, [profile]);
  
  const trainingMatrix = useMemo(() => {
    return employees.map(employee => {
        const employeeRecords = records.filter(r => r.employeeId === employee.id);
        const matrixRow = courses.reduce((acc, course) => {
            const courseRecords = employeeRecords
                .filter(r => r.courseId === course.id)
                .sort((a, b) => (b.completionDate as Date).getTime() - (a.completionDate as Date).getTime());
            
            acc[course.id] = courseRecords[0]; 
            return acc;
        }, {} as Record<string, TrainingRecord | undefined>);
        return { employee, records: matrixRow };
    });
  }, [employees, courses, records]);

  const handleDeleteEmployee = async (employeeId: string, employeeName: string) => {
    if (!profile?.companyId) {
        toast({ variant: 'destructive', title: 'Error', description: 'Could not verify company. Please refresh.'});
        return;
    }

    if (!window.confirm(`Are you sure you want to delete ${employeeName}? This will also remove all their training records.`)) {
      return;
    }

    try {
      const batch = writeBatch(db);

      // 1. Delete the employee document
      const employeeRef = doc(db, 'employees', employeeId);
      batch.delete(employeeRef);

      // 2. Find and delete all associated training records
      const recordsQuery = query(
        collection(db, 'trainingRecords'), 
        where('employeeId', '==', employeeId),
        where('companyId', '==', profile.companyId) // Securely filter by company
      );
      const recordsSnapshot = await getDocs(recordsQuery);
      recordsSnapshot.forEach(recordDoc => {
        batch.delete(recordDoc.ref);
      });
      
      await batch.commit();
      
      toast({
        title: 'Employee Deleted',
        description: `${employeeName} and all their records have been removed.`
      });

    } catch (error) {
      console.error("Error deleting employee:", error);
      toast({
        variant: 'destructive',
        title: 'Error',
        description: 'Failed to delete employee. See console for details.'
      });
    }
  };


  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Employee Training Dashboard
        </h1>
        <p className="text-muted-foreground">
          Track compliance, manage renewals, and view your team's training
          matrix.
        </p>
      </div>

      {profile?.companyId ? (
        <div className="flex gap-4">
          <AddEmployeeDialog companyId={profile.companyId} />
          <ManageCourses companyId={profile.companyId} />
        </div>
      ) : (
        <Skeleton className="h-10 w-64" />
      )}

      <Card>
        <CardHeader>
          <CardTitle>Training Matrix</CardTitle>
          <CardDescription>
            Overview of all employee training statuses.
          </CardDescription>
        </CardHeader>
        <CardContent>
            {loading ? (
                <div className="space-y-2">
                    <Skeleton className="h-12 w-full" />
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                </div>
            ) : employees.length > 0 && courses.length > 0 ? (
                <div className="overflow-x-auto">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead className="min-w-[250px] sticky left-0 bg-background z-10">Employee</TableHead>
                                {courses.map(course => (
                                    <TableHead key={course.id} className="min-w-[150px]">{course.name}</TableHead>
                                ))}
                                <TableHead className="min-w-[100px] text-right sticky right-0 bg-background z-10">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {trainingMatrix.map(({ employee, records }) => (
                                <TableRow key={employee.id}>
                                    <TableCell className="font-medium sticky left-0 bg-background z-10">
                                        <div className="flex items-center gap-2">
                                            {employee.firstName} {employee.surname}
                                            {profile?.companyId && (
                                                <AddTrainingDialog employee={employee} courses={courses} companyId={profile.companyId} />
                                            )}
                                        </div>
                                        <div className="text-sm text-muted-foreground">{employee.role}</div>
                                    </TableCell>
                                    {courses.map(course => (
                                        <TableCell key={course.id}>
                                            <TrainingStatusBadge record={records[course.id]} />
                                        </TableCell>
                                    ))}
                                    <TableCell className="text-right sticky right-0 bg-background z-10">
                                      <Button variant="ghost" size="icon" onClick={() => handleDeleteEmployee(employee.id, `${employee.firstName} ${employee.surname}`)}>
                                        <Trash2 className="h-4 w-4 text-destructive" />
                                        <span className="sr-only">Delete Employee</span>
                                      </Button>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            ) : (
                <div className="text-center py-10 text-muted-foreground">
                    <p>No data to display in the matrix.</p>
                    <p className="text-sm">Please add employees and define training courses to get started.</p>
                </div>
            )}
        </CardContent>
      </Card>
    </div>
  );
}
