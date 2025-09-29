
"use client";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { toolCards } from "@/config/dashboard";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useUserProfileStore } from "../providers";

export default function DashboardPage() {
  const profile = useUserProfileStore((s) => s.profile);

  const displayName = profile?.displayName || profile?.email;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Welcome back, {displayName}!</h1>
        <p className="text-muted-foreground">
          Here are your tools to ensure site safety and compliance.
        </p>
      </div>

      <div className="grid gap-4 md:gap-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {toolCards.map((tool) => (
          <Link href={tool.href} key={tool.slug} className="group">
            <Card className="h-full hover:border-primary transition-colors">
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-base font-medium">
                  {tool.title}
                </CardTitle>
                <tool.icon className="h-5 w-5 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  {tool.description}
                </p>
                <div className="flex items-center gap-2 text-xs text-primary font-semibold pt-4 opacity-0 group-hover:opacity-100 transition-opacity">
                    Open Tool <ArrowRight className="h-4 w-4" />
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}

    