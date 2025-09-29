

"use client";

import { useUserProfileStore } from "../providers";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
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
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { BrainCircuit, FolderKanban, ShieldQuestion, AlertTriangle, CalendarCheck2, History } from "lucide-react";
import React, { useEffect, useState } from 'react';
import { useToast } from "@/hooks/use-toast";
import { generatePaymentIdentifier } from "@/ai/flows/generate-payment-identifier";
import { format, differenceInDays } from 'date-fns';
import { cn } from "@/lib/utils";
import { collection, onSnapshot, orderBy, query, where, Timestamp } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { PaymentRecord } from "@/lib/types";
import { Skeleton } from "@/components/ui/skeleton";


// This declaration is necessary because the PayFast script is loaded externally
declare global {
  interface Window {
    payfast_do_onsite_payment: (options: { uuid: string }) => void;
  }
}

const SubscriptionReminder = () => {
    const profile = useUserProfileStore((state) => state.profile);
    if (!profile?.subscriptionDueDate) return null;

    const dueDate = (profile.subscriptionDueDate as any).toDate ? (profile.subscriptionDueDate as any).toDate() : new Date(profile.subscriptionDueDate);
    const today = new Date();
    const daysUntilDue = differenceInDays(dueDate, today);

    let variant: "default" | "destructive" | "warning" = "default";
    let title = "Subscription Status";
    let message = `Your next payment is due on ${format(dueDate, 'PPP')}.`;

    if (daysUntilDue <= 0) {
        variant = "destructive";
        title = "Payment Overdue";
        message = `Your payment was due on ${format(dueDate, 'PPP')}. Please make a payment to restore service.`;
    } else if (daysUntilDue <= 3) {
        variant = "warning";
        title = "Payment Due Soon";
        message = `Your next payment is due in ${daysUntilDue} day(s). Please pay soon to avoid service interruption.`;
    }

    if (profile.subscriptionStatus !== 'active' || daysUntilDue > 3) return null;

    return (
        <Alert variant={variant === 'warning' ? 'default' : variant} className={cn(variant === 'warning' && "bg-yellow-100 dark:bg-yellow-900 border-yellow-500 text-yellow-900 dark:text-yellow-100 [&>svg]:text-yellow-500")}>
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>{title}</AlertTitle>
            <AlertDescription>{message}</AlertDescription>
        </Alert>
    );
}

export default function BillingPage() {
  const profile = useUserProfileStore((state) => state.profile);
  const isAdmin = profile?.role === "admin";
  const { toast } = useToast();
  const [isLoading, setIsLoading] = React.useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState<boolean | null>(null);
  const [paymentHistory, setPaymentHistory] = useState<PaymentRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);

  useEffect(() => {
    const searchParams = new URLSearchParams(window.location.search);
    if (searchParams.get('payment') === 'success') {
      setPaymentSuccess(true);
      toast({
        title: "Payment Successful",
        description: "Thank you! Your subscription has been updated.",
      });
    } else if (searchParams.get('payment') === 'cancelled') {
        setPaymentSuccess(false);
         toast({
            variant: "destructive",
            title: "Payment Cancelled",
            description: "Your payment process was cancelled. Your subscription has not been updated.",
        });
    }
    // Clean up the URL
    if (searchParams.has('payment')) {
        window.history.replaceState({}, document.title, "/billing");
    }
  }, [toast]);

  useEffect(() => {
    if (!profile?.uid) {
        setHistoryLoading(false);
        return;
    };

    setHistoryLoading(true);
    const q = query(
        collection(db, "paymentHistory"),
        where("userId", "==", profile.uid),
        orderBy("paymentDate", "desc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
        const history = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as PaymentRecord));
        setPaymentHistory(history);
        setHistoryLoading(false);
    }, (error) => {
        console.error("Failed to fetch payment history:", error);
        toast({ variant: "destructive", title: "Error", description: "Could not load payment history."});
        setHistoryLoading(false);
    });

    return () => unsubscribe();
  }, [profile, toast]);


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

  const handlePayment = async () => {
    if (!profile) {
        toast({
            variant: "destructive",
            title: "Error",
            description: "You must be logged in to make a payment.",
        });
        return;
    }
    setIsLoading(true);
    try {
        const paymentDetails = {
            amount: "2500.00",
            itemName: "SafeGuard Access Pro Plan",
            itemDescription: "Monthly Subscription",
            user: {
                uid: profile.uid,
                firstName: profile.firstName || '',
                lastName: profile.lastName || '',
                email: profile.email,
                cellNumber: profile.cellNumber || '',
            }
        };
        
        const result = await generatePaymentIdentifier(paymentDetails);

        if (result.uuid && window.payfast_do_onsite_payment) {
            window.payfast_do_onsite_payment({ uuid: result.uuid });
        } else {
            throw new Error(result.error || "Failed to get payment identifier.");
        }
    } catch (error) {
        console.error("Payment initiation failed:", error);
        toast({
            variant: "destructive",
            title: "Payment Error",
            description: error instanceof Error ? error.message : "Could not initiate payment. Please try again.",
        });
    } finally {
        setIsLoading(false);
    }
  }

  const subscriptionDueDate = profile?.subscriptionDueDate ? ((profile.subscriptionDueDate as any).toDate ? (profile.subscriptionDueDate as any).toDate() : new Date(profile.subscriptionDueDate)) : null;


  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Billing</h1>
        <p className="text-muted-foreground">
          Manage your subscription and view your plan details.
        </p>
      </div>

      <SubscriptionReminder />

      <div className="grid gap-8 lg:grid-cols-5">
        <div className="lg:col-span-3 space-y-8">
          <Card>
            <CardHeader>
              <CardTitle>Subscription Details</CardTitle>
              <CardDescription>
                Your current plan and status. Payments are securely handled by PayFast.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                <div className="font-semibold">Current Plan</div>
                <div className="text-right">
                  <div>Pro Plan</div>
                  <div className="text-sm text-muted-foreground">
                    R2500 base + R350 per extra user/month
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                <div className="font-semibold">Status</div>
                <Badge
                  variant={getStatusVariant(profile?.subscriptionStatus)}
                  className="capitalize"
                >
                  {profile?.subscriptionStatus || "Unknown"}
                </Badge>
              </div>
               {subscriptionDueDate && (
                <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                    <div className="font-semibold flex items-center gap-2"><CalendarCheck2 className="h-5 w-5"/>Next Payment Due</div>
                    <div className="font-bold">{format(subscriptionDueDate, 'PPP')}</div>
                </div>
               )}
            </CardContent>
            <CardFooter className="flex-col items-start gap-2">
                <Button onClick={handlePayment} isLoading={isLoading}>
                    {isLoading ? "Initializing..." : "Pay Now with PayFast"}
                </Button>
                <p className="text-xs text-muted-foreground">
                    A secure payment modal will open on this page.
                </p>
            </CardFooter>
          </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><History className="h-5 w-5" /> Payment History</CardTitle>
                    <CardDescription>Your recent payment transactions.</CardDescription>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Date</TableHead>
                                <TableHead>Description</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead className="text-right">Amount</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {historyLoading ? (
                                Array.from({length: 3}).map((_, i) => (
                                <TableRow key={i}>
                                    <TableCell><Skeleton className="h-5 w-24" /></TableCell>
                                    <TableCell><Skeleton className="h-5 w-48" /></TableCell>
                                    <TableCell><Skeleton className="h-6 w-20" /></TableCell>
                                    <TableCell className="text-right"><Skeleton className="h-5 w-16 ml-auto" /></TableCell>
                                </TableRow>
                                ))
                            ) : paymentHistory.length > 0 ? (
                                paymentHistory.map(payment => (
                                    <TableRow key={payment.id}>
                                        <TableCell>{format((payment.paymentDate as Timestamp).toDate(), 'PPP')}</TableCell>
                                        <TableCell>{payment.description}</TableCell>
                                        <TableCell>
                                            <Badge variant={payment.status === 'COMPLETE' ? 'default' : 'destructive'} className="capitalize">
                                                {payment.status.toLowerCase()}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-right">R{payment.amount.toFixed(2)}</TableCell>
                                    </TableRow>
                                ))
                            ) : (
                                <TableRow>
                                    <TableCell colSpan={4} className="text-center h-24">No payment history found.</TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

        </div>

        <div className="lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>AI Usage Limits</CardTitle>
              <CardDescription>
                Your monthly usage limits per tool category.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4 p-3 bg-muted rounded-lg">
                <BrainCircuit className="h-6 w-6 text-primary" />
                <div>
                  <p className="font-semibold">AI Tools</p>
                  <p className="text-sm text-muted-foreground">
                    25 generations / month
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4 p-3 bg-muted rounded-lg">
                <ShieldQuestion className="h-6 w-6 text-primary" />
                <div>
                  <p className="font-semibold">AI Consultant</p>
                  <p className="text-sm text-muted-foreground">
                    50 queries / month
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4 p-3 bg-muted rounded-lg">
                <FolderKanban className="h-6 w-6 text-primary" />
                <div>
                  <p className="font-semibold">Management Tools</p>
                  <p className="text-sm text-muted-foreground">
                    Unlimited usage
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
