"use client";
import "nprogress/nprogress.css";
import { Logo } from "@/components/logo";
import { SignOutButton } from "@/components/signout-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { navItems } from "@/config/dashboard";
import { cn } from "@/lib/utils";
import { Menu, ChevronDown } from "lucide-react";
import Link from "next/link";
import { Providers, useUserProfileStore } from "./providers";
import LiveDateTime from "./live-date-time";
import { LoadingBar } from "@/components/loading-bar";
import NProgress from "nprogress";

function SidebarNav({ isMobile = false }: { isMobile?: boolean }) {
  const userRole = useUserProfileStore((state) => state.profile?.role);

  const filteredNavItems = navItems.filter((item) => {
    if (item.role) {
      return item.role === userRole;
    }
    return true;
  });

  const handleLinkClick = () => {
    if (isMobile) {
      // Close sheet on mobile, might need a way to control sheet's open state
    }
    NProgress.start();
  };

  return (
    <nav className="grid items-start gap-1 text-sm font-medium">
      {filteredNavItems.map((item) =>
        item.items ? (
          <Collapsible key={item.href} className="grid gap-1">
            <CollapsibleTrigger
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-muted-foreground transition-all hover:text-primary group"
              )}
            >
              <item.icon className="h-4 w-4" />
              {item.title}
              <ChevronDown className="ml-auto h-4 w-4 shrink-0 transition-transform duration-200 group-data-[state=open]:rotate-180" />
            </CollapsibleTrigger>
            <CollapsibleContent className="grid gap-1 pl-7">
              {item.items.map((subItem) => (
                <Link
                  key={subItem.href}
                  href={subItem.href}
                  onClick={handleLinkClick}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-muted-foreground transition-all hover:text-primary"
                  )}
                >
                  <subItem.icon className="h-4 w-4" />
                  {subItem.title}
                </Link>
              ))}
            </CollapsibleContent>
          </Collapsible>
        ) : (
          <Link
            key={item.href}
            href={item.href}
            onClick={handleLinkClick}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2 text-muted-foreground transition-all hover:text-primary"
            )}
          >
            <item.icon className="h-4 w-4" />
            {item.title}
          </Link>
        )
      )}
    </nav>
  );
}

function UserAvatar() {
  const profile = useUserProfileStore((s) => s.profile);
  const getInitials = (name: string | null | undefined) => {
    if (!name) return "U";
    const names = name.split(" ");
    if (names.length > 1) {
      return `${names[0][0]}${names[names.length - 1][0]}`.toUpperCase();
    }
    return name.charAt(0).toUpperCase();
  };
  const displayName = profile?.displayName || profile?.email;

  return (
    <Avatar>
      <AvatarImage src={profile?.photoURL ?? ""} />
      <AvatarFallback>{getInitials(displayName)}</AvatarFallback>
    </Avatar>
  );
}

function UserInfo() {
  const profile = useUserProfileStore((s) => s.profile);
  const displayName = profile?.displayName || profile?.email;

  return (
    <div className="text-right hidden sm:block">
      <div className="font-semibold">{displayName}</div>
      <div className="text-xs text-muted-foreground">{profile?.email}</div>
    </div>
  );
}

function DashboardUI({ children }: { children: React.ReactNode }) {
  return (
    <>
      <LoadingBar />
      <div className="flex min-h-screen w-full flex-col bg-muted/40">
        <aside className="fixed inset-y-0 left-0 z-10 hidden w-60 flex-col border-r bg-background sm:flex">
          <div className="flex h-16 shrink-0 items-center border-b px-6">
            <Logo />
          </div>
          <div className="flex-1 overflow-auto py-4">
            <SidebarNav />
          </div>
        </aside>

        <div className="flex flex-col sm:gap-4 sm:py-4 sm:pl-60">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-4 border-b bg-background px-4 sm:static sm:h-auto sm:border-0 sm:bg-transparent sm:px-6">
            <Sheet>
              <SheetTrigger asChild>
                <Button size="icon" variant="outline" className="sm:hidden">
                  <Menu className="h-5 w-5" />
                  <span className="sr-only">Toggle Menu</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="sm:max-w-xs">
                <div className="flex h-16 shrink-0 items-center px-2 mb-4">
                  <Logo />
                </div>
                <SidebarNav isMobile />
              </SheetContent>
            </Sheet>

            <LiveDateTime />

            <div className="flex items-center gap-4 md:ml-auto ml-auto">
              <ThemeToggle />
              <UserInfo />
              <UserAvatar />
              <SignOutButton />
            </div>
          </header>
          <main className="grid flex-1 items-start gap-4 p-4 sm:px-6 sm:py-0 md:gap-8">
            {children}
          </main>
        </div>
      </div>
    </>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Providers>
      <DashboardUI>{children}</DashboardUI>
    </Providers>
  );
}
