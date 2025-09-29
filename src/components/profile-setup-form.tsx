"use client";

import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/auth-provider";
import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useToast } from "@/hooks/use-toast";
import { enrichUserProfile } from "@/ai/flows/enrich-user-profile";
import { doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { useUserProfileStore } from "@/app/(dashboard)/providers";
import type { UserProfile } from "@/lib/types";
import Link from "next/link";
import { Home, Loader2 } from "lucide-react";

export function ProfileSetupForm() {
  const { user } = useAuth();
  const router = useRouter();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const { profile, setProfile } = useUserProfileStore();

  const [formState, setFormState] = useState({
    firstName: "",
    lastName: "",
    cellNumber: "",
    companyName: "",
  });
  const [freeformResponses, setFreeformResponses] = useState("");

  useEffect(() => {
    if (profile) {
      setFormState({
        firstName: profile.firstName || "",
        lastName: profile.lastName || "",
        cellNumber: profile.cellNumber || "",
        companyName: profile.companyName || "",
      });
    }
  }, [profile]);

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormState((prevState) => ({
      ...prevState,
      [name]: value,
    }));
  };

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user || !profile) return;
    setIsLoading(true);

    const { firstName, lastName, cellNumber, companyName } = formState;
    const displayName = `${firstName} ${lastName}`.trim();

    if (!firstName || !lastName || !cellNumber || !companyName) {
      toast({
        variant: "destructive",
        title: "Missing Information",
        description: "Please fill out all personal and company details.",
      });
      setIsLoading(false);
      return;
    }

    const dataToUpdate: Partial<UserProfile> = {
      ...formState,
      displayName,
      profileComplete: true,
    };

    try {
      if (freeformResponses.trim()) {
        const result = await enrichUserProfile({ freeformResponses });
        dataToUpdate.summarizedSkills = result.summarizedSkills;
      }

      const userDocRef = doc(db, "users", user.uid);
      await setDoc(userDocRef, dataToUpdate, { merge: true });

      const updatedProfile = { ...profile, ...dataToUpdate } as UserProfile;
      setProfile(updatedProfile);

      toast({
        title: "Profile Updated",
        description: "Your profile has been successfully updated.",
      });

      router.replace("/dashboard");
    } catch (error) {
      console.error("Error updating profile:", error);
      toast({
        variant: "destructive",
        title: "Update Failed",
        description: "Failed to update profile. Please try again.",
      });
    } finally {
      setIsLoading(false);
    }
  }

  if (!profile) {
    return (
      <div className="flex items-center justify-center h-48">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <Card className="w-full max-w-2xl shadow-lg">
      <CardHeader>
        <CardTitle>Your Profile</CardTitle>
        <CardDescription>
          Keep your details up-to-date. Your expertise summary will be updated
          if you provide new text.
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="firstName">First Name</Label>
              <Input
                id="firstName"
                name="firstName"
                placeholder="John"
                required
                disabled={isLoading}
                value={formState.firstName}
                onChange={handleInputChange}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lastName">Last Name</Label>
              <Input
                id="lastName"
                name="lastName"
                placeholder="Doe"
                required
                disabled={isLoading}
                value={formState.lastName}
                onChange={handleInputChange}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email">Email Address</Label>
            <Input
              id="email"
              name="email"
              type="email"
              value={user?.email ?? ""}
              readOnly
              disabled
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="cellNumber">Cell Number</Label>
            <Input
              id="cellNumber"
              name="cellNumber"
              placeholder="e.g., 0821234567"
              required
              disabled={isLoading}
              value={formState.cellNumber}
              onChange={handleInputChange}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="companyName">Company Name</Label>
            <Input
              id="companyName"
              name="companyName"
              placeholder="e.g., ACME Inc."
              required
              disabled={isLoading}
              value={formState.companyName}
              onChange={handleInputChange}
            />
          </div>

          <div className="flex flex-col space-y-1.5 pt-4">
            <Label htmlFor="freeformResponses">
              Update Your Site Safety Expertise
            </Label>
            <CardDescription>
              To help us connect you with relevant safety tasks, please describe
              your expertise and experience in site safety. Your skills summary
              will be re-generated.
            </CardDescription>
            <Textarea
              id="freeformResponses"
              name="freeformResponses"
              placeholder="e.g., Certified Safety Professional (CSP) with 10+ years experience in construction site safety management..."
              rows={6}
              disabled={isLoading}
              value={freeformResponses}
              onChange={(e) => setFreeformResponses(e.target.value)}
            />
            {profile?.summarizedSkills && (
              <div className="text-sm text-muted-foreground pt-2">
                <p className="font-medium">Current AI-Summarized Skills:</p>
                <p className="italic">{profile.summarizedSkills}</p>
              </div>
            )}
          </div>
        </CardContent>
        <CardFooter className="flex justify-between">
          <Button type="submit" disabled={isLoading}>
            {isLoading ? "Saving..." : "Save Profile"}
          </Button>
          <Link href="/dashboard">
            <Button variant="outline" className="flex items-center">
              <Home className="mr-2 h-4 w-4" />
              Home
            </Button>
          </Link>
        </CardFooter>
      </form>
    </Card>
  );
}
