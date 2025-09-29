
'use client';

import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useUserProfileStore } from '../../providers';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Hand, HardHat, Package, User, History } from 'lucide-react';
import { collection, onSnapshot, query, where, doc, writeBatch, serverTimestamp, orderBy, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import type { UserProfile, StoreroomItem } from '@/lib/types';
import { format } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

type PpeIssuanceRecord = {
  id: string;
  userId: string;
  userName: string;
  itemId: string;
  itemName: string;
  issuedAt: any;
};

const issuePpeSchema = z.object({
  userId: z.string().min(1, 'You must select an employee.'),
  itemId: z.string().min(1, 'You must select a PPE item.'),
});

const IssuePpeForm = ({
  companyId,
  users,
  items,
  onPpeIssued,
}: {
  companyId: string;
  users: UserProfile[];
  items: StoreroomItem[];
  onPpeIssued: () => void;
}) => {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const form = useForm({
    resolver: zodResolver(issuePpeSchema),
    defaultValues: { userId: '', itemId: '' },
  });

  const onSubmit = async (values: z.infer<typeof issuePpeSchema>) => {
    setIsSubmitting(true);
    const selectedItem = items.find(item => item.id === values.itemId);
    if (!selectedItem || selectedItem.quantity <= 0) {
      toast({ variant: 'destructive', title: 'Out of Stock', description: 'This item is currently out of stock.' });
      setIsSubmitting(false);
      return;
    }
    if (selectedItem.status !== 'Available') {
        toast({ variant: 'destructive', title: 'Item Not Available', description: `This item's status is "${selectedItem.status}" and cannot be issued.` });
        setIsSubmitting(false);
        return;
    }

    const selectedUser = users.find(user => user.uid === values.userId);
    if (!selectedUser) {
        toast({ variant: 'destructive', title: 'Invalid User', description: 'The selected user could not be found.' });
        setIsSubmitting(false);
        return;
    }

    try {
      const batch = writeBatch(db);

      // Decrement storeroom item quantity
      const itemRef = doc(db, 'storeroomItems', values.itemId);
      batch.update(itemRef, { quantity: selectedItem.quantity - 1 });

      // Create PPE issuance record
      const issuanceRef = doc(collection(db, 'ppeIssuanceRecords'));
      batch.set(issuanceRef, {
        companyId,
        userId: values.userId,
        userName: selectedUser.displayName || selectedUser.email,
        itemId: values.itemId,
        itemName: selectedItem.name,
        issuedAt: serverTimestamp(),
      });

      await batch.commit();

      toast({ title: 'Success', description: `${selectedItem.name} issued to ${selectedUser.displayName || selectedUser.email}.` });
      form.reset({ userId: '', itemId: '' });
      onPpeIssued();
    } catch (error) {
      toast({ variant: 'destructive', title: 'Error', description: (error as Error).message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Hand className="text-primary" /> Issue PPE</CardTitle>
        <CardDescription>Select an employee and the PPE item to issue. Stock will be automatically updated.</CardDescription>
      </CardHeader>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="userId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2"><User /> Employee</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select an employee" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {users.map(user => (
                        <SelectItem key={user.uid} value={user.uid}>
                          {user.displayName || user.email}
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
              name="itemId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2"><HardHat /> PPE Item</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select an item from the storeroom" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {items.map(item => (
                        <SelectItem key={item.id} value={item.id} disabled={item.quantity <= 0 || item.status !== 'Available'}>
                          {item.name} (Stock: {item.quantity}) - {item.status}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
          <CardFooter>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Issuing...' : 'Issue Item'}
            </Button>
          </CardFooter>
        </form>
      </Form>
    </Card>
  );
};

const IssuanceHistory = ({ records, loading }: { records: PpeIssuanceRecord[], loading: boolean }) => (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><History /> Issuance History</CardTitle>
        <CardDescription>A log of all PPE issued to employees.</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Employee</TableHead>
              <TableHead>Item Issued</TableHead>
              <TableHead className="text-right">Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-5 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-40" /></TableCell>
                  <TableCell className="text-right"><Skeleton className="h-5 w-24 ml-auto" /></TableCell>
                </TableRow>
              ))
            ) : records.length > 0 ? (
              records.map(record => (
                <TableRow key={record.id}>
                  <TableCell className="font-medium">{record.userName}</TableCell>
                  <TableCell className="text-muted-foreground">{record.itemName}</TableCell>
                  <TableCell className="text-right">{record.issuedAt ? format(record.issuedAt.toDate(), 'PPP p') : 'Just now'}</TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={3} className="text-center h-24">
                  <Package className="mx-auto h-8 w-8 text-muted-foreground mb-2"/>
                  No PPE has been issued yet.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
  
export default function PpeIssuancePage() {
  const { profile } = useUserProfileStore();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [items, setItems] = useState<StoreroomItem[]>([]);
  const [records, setRecords] = useState<PpeIssuanceRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile?.companyId) {
      setLoading(false);
      return;
    }
  
    setLoading(true);
    const companyId = profile.companyId;
  
    const usersQuery = query(collection(db, 'users'), where('companyId', '==', companyId));
    const itemsQuery = query(collection(db, 'storeroomItems'), where('companyId', '==', companyId));
    const recordsQuery = query(collection(db, 'ppeIssuanceRecords'), where('companyId', '==', companyId), orderBy('issuedAt', 'desc'));
  
    const unsubUsers = onSnapshot(usersQuery, (snapshot) => {
      setUsers(snapshot.docs.map(doc => doc.data() as UserProfile));
    });
  
    const unsubItems = onSnapshot(itemsQuery, (snapshot) => {
      setItems(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }) as StoreroomItem));
    });
  
    const unsubRecords = onSnapshot(recordsQuery, (snapshot) => {
      setRecords(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }) as PpeIssuanceRecord));
    });
  
    // Consider loading complete when we have initial data for all three collections
    Promise.all([
        getDocs(usersQuery),
        getDocs(itemsQuery),
        getDocs(recordsQuery)
    ]).then(() => {
        setLoading(false);
    }).catch(error => {
        console.error("Error fetching initial data:", error);
        setLoading(false);
    });
  
    return () => {
      unsubUsers();
      unsubItems();
      unsubRecords();
    };
  }, [profile]);
  
  const handlePpeIssued = () => {
    // Data is real-time, no need to manually refetch
  };

  if (loading) {
      return (
          <div className="space-y-8">
              <Skeleton className="h-10 w-1/3" />
              <Skeleton className="h-8 w-2/3 mb-4" />
              <Skeleton className="h-64 w-full" />
              <Skeleton className="h-80 w-full" />
          </div>
      )
  }

  if (!profile?.companyId) {
      return <p>Company information not found. Please complete your profile.</p>
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">PPE Issuance</h1>
        <p className="text-muted-foreground">
          Issue Personal Protective Equipment to employees and track it in real-time.
        </p>
      </div>

      <IssuePpeForm companyId={profile.companyId} users={users} items={items} onPpeIssued={handlePpeIssued} />
      <IssuanceHistory records={records} loading={loading} />
    </div>
  );
}
