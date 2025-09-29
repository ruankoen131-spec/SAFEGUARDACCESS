
"use client";
import { Skeleton } from "@/components/ui/skeleton";
import { useEffect, useState } from "react";


export default function LiveDateTime() {
  const [dateTime, setDateTime] = useState('');

  useEffect(() => {
    // Set initial date-time on client-side to avoid hydration mismatch
    setDateTime(new Date().toLocaleString());

    const timer = setInterval(() => {
      setDateTime(new Date().toLocaleString());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  if (!dateTime) {
    return <Skeleton className="h-6 w-48" />;
  }

  return (
    <div className="hidden sm:flex items-center gap-2 text-sm">
      <span>{dateTime}</span>
    </div>
  );
}
