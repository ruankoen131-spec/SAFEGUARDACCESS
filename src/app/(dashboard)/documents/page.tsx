
"use client";

import { useUserProfileStore } from "../providers";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { db, functions } from "@/lib/firebase";
import {
  collection,
  onSnapshot,
  query,
  where,
  type Timestamp,
  doc,
  updateDoc,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { DownloadCloud, FileText, UploadCloud, PlusCircle } from "lucide-react";
import React, { useEffect, useState, useMemo } from "react";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";

type DocumentCategory =
  | "Safety"
  | "Quality"
  | "Environment"
  | "HR"
  | "Toolbox Talks";
const categories: DocumentCategory[] = [
  "Safety",
  "Quality",
  "Environment",
  "HR",
  "Toolbox Talks",
];

type DocumentFile = {
  id: string;
  name: string;
  url?: string;
  category: DocumentCategory;
  section: string;
  subSection: string;
  createdAt: Timestamp;
  status: "processing" | "completed" | "failed";
};

function DocumentUpload() {
  const profile = useUserProfileStore((state) => state.profile);
  const [file, setFile] = useState<File | null>(null);
  const [category, setCategory] = useState<DocumentCategory>("Safety");

  const [allDocs, setAllDocs] = useState<DocumentFile[]>([]);

  const [selectedSection, setSelectedSection] = useState("");
  const [newSection, setNewSection] = useState("");

  const [selectedSubSection, setSelectedSubSection] = useState("");
  const [newSubSection, setNewSubSection] = useState("");

  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const { toast } = useToast();
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!profile?.companyId) return;
    const q = query(
      collection(db, "documents"),
      where("companyId", "==", profile.companyId)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(
        (doc) => ({ id: doc.id, ...doc.data() } as DocumentFile)
      );
      setAllDocs(docs);
    });
    return () => unsubscribe();
  }, [profile?.companyId]);

  const sections = useMemo(() => {
    const uniqueSections = new Set(
      allDocs
        .filter((doc) => doc.category === category)
        .map((doc) => doc.section)
    );
    return Array.from(uniqueSections);
  }, [allDocs, category]);

  const subSections = useMemo(() => {
    if (!selectedSection || selectedSection === "add_new") return [];
    const uniqueSubSections = new Set(
      allDocs
        .filter(
          (doc) =>
            doc.category === category && doc.section === selectedSection
        )
        .map((doc) => doc.subSection)
    );
    return Array.from(uniqueSubSections);
  }, [allDocs, category, selectedSection]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const selected = e.target.files[0];
      if (selected.size > 10 * 1024 * 1024) {
        // 10MB limit
        toast({
          variant: "destructive",
          title: "File too large",
          description: "Please select a file smaller than 10MB.",
        });
        return;
      }
      setFile(selected);
    }
  };

  const resetForm = () => {
    setFile(null);
    setSelectedSection("");
    setNewSection("");
    setSelectedSubSection("");
    setNewSubSection("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const finalSection = (
      selectedSection === "add_new" ? newSection.trim() : selectedSection
    ).trim();
    const finalSubSection = (
      selectedSubSection === "add_new"
        ? newSubSection.trim()
        : selectedSubSection
    ).trim();

    if (!file || !finalSection || !finalSubSection || !profile?.companyId) {
      toast({
        variant: "destructive",
        title: "Missing Information",
        description:
          "Please select a file and specify a section and sub-section.",
      });
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);

    try {
      // 1. Call the Cloud Function to get a signed URL
      const createDocument = httpsCallable(
        functions,
        "createDocumentAndGetUploadUrl"
      );
      const result = await createDocument({
        fileName: file.name,
        category,
        section: finalSection,
        subSection: finalSubSection,
      });

      const { url, documentId } = (result.data as any) as {
        url: string;
        documentId: string;
      };

      // 2. Upload the file to the signed URL using fetch
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", url, true);
      xhr.setRequestHeader("Content-Type", "application/octet-stream");

      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const percentage = (event.loaded / event.total) * 100;
          setUploadProgress(percentage);
        }
      };

      xhr.onload = async () => {
        if (xhr.status === 200) {
          // 3. Update the document status in Firestore to 'completed'
          const docRef = doc(db, "documents", documentId);
          await updateDoc(docRef, { status: "completed" });
          toast({
            title: "Upload Successful",
            description: `${file.name} has been uploaded.`,
          });
        } else {
          throw new Error(`Upload failed with status: ${xhr.status}`);
        }
        resetForm();
        setIsUploading(false);
      };

      xhr.onerror = async () => {
        const docRef = doc(db, "documents", documentId);
        await updateDoc(docRef, { status: "failed" });
        toast({
          variant: "destructive",
          title: "Upload Failed",
          description: "An error occurred during the file upload.",
        });
        setIsUploading(false);
      };

      xhr.send(file);
    } catch (error) {
      console.error("Error getting signed URL or during upload:", error);
      toast({
        variant: "destructive",
        title: "Upload Failed",
        description:
          error instanceof Error
            ? error.message
            : "Could not initiate file upload.",
      });
      setIsUploading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Upload Document</CardTitle>
        <CardDescription>
          Upload documents to the library. Select existing sections or create
          new ones to keep things organized.
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="category">Category</Label>
              <Select
                value={category}
                onValueChange={(value) =>
                  setCategory(value as DocumentCategory)
                }
                disabled={isUploading}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="file">Document File</Label>
              <Input
                id="file"
                ref={fileInputRef}
                type="file"
                accept=".doc,.docx,.pdf,.DOC,.DOCX,.PDF"
                onChange={handleFileChange}
                disabled={isUploading}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="section">Section</Label>
              <div className="flex gap-2">
                <Select
                  value={selectedSection}
                  onValueChange={setSelectedSection}
                  disabled={isUploading}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select or create a section..." />
                  </SelectTrigger>
                  <SelectContent>
                    {sections.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                    <SelectItem value="add_new">
                      <span className="flex items-center gap-2">
                        <PlusCircle className="h-4 w-4" /> Add New Section
                      </span>
                    </SelectItem>
                  </SelectContent>
                </Select>
                {selectedSection === "add_new" && (
                  <Input
                    placeholder="New section name"
                    value={newSection}
                    onChange={(e) => setNewSection(e.target.value)}
                    disabled={isUploading}
                  />
                )}
              </div>
            </div>
            {selectedSection && (
              <div className="space-y-2">
                <Label htmlFor="subSection">Sub-section</Label>
                <div className="flex gap-2">
                  <Select
                    value={selectedSubSection}
                    onValueChange={setSelectedSubSection}
                    disabled={isUploading}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select or create sub-section..." />
                    </SelectTrigger>
                    <SelectContent>
                      {subSections.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s}
                        </SelectItem>
                      ))}
                      <SelectItem value="add_new">
                        <span className="flex items-center gap-2">
                          <PlusCircle className="h-4 w-4" /> Add New
                          Sub-section
                        </span>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  {selectedSubSection === "add_new" && (
                    <Input
                      placeholder="New sub-section name"
                      value={newSubSection}
                      onChange={(e) => setNewSubSection(e.target.value)}
                      disabled={isUploading}
                    />
                  )}
                </div>
              </div>
            )}
          </div>
          {isUploading && <Progress value={uploadProgress} className="w-full" />}
        </CardContent>
        <CardFooter>
          <Button type="submit" disabled={isUploading || !file}>
            {isUploading ? (
              `Uploading... ${Math.round(uploadProgress)}%`
            ) : (
              <>
                <UploadCloud className="mr-2 h-4 w-4" /> Upload
              </>
            )}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

function DocumentList({ category }: { category: DocumentCategory }) {
  const profile = useUserProfileStore((state) => state.profile);
  const [documents, setDocuments] = useState<DocumentFile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile?.companyId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const q = query(
      collection(db, "documents"),
      where("category", "==", category),
      where("companyId", "==", profile.companyId)
    );
    const unsubscribe = onSnapshot(
      q,
      (querySnapshot) => {
        const docsData: DocumentFile[] = [];
        querySnapshot.forEach((doc) => {
          docsData.push({ id: doc.id, ...doc.data() } as DocumentFile);
        });
        // Sort by section, then sub-section
        docsData.sort((a, b) => {
          if (a.section < b.section) return -1;
          if (a.section > b.section) return 1;
          if (a.subSection < b.subSection) return -1;
          if (a.subSection > b.subSection) return 1;
          return 0;
        });
        setDocuments(docsData);
        setLoading(false);
      },
      (error) => {
        console.error(`Error fetching ${category} documents:`, error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [category, profile]);

  const groupedBySection = useMemo(() => {
    return documents.reduce((acc, doc) => {
      (acc[doc.section] = acc[doc.section] || []).push(doc);
      return acc;
    }, {} as Record<string, DocumentFile[]>);
  }, [documents]);

  if (loading) {
    return (
      <div className="space-y-4 p-4">
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  }

  if (documents.length === 0) {
    return (
      <div className="text-center p-10 text-muted-foreground">
        <FileText className="h-12 w-12 mx-auto mb-4" />
        <p className="font-semibold">No Documents Found</p>
        <p className="text-sm">
          There are no documents in the '{category}' category yet.
        </p>
      </div>
    );
  }

  return (
    <Accordion
      type="multiple"
      className="w-full"
      defaultValue={Object.keys(groupedBySection)}
    >
      {Object.entries(groupedBySection).map(([section, sectionDocs]) => {
        const groupedBySubSection = sectionDocs.reduce((acc, doc) => {
          (acc[doc.subSection] = acc[doc.subSection] || []).push(doc);
          return acc;
        }, {} as Record<string, DocumentFile[]>);

        return (
          <AccordionItem value={section} key={section}>
            <AccordionTrigger className="text-lg font-semibold">
              {section}
            </AccordionTrigger>
            <AccordionContent>
              <Accordion
                type="multiple"
                className="w-full pl-4"
                defaultValue={Object.keys(groupedBySubSection)}
              >
                {Object.entries(groupedBySubSection).map(
                  ([subSection, subSectionDocs]) => (
                    <AccordionItem value={subSection} key={subSection}>
                      <AccordionTrigger>{subSection}</AccordionTrigger>
                      <AccordionContent>
                        <ul className="space-y-2 pt-2">
                          {subSectionDocs.map((doc) => (
                            <li
                              key={doc.id}
                              className="flex items-center justify-between p-2 rounded-md hover:bg-muted/50 transition-colors"
                            >
                              <div className="flex items-center gap-2">
                                <FileText className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                                <span className="truncate">{doc.name}</span>
                              </div>
                               {doc.status === 'completed' && doc.url ? (
                                <Button variant="ghost" size="sm" asChild>
                                  <a
                                    href={doc.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    download={doc.name}
                                  >
                                    <DownloadCloud className="mr-2 h-4 w-4" />
                                    Download
                                  </a>
                                </Button>
                               ) : (
                                <span className="text-sm text-muted-foreground">{doc.status}...</span>
                               )}
                            </li>
                          ))}
                        </ul>
                      </AccordionContent>
                    </AccordionItem>
                  )
                )}
              </Accordion>
            </AccordionContent>
          </AccordionItem>
        );
      })}
    </Accordion>
  );
}

export default function DocumentsPage() {
  const profile = useUserProfileStore((state) => state.profile);
  const isAdmin = profile?.role === "admin";

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Document Library</h1>
        <p className="text-muted-foreground">
          Access and manage all safety-related documents for your company.
        </p>
      </div>

      {isAdmin && <DocumentUpload />}

      <Card>
        <CardHeader>
          <CardTitle>Company Documents</CardTitle>
          <CardDescription>Browse documents by category.</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="Safety" className="w-full">
            <TabsList className="grid w-full grid-cols-2 md:grid-cols-5">
              {categories.map((cat) => (
                <TabsTrigger key={cat} value={cat}>
                  {cat}
                </TabsTrigger>
              ))}
            </TabsList>
            {categories.map((cat) => (
              <TabsContent key={cat} value={cat} className="mt-4">
                <DocumentList category={cat} />
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
