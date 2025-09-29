'use client';

import React, { useEffect, useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Users, Truck, Wrench, Package } from 'lucide-react';
import { collection, onSnapshot, query, where, doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useUserProfileStore } from '../../providers';
import type { UserProfile, Vehicle, StoreroomItem } from '@/lib/types';
import { Skeleton } from '@/components/ui/skeleton';
import { DndContext, useDraggable, DragOverlay, useDroppable, type DragEndEvent } from '@dnd-kit/core';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

type Resource = (UserProfile | Vehicle | StoreroomItem) & { type: string; id: string };
type AssignedResource = {
  id: string; // Firestore doc id for the assignment
  resourceId: string;
  zone: string;
  resource: Resource;
};

// An individual resource item in the list
const ResourceItem = React.forwardRef<HTMLDivElement, { resource: Resource; isOverlay?: boolean }>(({ resource, isOverlay, ...props }, ref) => {
  const displayName = 'displayName' in resource ? (resource.displayName || resource.email) : resource.name;

  return (
    <div
      ref={ref}
      {...props}
      className={cn(
        "p-2 bg-background rounded-md border shadow-sm flex items-center gap-2",
        isOverlay ? "cursor-grabbing" : "cursor-grab active:cursor-grabbing"
      )}
    >
      <p className="text-sm font-medium truncate">{displayName}</p>
    </div>
  );
});
ResourceItem.displayName = 'ResourceItem';


const DraggableResourceItem = ({ resource }: { resource: Resource }) => {
  const { attributes, listeners, setNodeRef, transform } = useDraggable({
    id: resource.id,
    data: { resource: resource },
  });

  const style = transform
    ? {
        transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
      }
    : undefined;

  return (
    <ResourceItem
      ref={setNodeRef}
      style={style}
      resource={resource}
      {...listeners}
      {...attributes}
    />
  );
};


// A list of resources
const ResourceList = ({ items, assignedIds, loading, icon: Icon, title, type }: { items: (UserProfile|Vehicle|StoreroomItem)[], assignedIds: Set<string>, loading: boolean, icon: React.ElementType, title: string, type: string }) => {
    const unassignedItems = items.filter(item => 'id' in item && item.id && !assignedIds.has(item.id));
    
    return (
        <AccordionItem value={title}>
            <AccordionTrigger className="text-lg font-semibold">
            <div className="flex items-center gap-2">
                <Icon className="h-5 w-5" />
                {title}
            </div>
            </AccordionTrigger>
            <AccordionContent className="p-1">
            <div className="p-2 bg-muted/50 rounded-lg h-48 overflow-y-auto space-y-2">
                {loading ? (
                  Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)
                ) : unassignedItems.length > 0 ? (
                    unassignedItems.map(item => <DraggableResourceItem key={item.id} resource={{...item, type}} />)
                ) : (
                <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground p-4">
                    <Package className="h-8 w-8 mb-2"/>
                    <p className="text-sm">All {title.toLowerCase()} are assigned.</p>
                </div>
                )}
            </div>
            </AccordionContent>
        </AccordionItem>
    );
};


const DroppableZone = ({ id, children, isOver }: { id: string, children: React.ReactNode, isOver: boolean }) => {
    const { setNodeRef } = useDroppable({ id });
    return (
        <div ref={setNodeRef} className={cn(
            "p-2 h-full border-2 border-dashed rounded-md transition-colors min-h-[250px]",
            isOver ? "border-primary bg-primary/10" : "border-muted-foreground/20"
        )}>
            {children}
        </div>
    );
};


export default function ResourceTrackerPage() {
  const profile = useUserProfileStore(state => state.profile);
  const { toast } = useToast();
  const [personnel, setPersonnel] = useState<UserProfile[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [tools, setTools] = useState<StoreroomItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeResource, setActiveResource] = useState<Resource | null>(null);
  const [overId, setOverId] = useState<string | null>(null);

  const [assignedResources, setAssignedResources] = useState<AssignedResource[]>([]);

  const siteZones = ['Site Office', 'Workshop', 'Laydown Area', 'Field Operations'];
  
  const { setNodeRef: setUnassignedNodeRef } = useDroppable({ id: 'Unassigned' });

  const allResources = useMemo(() => {
    const p: Resource[] = personnel.map(item => ({ ...item, id: item.uid, type: 'Personnel' }));
    const v: Resource[] = vehicles.map(item => ({ ...item, type: 'Vehicles' }));
    const t: Resource[] = tools.map(item => ({ ...item, type: 'Tools' }));
    return [...p, ...v, ...t];
  }, [personnel, vehicles, tools]);
  
  const allResourcesMap = useMemo(() => new Map(allResources.map(r => [r.id, r])), [allResources]);


  useEffect(() => {
    if (!profile?.companyId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const companyId = profile.companyId;

    const unsubPersonnel = onSnapshot(query(collection(db, 'users'), where('companyId', '==', companyId)), (snapshot) => {
      setPersonnel(snapshot.docs.map(doc => ({ uid: doc.id, id: doc.id, ...doc.data() } as UserProfile)));
    });

    const unsubVehicles = onSnapshot(query(collection(db, 'vehicles'), where('companyId', '==', companyId)), (snapshot) => {
      setVehicles(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Vehicle)));
    });

    const unsubTools = onSnapshot(query(collection(db, 'storeroomItems'), where('companyId', '==', companyId)), (snapshot) => {
      setTools(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as StoreroomItem)));
    });
    
    const unsubAssignments = onSnapshot(query(collection(db, 'resourceAssignments'), where('companyId', '==', companyId)), (snapshot) => {
        const assignmentsData = snapshot.docs.map(doc => {
            const data = doc.data();
            const resource = allResourcesMap.get(data.resourceId);
            return resource ? {
                id: doc.id,
                resourceId: data.resourceId,
                zone: data.zone,
                resource,
            } : null;
        }).filter((item): item is AssignedResource => item !== null);
        setAssignedResources(assignmentsData);
        if(allResourcesMap.size > 0 || snapshot.docs.length === 0) setLoading(false);
    });

    return () => {
      unsubPersonnel();
      unsubVehicles();
      unsubTools();
      unsubAssignments();
    };

  }, [profile, allResourcesMap]);


  const assignedIds = new Set(assignedResources.map(ar => ar.resourceId));


  function handleDragStart(event: any) {
    const draggedResource = event.active.data.current?.resource as Resource;
    setActiveResource(draggedResource ?? null);
  }

  function handleDragOver(event: any) {
    const { over } = event;
    setOverId(over ? over.id : null);
  }
  
  async function handleDragEnd(event: DragEndEvent) {
    const { over, active } = event;
    setActiveResource(null);
    setOverId(null);

    const resource = active.data.current?.resource as Resource | undefined;
    if (!over || !resource || !profile?.companyId) {
        return;
    }
    
    const targetZone = over.id as string;
    const existingAssignment = assignedResources.find(ar => ar.resourceId === resource.id);
    
    try {
        const resourceName = 'displayName' in resource ? (resource.displayName || resource.email) : resource.name;
        
        if (targetZone === 'Unassigned') {
            if (existingAssignment) {
                await deleteDoc(doc(db, 'resourceAssignments', existingAssignment.id));
                toast({ title: "Resource Unassigned", description: `${resourceName} returned to available list.` });
            }
        } else {
            const assignmentData = {
                companyId: profile.companyId,
                resourceId: resource.id,
                resourceType: resource.type,
                zone: targetZone,
                resourceName: resourceName,
            };
            
            await setDoc(doc(db, 'resourceAssignments', resource.id), assignmentData, { merge: true });

            toast({ title: "Resource Assigned", description: `${resourceName} assigned to ${targetZone}.` });
        }
    } catch (error) {
        console.error("Error updating assignment:", error);
        toast({ variant: 'destructive', title: "Assignment Failed", description: "Could not save the resource assignment." });
    }
  }

  const resourceCategories = [
    { name: 'Personnel', icon: Users, items: personnel, type: 'Personnel' },
    { name: 'Vehicles', icon: Truck, items: vehicles, type: 'Vehicles' },
    { name: 'Tools', icon: Wrench, items: tools, type: 'Tools' },
  ];

  return (
    <DndContext onDragStart={handleDragStart} onDragOver={handleDragOver} onDragEnd={handleDragEnd}>
        <div className="flex flex-col gap-8 h-full">
        <div>
            <h1 className="text-3xl font-bold tracking-tight">Interactive Resource Tracker</h1>
            <p className="text-muted-foreground">
            Drag and drop resources to allocate them to different site zones.
            </p>
        </div>

        <div className="flex-grow grid grid-cols-1 lg:grid-cols-4 gap-8">
            {/* Sidebar */}
            <div ref={setUnassignedNodeRef} className="lg:col-span-1 flex flex-col gap-4">
              <Card>
                  <CardHeader>
                  <CardTitle>Available Resources</CardTitle>
                  <CardDescription>Drag items from here to a site zone.</CardDescription>
                  </CardHeader>
                  <CardContent>
                  <Accordion type="multiple" defaultValue={['Personnel']}>
                      {resourceCategories.map((category) => (
                          <ResourceList 
                              key={category.name}
                              title={category.name}
                              icon={category.icon}
                              items={category.items}
                              type={category.type}
                              assignedIds={assignedIds}
                              loading={loading}
                          />
                      ))}
                  </Accordion>
                  </CardContent>
              </Card>
            </div>


            {/* Main Content Area */}
            <div className="lg:col-span-3">
              <Card className="h-full">
                  <CardHeader>
                  <CardTitle>Site Layout</CardTitle>
                  <CardDescription>Assign resources by dropping them into a zone below.</CardDescription>
                  </CardHeader>
                  <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {siteZones.map(zone => (
                      <Card key={zone} className="flex flex-col">
                          <CardHeader className="text-center">
                              <CardTitle className="text-lg">{zone}</CardTitle>
                          </CardHeader>
                          <CardContent className="flex-grow bg-muted/30 rounded-b-lg p-2">
                              <DroppableZone id={zone} isOver={overId === zone}>
                                  <div className="space-y-2">
                                  {assignedResources
                                  .filter(ar => ar.zone === zone)
                                  .map(ar => <DraggableResourceItem key={ar.resourceId} resource={ar.resource} />)
                                  }
                                  {assignedResources.filter(ar => ar.zone === zone).length === 0 && (
                                      <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
                                          <p>Drop resources here</p>
                                      </div>
                                  )}
                                  </div>
                              </DroppableZone>
                          </CardContent>
                      </Card>
                  ))}
                  </CardContent>
              </Card>
            </div>
        </div>
        </div>
        <DragOverlay>
            {activeResource ? <ResourceItem resource={activeResource} isOverlay /> : null}
      </DragOverlay>
    </DndContext>
  );
}
