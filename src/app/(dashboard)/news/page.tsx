
"use client";

import React, { useEffect, useState } from "react";
import { useUserProfileStore } from "../providers";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { db, storage } from "@/lib/firebase";
import {
  addDoc,
  collection,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import type { NewsArticle } from "@/lib/types";
import { format } from "date-fns";
import Image from "next/image";
import { Skeleton } from "@/components/ui/skeleton";

function CreateNewsArticle() {
  const { toast } = useToast();
  const profile = useUserProfileStore((state) => state.profile);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setImage(e.target.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim() || !profile) {
      toast({
        variant: "destructive",
        title: "Missing fields",
        description: "Please fill out both title and content.",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      let imageUrl: string | undefined = undefined;
      if (image) {
        const imageRef = ref(storage, `news-images/${Date.now()}_${image.name}`);
        await uploadBytes(imageRef, image);
        imageUrl = await getDownloadURL(imageRef);
      }

      await addDoc(collection(db, "news"), {
        title,
        content,
        imageUrl,
        authorId: profile.uid,
        authorName: profile.displayName || profile.email,
        createdAt: serverTimestamp(),
      });

      toast({
        title: "Article Published",
        description: "Your news article has been successfully published.",
      });

      // Reset form
      setTitle("");
      setContent("");
      setImage(null);
    } catch (error) {
      console.error("Error publishing article:", error);
      toast({
        variant: "destructive",
        title: "Publishing Failed",
        description: "There was an error publishing your article.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Create News Article</CardTitle>
        <CardDescription>
          Write and publish a new article for clients to see.
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit}>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Your article title"
              disabled={isSubmitting}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="content">Content</Label>
            <Textarea
              id="content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write your article content here..."
              rows={10}
              disabled={isSubmitting}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="image">Featured Image (Optional)</Label>
            <Input
              id="image"
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              disabled={isSubmitting}
            />
          </div>
        </CardContent>
        <CardFooter>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Publishing..." : "Publish Article"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}

function NewsArticleList() {
  const [articles, setArticles] = useState<NewsArticle[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, "news"), orderBy("createdAt", "desc"));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const articlesData = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        })) as NewsArticle[];
        setArticles(articlesData);
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching news articles:", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="space-y-8">
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (articles.length === 0) {
    return (
      <div className="text-center text-muted-foreground py-10">
        <p>No news articles have been published yet.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {articles.map((article) => (
        <Card key={article.id} className="overflow-hidden">
          {article.imageUrl && (
            <div className="relative h-64 w-full">
                <Image
                src={article.imageUrl}
                alt={article.title}
                fill
                className="object-cover"
                />
            </div>
          )}
          <CardHeader>
            <CardTitle>{article.title}</CardTitle>
            <CardDescription>
              By {article.authorName} on{" "}
              {article.createdAt
                ? format(article.createdAt.toDate(), "MMMM d, yyyy")
                : "..."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap">{article.content}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

export default function NewsPage() {
  const profile = useUserProfileStore((state) => state.profile);
  const isAdmin = profile?.role === "admin";

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">News & Updates</h1>
        <p className="text-muted-foreground">
          Stay up-to-date with the latest news and announcements.
        </p>
      </div>
      {isAdmin && <CreateNewsArticle />}
      <NewsArticleList />
    </div>
  );
}

    