"use client";

import * as React from "react";
import { UploadCloud, File as FileIcon, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";
import { useToast } from "@/hooks/use-toast";

interface UploadProps extends React.HTMLAttributes<HTMLDivElement> {
  onFileSelect: (file: File | null) => void;
  accept?: string;
  maxSize?: number; // in MB
}

const Upload = React.forwardRef<HTMLDivElement, UploadProps>(
  ({ className, onFileSelect, accept, maxSize = 10, ...props }, ref) => {
    const { toast } = useToast();
    const [dragging, setDragging] = React.useState(false);
    const [file, setFile] = React.useState<File | null>(null);
    const inputRef = React.useRef<HTMLInputElement>(null);

    const handleFile = (selectedFile: File) => {
      if (maxSize && selectedFile.size > maxSize * 1024 * 1024) {
        toast({
          variant: "destructive",
          title: "File too large",
          description: `Please select a file smaller than ${maxSize}MB.`,
        });
        return;
      }
      setFile(selectedFile);
      onFileSelect(selectedFile);
    };

    const handleDragEnter = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setDragging(false);
    };

    const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      // Required to allow drop
    };

    const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setDragging(false);
      if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        handleFile(e.dataTransfer.files[0]);
        e.dataTransfer.clearData();
      }
    };
    
    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files[0]) {
        handleFile(e.target.files[0]);
      }
    };

    const removeFile = () => {
      setFile(null);
      onFileSelect(null);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    };

    return (
      <div
        ref={ref}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        className={cn(
          "relative w-full rounded-lg border-2 border-dashed p-6 text-center transition-all duration-200",
          dragging ? "border-primary bg-primary/10" : "border-muted-foreground/30 hover:border-primary/50",
          className
        )}
        {...props}
      >
        <input
          ref={inputRef}
          type="file"
          className="hidden"
          onChange={handleInputChange}
          accept={accept}
        />
        {file ? (
          <div className="flex flex-col items-center justify-center gap-2">
            <FileIcon className="h-10 w-10 text-primary" />
            <p className="font-medium truncate">{file.name}</p>
            <p className="text-sm text-muted-foreground">
              {(file.size / 1024 / 1024).toFixed(2)} MB
            </p>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="absolute top-2 right-2 h-6 w-6"
              onClick={removeFile}
            >
              <X className="h-4 w-4" />
              <span className="sr-only">Remove file</span>
            </Button>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-2">
            <UploadCloud className="h-10 w-10 text-muted-foreground" />
            <p className="text-muted-foreground">
              <Button
                type="button"
                variant="link"
                className="p-0 h-auto"
                onClick={() => inputRef.current?.click()}
              >
                Click to upload
              </Button>{" "}
              or drag and drop
            </p>
            <p className="text-xs text-muted-foreground">
              {accept ? `${accept.toUpperCase()}` : "Any file type"} up to {maxSize}MB
            </p>
          </div>
        )}
      </div>
    );
  }
);
Upload.displayName = "Upload";

export { Upload };
