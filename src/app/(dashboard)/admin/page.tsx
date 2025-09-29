
"use client";

import { useUserProfileStore } from "../providers";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/firebase"; 
import type { UserProfile } from "@/lib/types";
import {
  collection,
  onSnapshot,
  doc,
  updateDoc,
} from "firebase/firestore";
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import { MoreHorizontal, AlertTriangle } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  getFunctions,
  httpsCallable,
  FunctionsError,
} from "firebase/functions";
import { useForm, SubmitHandler } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { app } from "@/lib/firebase";
import { generatePaymentIdentifier } from "@/ai/flows/generate-payment-identifier";
import { payfastConfig } from "@/config/payfast";
import { useAuth } from "@/components/auth-provider";
import NProgress from "nprogress";


// This declaration is necessary because the PayFast script is loaded externally
declare global {
  interface Window {
    payfast_do_onsite_payment: (options: { uuid: string }) => void;
  }
}

// Add this utility function to check your PayFast configuration
// You can call this from your admin dashboard to verify setup
function checkPayFastConfig() {
  const config = {
    merchantId: process.env.NEXT_PUBLIC_PAYFAST_MERCHANT_ID || payfastConfig.merchantId,
    merchantKey: process.env.PAYFAST_MERCHANT_KEY || payfastConfig.merchantKey,
    passphrase: process.env.PAYFAST_PASSPHRASE,
    baseUrl: payfastConfig.appBaseUrl,
    onsiteUrl: payfastConfig.onsiteProcessUrl,
  };

  console.log('=== PayFast Configuration Check ===');
  console.log('Merchant ID:', config.merchantId ? `${config.merchantId.substring(0, 5)}...` : 'NOT SET');
  console.log('Merchant Key:', config.merchantKey ? 'SET' : 'NOT SET');
  console.log('Passphrase:', config.passphrase ? 'SET' : 'NOT SET (REQUIRED for API)');
  console.log('Base URL:', config.baseUrl);
  console.log('Onsite Process URL:', config.onsiteUrl);
  
  // Check for common issues
  const issues = [];
  
  if (!config.merchantId) {
    issues.push('Missing NEXT_PUBLIC_PAYFAST_MERCHANT_ID');
  }
  
  if (!config.merchantKey) {
    issues.push('Missing PAYFAST_MERCHANT_KEY');
  }
  
  if (!config.passphrase) {
    issues.push('Missing PAYFAST_PASSPHRASE (REQUIRED for onsite payments)');
  }
  
  // Check if using sandbox vs live
  const isSandbox = config.merchantId?.startsWith('10000') || config.onsiteUrl?.includes('sandbox');
  console.log('Environment:', isSandbox ? 'SANDBOX' : 'LIVE');
  
  if (isSandbox && config.merchantId !== '10000100') {
    issues.push('Sandbox merchant ID should be "10000100"');
  }
  
  if (isSandbox && config.merchantKey !== '46f0cd694581a') {
    issues.push('Sandbox merchant key should be "46f0cd694581a"');
  }
  
  if (!config.baseUrl?.startsWith('http')) {
    issues.push('Invalid base URL format');
  }
  
  if (issues.length > 0) {
    console.warn('Configuration Issues Found:');
    issues.forEach(issue => console.warn(`- ${issue}`));
  } else {
    console.log('✅ Configuration looks good!');
  }
  
  return { config, issues };
}

// Call this in your admin component to check configuration
function PayFastConfigButton() {
  const handleCheck = () => {
    checkPayFastConfig();
  };
  
  return (
    <Button onClick={handleCheck} variant="secondary">
      Check PayFast Config (in console)
    </Button>
  );
}


const createUserSchema = z.object({
  email: z.string().email({ message: "Please enter a valid email." }),
  password: z
    .string()
    .min(8, { message: "Password must be at least 8 characters long." }),
  companyName: z.string().min(1, { message: "Company name is required." }),
  aiToolsUsageLimit: z
    .preprocess(
      (a) => parseInt(z.string().parse(a), 10),
      z
        .number()
        .positive({ message: "AI Tools usage limit must be a positive number." })
    )
    .default(25),
  aiConsultantUsageLimit: z
    .preprocess(
      (a) => parseInt(z.string().parse(a), 10),
      z
        .number()
        .positive({
          message: "AI Consultant usage limit must be a positive number.",
        })
    )
    .default(50),
});

type CreateUserFormValues = z.infer<typeof createUserSchema>;

function CreateClientForm() {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const functions = getFunctions(app, "us-central1");
  const createUser = httpsCallable(functions, "createUser");

  const form = useForm<CreateUserFormValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      email: "",
      password: "",
      companyName: "",
      aiToolsUsageLimit: 25,
      aiConsultantUsageLimit: 50,
    },
  });

  const onSubmit: SubmitHandler<CreateUserFormValues> = async (data) => {
    NProgress.start();
    setIsSubmitting(true);
    try {
      const result = await createUser(data);
      if ((result.data as any).success) {
        toast({
          title: "Client Created",
          description: `Account for ${data.email} has been successfully created.`,
        });
        form.reset();
      } else {
        throw new Error(
          (result.data as any).error || "An unknown error occurred."
        );
      }
    } catch (error) {
      console.error("Error creating user:", error);
      let errorMessage = "Failed to create client account.";
      if (error instanceof FunctionsError) {
        errorMessage = error.message;
      } else if (error instanceof Error) {
        errorMessage = error.message;
      }
      toast({
        variant: "destructive",
        title: "Creation Failed",
        description: errorMessage,
      });
    } finally {
      setIsSubmitting(false);
      NProgress.done();
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create New Client</CardTitle>
        <CardDescription>
          Enter the client's details to create their account.
        </CardDescription>
      </CardHeader>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <CardContent className="space-y-4">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input
                      type="email"
                      placeholder="client@company.com"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <Input
                      type="password"
                      placeholder="••••••••"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="companyName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Company Name</FormLabel>
                  <FormControl>
                    <Input placeholder="Client's Company Inc." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="aiToolsUsageLimit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>AI Tool Usage</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="aiConsultantUsageLimit"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>AI Consultant Usage</FormLabel>
                    <FormControl>
                      <Input type="number" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </CardContent>
          <CardFooter>
            <Button type="submit" isLoading={isSubmitting}>
              Create Client
            </Button>
          </CardFooter>
        </form>
      </Form>
    </Card>
  );
}

function PayfastTestCard() {
    const { user } = useAuth();
    const { profile } = useUserProfileStore();
    const { toast } = useToast();
    const [isProcessingPayment, setIsProcessingPayment] = useState(false);

    const handleTestPayment = async () => {
        if (!user) {
          console.error("No authenticated user found");
          toast({ variant: 'destructive', title: 'Error', description: "Please log in to test payments."});
          return;
        }
    
        NProgress.start();
        setIsProcessingPayment(true);
    
        try {
          const userData = {
            uid: user.uid,
            email: user.email || profile?.email || "admin@example.com",
            firstName: profile?.firstName || user.displayName?.split(' ')[0] || "Admin",
            lastName: profile?.lastName || user.displayName?.split(' ')[1] || "User",
            cellNumber: profile?.cellNumber || "0821234567",
          };
    
          if (!userData.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(userData.email)) {
            throw new Error(`Invalid email: ${userData.email}. Please update your profile with a valid email.`);
          }
    
          const paymentData = {
            amount: "1.00",
            itemName: "Admin Test Payment",
            itemDescription: "Test payment from admin dashboard",
            user: userData,
          };
    
          const result = await generatePaymentIdentifier(paymentData);
    
          if (result.uuid) {
            console.log('Payment identifier received:', result.uuid);
            if (typeof window.payfast_do_onsite_payment === 'function') {
              window.payfast_do_onsite_payment({ uuid: result.uuid });
            } else {
              console.error('PayFast script not loaded');
              toast({ variant: 'destructive', title: 'Error', description: 'PayFast payment system not available. Please reload the page.'});
            }
          } else {
            // Gracefully handle the error returned from the flow
            console.error('Payment identifier generation failed:', result.error);
            toast({
              variant: 'destructive',
              title: 'Payment Test Failed',
              description: result.error || "Failed to generate payment identifier",
            });
          }
    
        } catch (error) {
          // Catch any other unexpected errors from the test process itself
          console.error("Test payment failed:", error);
          const errorMessage = error instanceof Error ? error.message : "An unknown error occurred during payment test.";
          toast({ variant: 'destructive', title: 'Payment Test Failed', description: errorMessage});
        } finally {
          setIsProcessingPayment(false);
          NProgress.done();
        }
    };

    return (
        <Card>
            <CardHeader>
                <CardTitle>PayFast Integration Test</CardTitle>
                <CardDescription>
                    Use this tool to run a test transaction and ensure the payment system is working correctly.
                </CardDescription>
            </CardHeader>
            <CardContent>
                 <div className="flex items-start rounded-lg border border-dashed border-yellow-500 bg-yellow-50 dark:bg-yellow-900/20 p-4">
                    <AlertTriangle className="mr-3 h-5 w-5 flex-shrink-0 text-yellow-500" />
                    <div className="flex-1">
                        <p className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
                           This will open a real payment modal using the sandbox environment. You can use PayFast's test card details to complete the transaction.
                        </p>
                    </div>
                </div>
            </CardContent>
            <CardFooter className="gap-4">
                <Button onClick={handleTestPayment} isLoading={isProcessingPayment}>
                    Make R1.00 Test Payment
                </Button>
                <PayFastConfigButton />
            </CardFooter>
        </Card>
    )
}

export default function AdminPage() {
  const router = useRouter();
  const { toast } = useToast();
  const profile = useUserProfileStore((state) => state.profile);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (profile && profile.role !== "admin") {
      router.replace("/dashboard");
    }
  }, [profile, router]);

  useEffect(() => {
    if (profile?.role === "admin") {
      setLoading(true);
      const unsubscribe = onSnapshot(collection(db, "users"), (snapshot) => {
        const usersData: UserProfile[] = [];
        snapshot.forEach((doc) => {
          usersData.push({ uid: doc.id, ...doc.data() } as UserProfile);
        });
        setUsers(usersData);
        setLoading(false);
      });
      return () => unsubscribe();
    }
  }, [profile]);

  const handleStatusChange = async (
    uid: string,
    newStatus: "active" | "paused" | "inactive"
  ) => {
    const userDocRef = doc(db, "users", uid);
    try {
      await updateDoc(userDocRef, { subscriptionStatus: newStatus });
      toast({
        title: "Success",
        description: `User status updated to ${newStatus}.`,
      });
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: `Failed to update user status.`,
      });
      console.error("Error updating user status:", error);
    }
  };

  const getStatusVariant = (status: string | undefined) => {
    switch (status) {
      case "active":
        return "default";
      case "paused":
        return "secondary";
      case "inactive":
        return "destructive";
      default:
        return "outline";
    }
  };

  if (profile?.role !== "admin") {
    return null; // Or a loading/access denied component
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Admin Panel</h1>
        <p className="text-muted-foreground">
          Manage users and their subscriptions.
        </p>
      </div>

      <PayfastTestCard />
      <CreateClientForm />

      <Card>
        <CardHeader>
          <CardTitle>User Management</CardTitle>
          <CardDescription>A list of all users in the system.</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Full Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Company</TableHead>
                <TableHead>AI Tool Usage</TableHead>
                <TableHead>AI Consultant Usage</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Subscription Status</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center">
                    Loading users...
                  </TableCell>
                </TableRow>
              ) : (
                users.map((user) => (
                  <TableRow key={user.uid}>
                     <TableCell>{user.displayName || "N/A"}</TableCell>
                    <TableCell className="font-medium">{user.email}</TableCell>
                    <TableCell>{user.companyName || "N/A"}</TableCell>
                    <TableCell>{user.aiToolsUsageLimit ?? 'N/A'}</TableCell>
                    <TableCell>{user.aiConsultantUsageLimit ?? 'N/A'}</TableCell>
                    <TableCell className="capitalize">{user.role}</TableCell>
                    <TableCell>
                      <Badge
                        variant={getStatusVariant(user.subscriptionStatus)}
                        className="capitalize"
                      >
                        {user.subscriptionStatus}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            aria-haspopup="true"
                            size="icon"
                            variant="ghost"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                            <span className="sr-only">Toggle menu</span>
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuLabel>Actions</DropdownMenuLabel>
                          {user.subscriptionStatus !== "active" && (
                            <DropdownMenuItem
                              onClick={() =>
                                handleStatusChange(user.uid, "active")
                              }
                            >
                              Activate Subscription
                            </DropdownMenuItem>
                          )}
                          {user.subscriptionStatus !== "paused" && (
                            <DropdownMenuItem
                              onClick={() =>
                                handleStatusChange(user.uid, "paused")
                              }
                            >
                              Pause Subscription
                            </DropdownMenuItem>
                          )}
                          {user.subscriptionStatus !== "inactive" && (
                            <DropdownMenuItem
                              className="text-destructive"
                              onClick={() =>
                                handleStatusChange(user.uid, "inactive")
                              }
                            >
                              Deactivate (Delete)
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
