
"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { toolCards } from "@/config/dashboard";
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
import { useToast } from "@/hooks/use-toast";
import { Skeleton } from "@/components/ui/skeleton";
import { BrainCircuit, Download, Save, FileUp, AlertCircle } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useUserProfileStore } from "../../providers";
import { AiChatInterface } from "@/components/ai-chat-interface";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import NProgress from "nprogress";


// Dynamically import all AI flows
import * as flows from "@/ai/flows";


export default function ToolPage() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;
  const tool = toolCards.find((t) => t.slug === slug);
  const profile = useUserProfileStore((s) => s.profile);

  const { toast } = useToast();
  const [isLoading, setIsLoading] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);
  const [result, setResult] = React.useState<Record<string, any> | null>(null);
  const [fileDataUris, setFileDataUris] = React.useState<Record<string, string | null>>({});

  // If the tool has a dedicated page, it should be handled by its own page file,
  // not this dynamic slug page. This check prevents this page from rendering
  // for tools that have a custom UI.
  if (tool && tool.interfaceType === 'page') {
    // This component should not render for 'page' type tools.
    // The router should have already directed to the specific page.
    // We can show a loading or error state, or redirect if needed,
    // though ideally Next.js file-based routing handles this.
    return (
       <div className="flex items-center justify-center h-full">
            <div className="text-center">
                <BrainCircuit className="mx-auto h-12 w-12 text-muted-foreground animate-pulse" />
                <p className="mt-4 text-muted-foreground">Redirecting to tool page...</p>
            </div>
        </div>
    );
  }


  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, inputName: string) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (loadEvent) => {
        setFileDataUris((prev) => ({
          ...prev,
          [inputName]: loadEvent.target?.result as string,
        }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!tool || !tool.flow) return;

    NProgress.start();
    setIsLoading(true);
    setResult(null);

    const formData = new FormData(event.currentTarget);
    const inputData: Record<string, any> = {};
    
    try {
      for (const input of tool.inputs || []) {
        const value = formData.get(input.name);

        if (input.type === 'file') {
          if (input.name === 'photoDataUris') {
            // Ensure photoDataUris is always an array
            inputData[input.name] = fileDataUris[input.name] ? [fileDataUris[input.name]] : [];
          } else {
            inputData[input.name] = fileDataUris[input.name];
          }
        } else if (input.type === 'checkbox') {
          inputData[input.name] = formData.get(input.name) === 'on';
        } else if (input.name === "requiredPpe" || input.name === "personnel") {
          if (typeof value === 'string' && value.trim() !== '') {
            inputData[input.name] = value.split(',').map(item => item.trim()).filter(Boolean);
          } else {
            inputData[input.name] = [];
          }
        } else {
          inputData[input.name] = value;
        }
      }

      const flowFunction = flows[tool.flow as keyof typeof flows];
      if (typeof flowFunction !== "function") {
        throw new Error(`Flow function '${tool.flow}' not found.`);
      }
      const response = await flowFunction(inputData);
      setResult(response);
      toast({
        title: "Generation Complete",
        description: "Your result is ready below.",
      });
    } catch (error) {
      console.error("Error running AI flow:", error);
      toast({
        variant: "destructive",
        title: "An Error Occurred",
        description:
          error instanceof Error ? error.message : "Could not process your request. Please try again.",
      });
    } finally {
      setIsLoading(false);
      NProgress.done();
    }
  };
  
  const pdfOutputKey = tool?.outputs?.find(key => 
    key.toLowerCase().includes("pdf") || key.toLowerCase().includes("document")
  );

  const handleSaveDocument = async () => {
    if (!result || !pdfOutputKey || !tool || !profile) return;

    NProgress.start();
    setIsSaving(true);
    
    try {
      const { saveDocument } = flows;
      const fileName = `${tool.slug}-${Date.now()}.pdf`;
      
      await saveDocument({
        documentData: result[pdfOutputKey],
        fileName: fileName,
        tool: tool.title,
        userId: profile.uid,
      });

      toast({
        title: "Document Saved",
        description: `${fileName} has been saved to your document library.`,
      });
    } catch (error) {
       console.error("Error saving document:", error);
      toast({
        variant: "destructive",
        title: "Save Failed",
        description:
          error instanceof Error ? error.message : "Could not save the document.",
      });
    } finally {
      setIsSaving(false);
      NProgress.done();
    }
  };

  if (!tool) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center p-8 border-dashed border-2 border-muted-foreground/30 rounded-lg">
          <AlertCircle className="mx-auto h-12 w-12 text-muted-foreground" />
          <h2 className="mt-4 text-xl font-semibold">Tool Not Found</h2>
          <p className="mt-2 text-muted-foreground">
            The tool you are looking for does not exist or has been moved.
          </p>
          <Button onClick={() => router.push('/dashboard')} className="mt-6">
            Go to Dashboard
          </Button>
        </div>
      </div>
    );
  }
  
  const pageContent = () => {
    if (tool.interfaceType === 'chat') {
      return <AiChatInterface tool={tool} />;
    }
    return (
      <div className="grid gap-8 md:grid-cols-2">
        {/* Input form */}
        <Card>
          <CardHeader>
            <CardTitle>Input Data</CardTitle>
            <CardDescription>
              Provide the necessary information for the AI to process.
            </CardDescription>
          </CardHeader>
          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-4">
              {tool.inputs?.map((input) => (
                <div key={input.name} className="space-y-2">
                  <Label htmlFor={input.name}>{input.label}</Label>

                  {input.type === "textarea" ? (
                    <Textarea
                      id={input.name}
                      name={input.name}
                      placeholder={input.placeholder}
                      required={input.required ?? false}
                      rows={3}
                    />
                  ) : input.type === "file" ? (
                    <div className="flex items-center gap-2">
                      <Input
                        id={input.name}
                        name={input.name}
                        type="file"
                        accept={input.accept}
                        onChange={(e) => handleFileChange(e, input.name)}
                        required={input.required ?? false}
                        className="flex-grow"
                      />
                       {fileDataUris[input.name] && (
                        <span className="text-sm text-muted-foreground">File selected.</span>
                      )}
                    </div>
                  ) : input.type === "checkbox" ? (
                    <div className="flex items-center space-x-2 h-10">
                      <Checkbox id={input.name} name={input.name} />
                      <Label
                        htmlFor={input.name}
                        className="text-sm font-medium leading-none"
                      >
                        {input.label}
                      </Label>
                    </div>
                  ) : input.type === "select" ? (
                    <Select name={input.name} required={input.required ?? false}>
                        <SelectTrigger>
                          <SelectValue placeholder={input.placeholder || "Select an option"} />
                        </SelectTrigger>
                        <SelectContent>
                          {input.options?.map((option) => (
                            <SelectItem key={option} value={option}>
                              {option}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                  ) : (
                    <Input
                      id={input.name}
                      name={input.name}
                      type={input.type || "text"}
                      placeholder={input.placeholder}
                      required={input.required ?? false}
                      defaultValue={input.type === 'number' ? '4' : ''}
                    />
                  )}
                </div>
              ))}
            </CardContent>
            <CardFooter>
              <Button type="submit" isLoading={isLoading}>
                {isLoading ? (
                  "Analyzing..."
                ) : (
                  <>
                    <BrainCircuit className="mr-2 h-4 w-4" /> Generate
                  </>
                )}
              </Button>
            </CardFooter>
          </form>
        </Card>

        {/* Output results */}
        <Card>
          <CardHeader>
            <CardTitle>AI Generated Result</CardTitle>
            <CardDescription>
              The output from the AI analysis will appear here.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-6 w-1/4" />
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-6 w-1/3" />
                <Skeleton className="h-20 w-full" />
              </div>
            ) : result ? (
              <div className="space-y-6 text-sm">
                {pdfOutputKey && typeof result[pdfOutputKey] === "string" && result[pdfOutputKey].startsWith("data:application/pdf;base64,") ? (
                  <div className="space-y-4">
                    <div className="aspect-h-1 aspect-w-1 md:aspect-h-4 md:aspect-w-3 bg-muted rounded-md overflow-hidden">
                      <iframe
                        src={result[pdfOutputKey]}
                        className="w-full h-full"
                        style={{ minHeight: '600px' }}
                        title="Generated PDF Preview"
                      />
                    </div>
                    <div className="flex gap-2">
                      <Button asChild variant="outline">
                        <a href={result[pdfOutputKey]} download={`${tool.slug}.pdf`}>
                          <Download className="mr-2 h-4 w-4" />
                          Download PDF
                        </a>
                      </Button>
                      <Button onClick={handleSaveDocument} isLoading={isSaving}>
                        {isSaving ? "Saving..." : <><Save className="mr-2 h-4 w-4" /> Save to Documents</>}
                      </Button>
                    </div>
                  </div>
                ) : (
                  Object.keys(result).map((key) => (
                    <div key={key}>
                      <h3 className="font-semibold text-base capitalize mb-2">
                        {key.replace(/([A-Z])/g, " $1")}
                      </h3>
                      <div className="p-4 bg-muted rounded-md whitespace-pre-wrap font-mono text-muted-foreground">
                        {typeof result[key] === "object"
                          ? JSON.stringify(result[key], null, 2)
                          : String(result[key])}
                      </div>
                    </div>
                  ))
                )}
              </div>
            ) : (
              <div className="text-center text-muted-foreground py-10">
                <BrainCircuit className="mx-auto h-12 w-12" />
                <p className="mt-4">
                  Your results will be displayed here once generated.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    );
  };
  
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">{tool.title}</h1>
        <p className="text-muted-foreground">{tool.description}</p>
      </div>
      {pageContent()}
    </div>
  );
}
