
"use client";

import * as React from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { FileUp, Send, X } from "lucide-react";
import { useUserProfileStore } from "@/app/(dashboard)/providers";
import type { ToolCardItem } from "@/config/dashboard";
import * as flows from "@/ai/flows";
import Image from "next/image";


type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
};

const Thinking = () => {
  const colors = [
    "bg-red-500",
    "bg-orange-500",
    "bg-yellow-500",
    "bg-green-500",
    "bg-teal-500",
    "bg-cyan-500",
    "bg-blue-500",
    "bg-indigo-500",
    "bg-purple-500",
    "bg-pink-500",
  ];

  return (
    <div className="flex items-start gap-3 justify-start">
      <Avatar className="h-8 w-8">
        <AvatarImage src="https://iili.io/K5JcLEN.md.png" alt="Wilson AI" />
        <AvatarFallback>W</AvatarFallback>
      </Avatar>
      <div className="p-3 rounded-lg bg-muted flex items-center justify-center space-x-1.5 h-[40px]">
        {colors.map((color, index) => (
          <div
            key={index}
            className={cn(
              "w-1.5 h-6 rounded-full animate-pulse",
              color
            )}
            style={{ animationDelay: `${index * 100}ms` }}
          />
        ))}
      </div>
    </div>
  );
};

const AnimatedWilsonTitle = () => {
  const name = "Wilson";
  return (
    <span className="ai-consultant-title">
      AI Consultant ({name.split("").map((char, index) => (
        <span
          key={index}
          className="wilson-char"
          style={{ animationDelay: `${index * 0.1}s` }}
        >
          {char}
        </span>
      ))})
    </span>
  );
};


export function AiChatInterface({ tool }: { tool: ToolCardItem }) {
  const profile = useUserProfileStore((s) => s.profile);
  const [messages, setMessages] = React.useState<Message[]>([]);
  const [input, setInput] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [uploadedDocument, setUploadedDocument] = React.useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = React.useState<string | null>(null);

  const { toast } = useToast();
  const messagesEndRef = React.useRef<HTMLDivElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);


  const getInitials = (name: string | null | undefined) => {
    if (!name) return "U";
    const names = name.split(" ");
    if (names.length > 1) {
      return `${names[0][0]}${names[names.length - 1][0]}`.toUpperCase();
    }
    return name.charAt(0).toUpperCase();
  };

  React.useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) { // 2MB limit
        toast({
          variant: "destructive",
          title: "File too large",
          description: "Please select a file smaller than 2MB.",
        });
        return;
      }
      const reader = new FileReader();
      reader.onload = (loadEvent) => {
        setUploadedDocument(loadEvent.target?.result as string);
        setUploadedFileName(file.name);
        toast({
          title: "File ready",
          description: `${file.name} will be sent with your next message.`,
        });
      };
      reader.onerror = () => {
         toast({
          variant: "destructive",
          title: "Error reading file",
          description: "Could not read the selected file.",
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const removeFile = () => {
    setUploadedDocument(null);
    setUploadedFileName(null);
    if(fileInputRef.current) {
        fileInputRef.current.value = "";
    }
  };


  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() && !uploadedDocument) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: input.trim(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setIsLoading(true);

    try {
      const flowFunction = flows[tool.flow as keyof typeof flows];
      if (typeof flowFunction !== 'function') {
        throw new Error(`Flow function '${tool.flow}' not found.`);
      }

      const flowInput: Record<string, any> = { query: input.trim() };
      if (uploadedDocument) {
        flowInput.uploadedDocument = uploadedDocument;
        removeFile();
      }

      const result = await flowFunction(flowInput);

      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: result.advice || JSON.stringify(result, null, 2),
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (error) {
      console.error("AI flow error:", error);
      const errorMessage = error instanceof Error ? error.message : "An unknown error occurred.";
      const assistantMessage: Message = {
        id: (Date.now() + 1).toString(),
        role: "assistant",
        content: `Sorry, I encountered an error: ${errorMessage}`,
      };
      setMessages((prev) => [...prev, assistantMessage]);
      toast({
        variant: "destructive",
        title: "Error",
        description: errorMessage,
      });
    } finally {
      setIsLoading(false);
    }
  };
  
  const hasFileUpload = tool.inputs?.some(input => input.type === 'file');


  return (
    <Card className="w-full h-[70vh] flex flex-col">
      <CardHeader className="flex-shrink-0">
        <div className="flex items-center gap-3">
          <Avatar>
             <AvatarImage src="https://iili.io/K5JcLEN.md.png" alt="Wilson AI" />
            <AvatarFallback>W</AvatarFallback>
          </Avatar>
          <div>
            <p className="font-semibold"><AnimatedWilsonTitle /></p>
            <p className="text-sm text-muted-foreground">Online</p>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex-grow overflow-auto p-4 space-y-4">
        {messages.length === 0 && !isLoading ? (
            <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground p-4">
                <Avatar className="w-24 h-24 mb-4">
                  <AvatarImage src="https://iili.io/K5JcLEN.md.png" alt="Wilson AI" />
                  <AvatarFallback>W</AvatarFallback>
                </Avatar>
                <p className="text-lg font-semibold">Start the conversation with Wilson</p>
                <p className="max-w-md">Ask me anything about South African OHS, COID, NEMA, and related acts. You can also upload a document for context-specific questions.</p>
            </div>
        ) : (
            messages.map((message) => (
            <div
                key={message.id}
                className={cn(
                "flex items-start gap-3",
                message.role === "user" ? "justify-end" : "justify-start"
                )}
            >
                {message.role === "assistant" && (
                <Avatar className="h-8 w-8">
                    <AvatarImage src="https://iili.io/K5JcLEN.md.png" alt="Wilson AI" />
                    <AvatarFallback>W</AvatarFallback>
                </Avatar>
                )}
                <div
                className={cn(
                    "max-w-sm md:max-w-md lg:max-w-2xl rounded-2xl p-3 px-4 whitespace-pre-wrap shadow-sm",
                    message.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted"
                )}
                >
                {message.content}
                </div>
                {message.role === "user" && (
                <Avatar className="h-8 w-8">
                    <AvatarImage src={profile?.photoURL} />
                    <AvatarFallback>
                        {getInitials(profile?.displayName)}
                    </AvatarFallback>
                </Avatar>
                )}
            </div>
            ))
        )}
        {isLoading && <Thinking />}
        <div ref={messagesEndRef} />
      </CardContent>

      <CardFooter className="p-4 border-t flex-shrink-0 flex flex-col items-start gap-2">
         {uploadedFileName && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground bg-muted p-2 rounded-lg">
                <span>Attachment: {uploadedFileName}</span>
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={removeFile}>
                    <X className="h-4 w-4"/>
                </Button>
            </div>
          )}
        <form
          onSubmit={handleSendMessage}
          className="flex w-full items-center space-x-2"
        >
          {hasFileUpload && (
            <>
                <Button 
                    type="button" 
                    variant="ghost" 
                    size="icon" 
                    onClick={() => fileInputRef.current?.click()}
                    aria-label="Upload document"
                >
                    <FileUp className="h-5 w-5" />
                </Button>
                <input 
                    type="file" 
                    ref={fileInputRef} 
                    className="hidden" 
                    accept=".doc,.docx,.pdf,.txt"
                    onChange={handleFileChange} 
                />
            </>
          )}

          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your message..."
            disabled={isLoading}
          />
          <Button type="submit" size="icon" disabled={isLoading || (!input.trim() && !uploadedDocument)}>
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </CardFooter>
    </Card>
  );
}
