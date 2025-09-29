"use client";
import { useAuth } from "@/components/auth-provider";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Skeleton } from "@/components/ui/skeleton";

export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      if (user) {
        router.replace("/dashboard");
      } else {
        router.replace("/login");
      }
    }
  }, [user, loading, router]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background">
      <div data-testid="loading-skeleton" className="flex animate-pulse items-center gap-2">
        <div className="h-10 w-10 rounded-full bg-muted"></div>
        <div className="h-6 w-48 rounded bg-muted"></div>
      </div>
    </div>
  );
}
