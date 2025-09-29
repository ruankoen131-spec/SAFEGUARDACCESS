
"use client";

// A simple component for displaying code blocks
export function CodeBlock({ children }: { children: React.ReactNode }) {
  return (
    <pre className="bg-muted p-4 rounded-md text-sm text-muted-foreground overflow-x-auto">
      <code>{children}</code>
    </pre>
  );
}
