"use client";

import { useAuth } from "@/components/auth-provider";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function ProtectedRoute({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background">
        <div className="flex animate-pulse items-center gap-2">
            <div className="h-10 w-10 rounded-full bg-muted"></div>
            <div className="h-6 w-48 rounded bg-muted"></div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
