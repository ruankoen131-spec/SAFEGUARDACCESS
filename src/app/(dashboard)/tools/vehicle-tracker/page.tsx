
'use client';

import React, { useEffect, useState, useMemo, Suspense } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useUserProfileStore } from '../../providers';
import { useToast } from '@/hooks/use-toast';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { PlusCircle, Truck } from 'lucide-react';
import { collection, onSnapshot, query, where, doc, addDoc, updateDoc, deleteDoc, serverTimestamp, getDocs, Timestamp } from 'firebase/firestore';
import { ref, uploadString, getDownloadURL, deleteObject } from 'firebase/storage';
import { db, storage } from '@/lib/firebase';
import type { Vehicle, DamageReport, VehicleStatus } from '@/lib/types';
import { format } from 'date-fns';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, useGLTF, Html } from '@react-three/drei';

const vehicleSchema = z.object({
  make: z.string().min(1, 'Make is required'),
  model: z.string().min(1, 'Model is required'),
  year: z.coerce.number().min(1980, 'Must be after 1980').max(new Date().getFullYear() + 1),
  numberPlate: z.string().min(1, 'Number plate is required'),
  driver: z.string().min(1, 'Driver name is required'),
  status: z.enum(['Operational', 'Maintenance', 'Decommissioned']),
});

const damageReportSchema = z.object({
  description: z.string().min(1, 'Description is required'),
  imageUrl: z.string().optional(),
});


function AddVehicleDialog({ companyId, onVehicleAdded }: { companyId: string; onVehicleAdded: (vehicle: Vehicle) => void }) {
    const [isOpen, setIsOpen] = useState(false);
    const { toast } = useToast();
    const form = useForm<z.infer<typeof vehicleSchema>>({
        resolver: zodResolver(vehicleSchema),
        defaultValues: { make: '', model: '', year: new Date().getFullYear(), numberPlate: '', driver: '', status: 'Operational' },
    });

    const onSubmit = async (values: z.infer<typeof vehicleSchema>) => {
        try {
            const docRef = await addDoc(collection(db, 'vehicles'), { 
                ...values, 
                companyId, 
                createdAt: serverTimestamp(),
                name: `${values.make} ${values.model} - ${values.numberPlate}` // Add name on creation
            });
            const newVehicle: Vehicle = {
                id: docRef.id,
                ...values,
                companyId,
                createdAt: new Timestamp(Date.now() / 1000, 0),
                name: `${values.make} ${values.model} - ${values.numberPlate}`,
            };
            toast({ title: 'Vehicle Added', description: `${values.make} ${values.model} has been added to your fleet.` });
            onVehicleAdded(newVehicle);
            form.reset();
            setIsOpen(false);
        } catch (error) {
            toast({ variant: 'destructive', title: 'Error', description: 'Failed to add vehicle.' });
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogTrigger asChild>
                <Button><PlusCircle className="mr-2 h-4 w-4" /> Add Vehicle</Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Add a New Vehicle</DialogTitle>
                    <DialogDescription>Enter the details of the new vehicle to add it to your fleet.</DialogDescription>
                </DialogHeader>
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <FormField name="make" control={form.control} render={({ field }) => (
                                <FormItem><FormLabel>Make</FormLabel><FormControl><Input placeholder="e.g., Toyota" {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                            <FormField name="model" control={form.control} render={({ field }) => (
                                <FormItem><FormLabel>Model</FormLabel><FormControl><Input placeholder="e.g., Hilux" {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <FormField name="year" control={form.control} render={({ field }) => (
                                <FormItem><FormLabel>Year</FormLabel><FormControl><Input type="number" {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                            <FormField name="numberPlate" control={form.control} render={({ field }) => (
                                <FormItem><FormLabel>Number Plate</FormLabel><FormControl><Input placeholder="e.g., AB 12 CD GP" {...field} /></FormControl><FormMessage /></FormItem>
                            )} />
                        </div>
                        <FormField name="driver" control={form.control} render={({ field }) => (
                            <FormItem><FormLabel>Driver</FormLabel><FormControl><Input placeholder="e.g., John Doe" {...field} /></FormControl><FormMessage /></FormItem>
                        )} />
                        <FormField name="status" control={form.control} render={({ field }) => (
                            <FormItem><FormLabel>Status</FormLabel><Select onValueChange={field.onChange} defaultValue={field.value}>
                                <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                                <SelectContent><SelectItem value="Operational">Operational</SelectItem><SelectItem value="Maintenance">Maintenance</SelectItem><SelectItem value="Decommissioned">Decommissioned</SelectItem></SelectContent>
                            </Select><FormMessage /></FormItem>
                        )} />
                        <DialogFooter>
                            <DialogClose asChild><Button variant="ghost">Cancel</Button></DialogClose>
                            <Button type="submit">Save Vehicle</Button>
                        </DialogFooter>
                    </form>
                </Form>
            </DialogContent>
        </Dialog>
    );
}

function ReportDamageDialog({ vehicle, location, profile, onDamageReported, open, onOpenChange }: { vehicle: Vehicle; location: string; profile: any; onDamageReported: () => void; open: boolean; onOpenChange: (open: boolean) => void; }) {
  const [isUploading, setIsUploading] = useState(false);
  const { toast } = useToast();
  const form = useForm<z.infer<typeof damageReportSchema>>({
    resolver: zodResolver(damageReportSchema),
    defaultValues: { description: '', imageUrl: undefined },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setIsUploading(true);
      const reader = new FileReader();
      reader.onloadend = () => {
        form.setValue('imageUrl', reader.result as string);
        setIsUploading(false);
      };
      reader.readAsDataURL(file);
    }
  };

  const onSubmit = async (values: z.infer<typeof damageReportSchema>) => {
    try {
      let downloadURL: string | undefined = undefined;
      if (values.imageUrl) {
        const storageRef = ref(storage, `damage-reports/${vehicle.id}/${Date.now()}`);
        const uploadResult = await uploadString(storageRef, values.imageUrl, 'data_url');
        downloadURL = await getDownloadURL(uploadResult.ref);
      }
      await addDoc(collection(db, 'damageReports'), {
        ...values,
        imageUrl: downloadURL,
        vehicleId: vehicle.id,
        companyId: vehicle.companyId,
        location,
        reportedBy: profile.displayName || profile.email,
        reportDate: serverTimestamp(),
        status: 'Reported',
      });
      toast({ title: 'Damage Reported', description: `Damage to ${location} has been logged.` });
      form.reset();
      onDamageReported();
    } catch (error) {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to report damage.' });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Report Damage: {vehicle.make} {vehicle.model} - {location}</DialogTitle>
          <DialogDescription>Describe the damage and upload a photo if available.</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField name="description" control={form.control} render={({ field }) => (
              <FormItem><FormLabel>Description</FormLabel><FormControl><Textarea placeholder="e.g., Large crack across the windshield" {...field} /></FormControl><FormMessage /></FormItem>
            )} />
            <FormItem>
              <FormLabel>Photo</FormLabel>
              <FormControl><Input type="file" accept="image/*" onChange={handleFileChange} /></FormControl>
              {isUploading && <p className="text-sm text-muted-foreground">Uploading...</p>}
              {form.watch('imageUrl') && !isUploading && <p className="text-sm text-green-500">Image ready for upload.</p>}
            </FormItem>
            <DialogFooter>
              <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button type="submit">Submit Report</Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

const Hotspot = ({ position, name, onClick, isDamaged }: { position: [number, number, number], name: string, onClick: (name: string) => void, isDamaged: boolean }) => {
  return (
    <mesh position={position} onClick={(e) => { e.stopPropagation(); onClick(name); }}>
      <sphereGeometry args={[0.05, 16, 16]} />
      <meshStandardMaterial color={isDamaged ? "blue" : "red"} emissive={isDamaged ? "blue" : "red"} emissiveIntensity={2} toneMapped={false} />
      <Html distanceFactor={10}>
        <div className="pointer-events-none select-none p-1 text-xs bg-black/50 text-white rounded-md">
          {name}
        </div>
      </Html>
    </mesh>
  );
};

function Model({ onPartClick, damageLocations }: { onPartClick: (part: string) => void, damageLocations: Set<string> }) {
  const { scene } = useGLTF('https://vazxmixjsiawhamofees.supabase.co/storage/v1/object/public/models/suv/model.gltf');
  
  // These positions would be fine-tuned for your specific model
  const vehicleParts = [
    { name: 'windshield', position: [0, 0.7, 0.9] as [number, number, number] },
    { name: 'front-bumper', position: [0, 0.3, 2.1] as [number, number, number] },
    { name: 'roof', position: [0, 1.2, 0] as [number, number, number] },
    { name: 'driver-door', position: [-0.9, 0.6, 0.2] as [number, number, number] },
    { name: 'passenger-door', position: [0.9, 0.6, 0.2] as [number, number, number] },
    { name: 'front-left-tire', position: [-0.8, 0.3, 1.5] as [number, number, number] },
    { name: 'front-right-tire', position: [0.8, 0.3, 1.5] as [number, number, number] },
  ];
  
  return (
    <primitive object={scene} scale={1.2}>
      {vehicleParts.map(part => (
        <Hotspot
          key={part.name}
          position={part.position}
          name={part.name}
          onClick={onPartClick}
          isDamaged={damageLocations.has(part.name)}
        />
      ))}
    </primitive>
  );
}

const VehicleViewer = ({ onPartClick, damageLocations }: { onPartClick: (part: string) => void, damageLocations: Set<string> }) => {
  return (
    <div className="h-96 w-full rounded-lg bg-muted/50">
      <Canvas camera={{ position: [5, 2, 5], fov: 25 }}>
        <ambientLight intensity={1.5} />
        <directionalLight position={[10, 10, 5]} intensity={2} />
        <Suspense fallback={null}>
          <Model onPartClick={onPartClick} damageLocations={damageLocations} />
        </Suspense>
        <OrbitControls />
      </Canvas>
    </div>
  );
}
  
export default function VehicleTrackerPage() {
  const profile = useUserProfileStore(state => state.profile);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [damageReports, setDamageReports] = useState<DamageReport[]>([]);
  const [selectedVehicle, setSelectedVehicle] = useState<Vehicle | null>(null);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedPart, setSelectedPart] = useState('');

  const handleVehicleAdded = (newVehicle: Vehicle) => {
    // This function will now be called from the dialog
    setVehicles(prev => [...prev, newVehicle]);
    setSelectedVehicle(newVehicle);
  };

  useEffect(() => {
    if (!profile?.companyId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const qVehicles = query(collection(db, 'vehicles'), where('companyId', '==', profile.companyId));
    const unsubVehicles = onSnapshot(qVehicles, snapshot => {
      const vehicleList = snapshot.docs.map(doc => ({ 
        id: doc.id, 
        ...doc.data(),
        name: doc.data().name || `${doc.data().make} ${doc.data().model} - ${doc.data().numberPlate}`
      } as Vehicle));
      
      setVehicles(vehicleList);

      if (vehicleList.length > 0) {
        if (!selectedVehicle || !vehicleList.find(v => v.id === selectedVehicle.id)) {
          setSelectedVehicle(vehicleList[0]);
        }
      } else {
        setSelectedVehicle(null);
      }
      setLoading(false);
    });

    const qDamage = query(collection(db, 'damageReports'), where('companyId', '==', profile.companyId));
    const unsubDamage = onSnapshot(qDamage, snapshot => {
      setDamageReports(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as DamageReport)));
    });

    return () => {
      unsubVehicles();
      unsubDamage();
    };
  }, [profile, selectedVehicle]);

  const filteredDamageReports = useMemo(() => {
    return selectedVehicle ? damageReports.filter(report => report.vehicleId === selectedVehicle.id) : [];
  }, [damageReports, selectedVehicle]);

  const damageLocations = useMemo(() => new Set(filteredDamageReports.map(r => r.location)), [filteredDamageReports]);

  const handlePartClick = (part: string) => {
    setSelectedPart(part);
    setDialogOpen(true);
  };

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Vehicle Damage Tracker</h1>
          <p className="text-muted-foreground">Manage your vehicle fleet and track damage reports interactively.</p>
        </div>
        {profile?.companyId && <AddVehicleDialog companyId={profile.companyId} onVehicleAdded={handleVehicleAdded} />}
      </div>

      {loading ? <Skeleton className="h-48 w-full" /> : (
        vehicles.length > 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>Select a Vehicle</CardTitle>
              <Select onValueChange={(id) => setSelectedVehicle(vehicles.find(v => v.id === id) || null)} value={selectedVehicle?.id}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {vehicles.map(v => <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </CardHeader>
            {selectedVehicle && (
              <CardContent className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
                
                <VehicleViewer onPartClick={handlePartClick} damageLocations={damageLocations} />
                
                {dialogOpen && (
                    <ReportDamageDialog 
                        vehicle={selectedVehicle} 
                        location={selectedPart} 
                        profile={profile} 
                        onDamageReported={() => setDialogOpen(false)}
                        open={dialogOpen}
                        onOpenChange={setDialogOpen}
                    />
                )}

                <div>
                  <h3 className="text-lg font-semibold mb-2">Damage Reports for {selectedVehicle.numberPlate}</h3>
                  <div className="max-h-96 overflow-y-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Location</TableHead>
                          <TableHead>Description</TableHead>
                          <TableHead>Date</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {filteredDamageReports.length > 0 ? (
                          filteredDamageReports.map(report => (
                            <TableRow key={report.id}>
                              <TableCell className="font-medium">{report.location}</TableCell>
                              <TableCell>{report.description}</TableCell>
                              <TableCell>{report.reportDate ? format((report.reportDate as Timestamp).toDate(), 'PPP') : ''}</TableCell>
                              <TableCell><Badge>{report.status}</Badge></TableCell>
                            </TableRow>
                          ))
                        ) : (
                          <TableRow>
                            <TableCell colSpan={4} className="text-center h-24">No damage reported for this vehicle.</TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              </CardContent>
            )}
          </Card>
        ) : (
          <Card className="text-center py-10">
            <CardHeader>
              <Truck className="mx-auto h-12 w-12 text-muted-foreground" />
              <CardTitle>No Vehicles Found</CardTitle>
              <CardDescription>Get started by adding your first vehicle to the fleet.</CardDescription>
            </CardHeader>
          </Card>
        )
      )}
    </div>
  );
}
