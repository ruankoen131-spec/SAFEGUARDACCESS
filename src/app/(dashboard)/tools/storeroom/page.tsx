
'use client';

import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useUserProfileStore } from '../../providers';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PlusCircle, Package, AlertTriangle, PackageCheck, MoreHorizontal, Trash2, Wrench, Search, ShieldOff } from 'lucide-react';
import { collection, onSnapshot, query, where, doc, addDoc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';
import type { StoreroomItem, ItemStatus } from '@/lib/types';


const predefinedCategories = [
    "Head Protection",
    "Eye & Face Protection",
    "Hearing Protection",
    "Respiratory Protection",
    "Hand Protection",
    "Foot Protection",
    "Body Protection",
    "Fall Protection",
    "Full-Body / Specialized PPE",
    "Accessories & Miscellaneous",
];

const addItemSchema = z.object({
  name: z.string().min(1, 'Item name is required'),
  category: z.string().min(1, 'Category is required'),
  newCategory: z.string().optional(),
  quantity: z.coerce.number().int().min(0, 'Quantity must be non-negative'),
  lowStockThreshold: z.coerce.number().int().min(0, 'Threshold must be non-negative'),
}).refine(data => {
    if (data.category === 'add_new') {
        return !!data.newCategory && data.newCategory.trim().length > 0;
    }
    return true;
}, {
    message: 'New category name is required.',
    path: ['newCategory'],
});

const AddItemForm = ({ companyId, onItemsAdded }: { companyId: string, onItemsAdded: () => void }) => {
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showNewCategory, setShowNewCategory] = useState(false);

  const form = useForm<z.infer<typeof addItemSchema>>({
    resolver: zodResolver(addItemSchema),
    defaultValues: { name: '', category: '', newCategory: '', quantity: 1, lowStockThreshold: 5 },
  });

  const categoryValue = form.watch('category');

  useEffect(() => {
      setShowNewCategory(categoryValue === 'add_new');
  }, [categoryValue]);

  const onSubmit = async (values: z.infer<typeof addItemSchema>) => {
    setIsSubmitting(true);
    try {
      const finalCategory = values.category === 'add_new' ? values.newCategory : values.category;
        
      await addDoc(collection(db, 'storeroomItems'), {
        name: values.name,
        category: finalCategory,
        quantity: values.quantity,
        lowStockThreshold: values.lowStockThreshold,
        companyId: companyId,
        status: 'Available', // Set default status
      });

      toast({ title: 'Success', description: `${values.name} added to storeroom.` });
      form.reset({ name: '', category: '', newCategory: '', quantity: 1, lowStockThreshold: 5 });
      setShowNewCategory(false);
      onItemsAdded();
    } catch (error) {
      toast({ variant: 'destructive', title: 'Error', description: (error as Error).message });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><PlusCircle /> Add New Item to Storeroom</CardTitle>
        <CardDescription>Add a new piece of equipment or PPE to your inventory. You can define your own categories.</CardDescription>
      </CardHeader>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <CardContent className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 items-end">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Item Name</FormLabel>
                  <FormControl><Input placeholder="e.g., Fall Arrest Harness" {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="grid grid-cols-2 gap-4">
                 <FormField
                  control={form.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Category</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                            <FormControl>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select a category" />
                                </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                                {predefinedCategories.map(cat => <SelectItem key={cat} value={cat}>{cat}</SelectItem>)}
                                <SelectItem value="add_new">
                                    <span className="flex items-center gap-2"><PlusCircle className="h-4 w-4" /> Add New Category</span>
                                </SelectItem>
                            </SelectContent>
                        </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {showNewCategory && (
                    <FormField
                      control={form.control}
                      name="newCategory"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>New Category Name</FormLabel>
                          <FormControl><Input placeholder="e.g., Welding Gear" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                )}
            </div>
             <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="quantity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Initial Quantity</FormLabel>
                      <FormControl><Input type="number" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="lowStockThreshold"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Low Stock Alert</FormLabel>
                      <FormControl><Input type="number" {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
            </div>
          </CardContent>
          <CardFooter>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Adding...' : 'Add Item'}
            </Button>
          </CardFooter>
        </form>
      </Form>
    </Card>
  );
};

const InventoryList = ({ items, loading }: { items: StoreroomItem[], loading: boolean }) => {
    const { toast } = useToast();

    const handleStatusChange = async (itemId: string, newStatus: ItemStatus) => {
        try {
            const itemRef = doc(db, 'storeroomItems', itemId);
            await updateDoc(itemRef, { status: newStatus });
            toast({ title: 'Status Updated', description: `Item status changed to "${newStatus}".` });
        } catch (error) {
            toast({ variant: 'destructive', title: 'Error', description: 'Failed to update item status.' });
            console.error("Error updating status: ", error);
        }
    };

    const getStatusVariant = (status: ItemStatus) => {
        switch (status) {
            case 'Available': return 'default';
            case 'Needs Inspection': return 'secondary';
            case 'Under Maintenance': return 'secondary';
            case 'Broken (Awaiting Replacement)': return 'destructive';
            case 'Marked for Deletion': return 'destructive';
            default: return 'outline';
        }
    };

    return (
        <Card>
            <CardHeader>
            <CardTitle>Inventory</CardTitle>
            <CardDescription>Your current storeroom inventory levels and item statuses.</CardDescription>
            </CardHeader>
            <CardContent>
            <Table>
                <TableHeader>
                <TableRow>
                    <TableHead>Item Name</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Quantity</TableHead>
                    <TableHead><span className="sr-only">Actions</span></TableHead>
                </TableRow>
                </TableHeader>
                <TableBody>
                {loading ? (
                    Array.from({ length: 3 }).map((_, i) => (
                    <TableRow key={i}>
                        <TableCell colSpan={5}><Skeleton className="h-8 w-full" /></TableCell>
                    </TableRow>
                    ))
                ) : items.length > 0 ? (
                    items.map(item => {
                    const isLowStock = item.quantity <= item.lowStockThreshold;
                    return (
                        <TableRow key={item.id} className={cn(isLowStock && 'bg-yellow-500/10')}>
                            <TableCell className="font-medium">{item.name}</TableCell>
                            <TableCell className="text-muted-foreground">{item.category}</TableCell>
                            <TableCell>
                                <Badge variant={getStatusVariant(item.status)}>{item.status}</Badge>
                            </TableCell>
                            <TableCell className="text-right font-bold flex justify-end items-center gap-2">
                                {isLowStock ? <AlertTriangle className="h-4 w-4 text-yellow-500" /> : <PackageCheck className="h-4 w-4 text-green-500" />}
                                {item.quantity}
                            </TableCell>
                            <TableCell className="text-right">
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" size="icon">
                                            <MoreHorizontal className="h-4 w-4" />
                                            <span className="sr-only">Item actions</span>
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                        <DropdownMenuLabel>Change Status</DropdownMenuLabel>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem onClick={() => handleStatusChange(item.id, 'Available')}>
                                            <PackageCheck className="mr-2 h-4 w-4" /> Available
                                        </DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => handleStatusChange(item.id, 'Needs Inspection')}>
                                            <Search className="mr-2 h-4 w-4" /> Needs Inspection
                                        </DropdownMenuItem>
                                        <DropdownMenuItem onClick={() => handleStatusChange(item.id, 'Under Maintenance')}>
                                            <Wrench className="mr-2 h-4 w-4" /> Under Maintenance
                                        </DropdownMenuItem>
                                        <DropdownMenuItem className="text-destructive" onClick={() => handleStatusChange(item.id, 'Broken (Awaiting Replacement)')}>
                                            <ShieldOff className="mr-2 h-4 w-4" /> Broken
                                        </DropdownMenuItem>
                                        <DropdownMenuItem className="text-destructive" onClick={() => handleStatusChange(item.id, 'Marked for Deletion')}>
                                            <Trash2 className="mr-2 h-4 w-4" /> Mark for Deletion
                                        </DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </TableCell>
                        </TableRow>
                    )
                    })
                ) : (
                    <TableRow>
                    <TableCell colSpan={5} className="text-center h-24">
                        <Package className="mx-auto h-8 w-8 text-muted-foreground mb-2"/>
                        No items in your storeroom yet.
                    </TableCell>
                    </TableRow>
                )}
                </TableBody>
            </Table>
            </CardContent>
        </Card>
    );
}

export default function StoreroomPage() {
  const { profile } = useUserProfileStore();
  const [items, setItems] = useState<StoreroomItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile?.companyId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const q = query(collection(db, 'storeroomItems'), where('companyId', '==', profile.companyId));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const itemsData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as StoreroomItem[];
      setItems(itemsData);
      setLoading(false);
    }, (error) => {
      console.error("Error fetching storeroom items:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [profile]);
  
  // A simple way to trigger a re-fetch or state update if needed.
  // Currently, onSnapshot handles this, but this is here for manual refresh needs.
  const handleItemsAdded = () => {
    // onSnapshot will handle the update automatically
  };

  if (!profile?.companyId) {
    return (
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Storeroom Management</h1>
          <p className="text-muted-foreground">
            Manage your inventory of PPE, tools, and other equipment.
          </p>
        </div>
        <p>Company information not found. Please complete your profile to use this feature.</p>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Storeroom Management</h1>
        <p className="text-muted-foreground">
          Manage your inventory of PPE, tools, and other equipment.
        </p>
      </div>

      <AddItemForm companyId={profile.companyId} onItemsAdded={handleItemsAdded} />
      <InventoryList items={items} loading={loading} />
    </div>
  );
}
