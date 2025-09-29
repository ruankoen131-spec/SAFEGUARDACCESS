
"use client";

import { useAuth } from "@/components/auth-provider";
import { Skeleton } from "@/components/ui/skeleton";
import { db } from "@/lib/firebase";
import type { UserProfile } from "@/lib/types";
import {
  doc,
  onSnapshot,
  setDoc,
  serverTimestamp,
  getDoc,
  type Timestamp,
} from "firebase/firestore";
import { usePathname, useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import { create } from "zustand";

interface UserProfileState {
  profile: UserProfile | null;
  setProfile: (profile: UserProfile | null) => void;
}

export const useUserProfileStore = create<UserProfileState>((set) => ({
  profile: null,
  setProfile: (profile) => set({ profile }),
}));

// Helper: normalize raw Firestore data into a safe UserProfile
function normalizeUserProfile(data: any, uid: string): UserProfile {
    const toDate = (timestamp: any): Date | null => {
        if (!timestamp) return null;
        if (timestamp instanceof Date) return timestamp;
        if (typeof timestamp.toDate === 'function') return timestamp.toDate();
        return null;
    }

  return {
    uid,
    email: data?.email ?? "",
    firstName: data?.firstName ?? "",
    lastName: data?.lastName ?? "",
    displayName: data?.displayName ?? "",
    cellNumber: data?.cellNumber ?? "",
    photoURL: data?.photoURL ?? "",
    profileComplete: data?.profileComplete ?? false,
    summarizedSkills: data?.summarizedSkills ?? "",
    createdAt: toDate(data?.createdAt) ?? new Date(),
    role: data?.role === "admin" ? "admin" : "client",
    subscriptionStatus: data?.subscriptionStatus ?? "inactive",
    companyName: data?.companyName ?? "New Company",
    companyId: data?.companyId ?? uid,
    aiToolsUsageLimit: data?.aiToolsUsageLimit ?? 0,
    aiConsultantUsageLimit: data?.aiConsultantUsageLimit ?? 0,
    lastPaymentDate: toDate(data?.lastPaymentDate),
    subscriptionDueDate: toDate(data?.subscriptionDueDate),
    lastPaymentStatus: data?.lastPaymentStatus ?? "",
    lastPaymentUpdate: toDate(data?.lastPaymentUpdate),
  };
}

const FullScreenLoader = () => (
    <div className="flex min-h-screen w-full flex-col">
        <header className="sticky top-0 flex h-16 items-center gap-4 border-b bg-background px-4 md:px-6 z-10">
          <Skeleton className="h-8 w-48" />
          <div className="ml-auto flex items-center gap-4">
            <Skeleton className="h-8 w-8 rounded-full" />
            <Skeleton className="h-8 w-8" />
          </div>
        </header>
        <div className="flex h-full flex-grow">
          <aside className="hidden md:block w-60 border-r p-4">
            <Skeleton className="h-10 mb-4" />
            <Skeleton className="h-8 mb-2" />
            <Skeleton className="h-8 mb-2" />
            <Skeleton className="h-8 mb-2" />
          </aside>
          <main className="flex flex-1 flex-col gap-4 p-4 md:gap-8 md:p-8">
            <Skeleton className="h-48" />
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Skeleton className="h-32" />
              <Skeleton className="h-32" />
              <Skeleton className="h-32" />
              <Skeleton className="h-32" />
            </div>
          </main>
        </div>
      </div>
)

export function Providers({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const { profile, setProfile } = useUserProfileStore();
  const [profileLoading, setProfileLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return; // Wait for Firebase Auth to initialize

    if (!user) {
      // If no user, clear profile and redirect to login
      setProfile(null);
      setProfileLoading(false);
      // Allow access to auth pages without redirecting
      if (!pathname.startsWith('/login') && !pathname.startsWith('/signup') && !pathname.startsWith('/reset-password')) {
         router.replace("/login");
      }
      return;
    }

    const userDocRef = doc(db, "users", user.uid);

    const unsubscribe = onSnapshot(
      userDocRef,
      async (docSnap) => {
        let userProfileData;
        if (!docSnap.exists()) {
           console.log("User doc doesn't exist, creating one...");
           const newUserProfileData: Omit<UserProfile, 'createdAt'> & { createdAt: any } = {
                uid: user.uid,
                email: user.email ?? "",
                role: "client",
                profileComplete: false,
                createdAt: serverTimestamp(),
                subscriptionStatus: "inactive",
                companyId: user.uid,
                companyName: user.displayName ? `${user.displayName}'s Company` : "New Company",
                displayName: user.displayName ?? "",
            };
            try {
                await setDoc(userDocRef, newUserProfileData, { merge: true });
                // We don't set the profile yet, we let the snapshot listener pick it up on the next fire
            } catch (err) {
                console.error("Error creating user profile:", err);
                setProfileLoading(false);
            }
        } else {
            userProfileData = docSnap.data();
            const safeProfile = normalizeUserProfile(userProfileData, docSnap.id);
            setProfile(safeProfile);

            if (!safeProfile.profileComplete && pathname !== "/profile-setup") {
                router.replace("/profile-setup");
            }
        }
        setProfileLoading(false);
      },
      (error) => {
        console.error("Error fetching user profile:", error);
        setProfile(null);
        setProfileLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user, authLoading, pathname, router, setProfile]);

  const isLoading = authLoading || profileLoading;

  if (isLoading) {
    return <FullScreenLoader />;
  }

  // This prevents rendering children when a redirect is imminent
  if (!profile && !authLoading && user) {
     return <FullScreenLoader />;
  }
  
  if (profile && !profile.profileComplete && pathname !== "/profile-setup") {
    return <FullScreenLoader />;
  }

  return <>{children}</>;
}
