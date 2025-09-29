
"use client";

import { ProfileSetupForm } from "@/components/profile-setup-form";
import AuthLayout from "@/app/(auth)/layout";

export default function ProfileSetupPage() {

  return (
    <AuthLayout>
        <ProfileSetupForm />
    </AuthLayout>
  );
}
