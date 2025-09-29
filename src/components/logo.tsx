import { ShieldCheck } from "lucide-react";

export function Logo() {
  return (
    <div className="flex items-center gap-2">
      <ShieldCheck className="h-8 w-8 text-primary" />
      <h1 className="text-xl font-bold tracking-tight text-foreground">
        SafeGuard Access
      </h1>
    </div>
  );
}
