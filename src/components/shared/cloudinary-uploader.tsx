"use client";

import * as React from "react";
import { Upload, Loader2, X, FileText } from "lucide-react";
import { toast } from "sonner";
import type { FileCategory } from "@/constants";
import { Button } from "@/components/ui/button";

export interface UploadedFileResult {
  fileId: string;
  url: string;
  cloudinaryPublicId: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

interface CloudinaryUploaderProps {
  tripId?: string;
  category: FileCategory;
  accept?: string;
  label?: string;
  currentUrl?: string;
  onUploaded: (result: UploadedFileResult) => void;
  onClear?: () => void;
}

export function CloudinaryUploader({
  tripId,
  category,
  accept = "image/*,application/pdf",
  label = "Upload file",
  currentUrl,
  onUploaded,
  onClear,
}: CloudinaryUploaderProps) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = React.useState(false);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const signRes = await fetch("/api/uploads/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tripId,
          category,
          mimeType: file.type,
          sizeBytes: file.size,
        }),
      });

      const signData = (await signRes.json()) as {
        error?: string;
        cloudName?: string;
        apiKey?: string;
        timestamp?: number;
        signature?: string;
        folder?: string;
        resourceType?: "image" | "raw";
      };

      if (!signRes.ok || !signData.signature || !signData.cloudName) {
        throw new Error(signData.error || "Unable to prepare upload");
      }

      const formData = new FormData();
      formData.append("file", file);
      formData.append("api_key", signData.apiKey ?? "");
      formData.append("timestamp", String(signData.timestamp));
      formData.append("signature", signData.signature);
      formData.append("folder", signData.folder ?? "");

      const uploadUrl = `https://api.cloudinary.com/v1_1/${signData.cloudName}/${signData.resourceType}/upload`;
      const cloudRes = await fetch(uploadUrl, {
        method: "POST",
        body: formData,
      });

      const cloudData = (await cloudRes.json()) as {
        secure_url?: string;
        public_id?: string;
        error?: { message?: string };
      };

      if (!cloudRes.ok || !cloudData.secure_url || !cloudData.public_id) {
        throw new Error(cloudData.error?.message || "Cloudinary upload failed");
      }

      const recordRes = await fetch("/api/uploads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tripId,
          category,
          title: file.name,
          originalName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          cloudinaryPublicId: cloudData.public_id,
          url: cloudData.secure_url,
          resourceType: signData.resourceType,
        }),
      });

      const recordData = (await recordRes.json()) as {
        error?: string;
        file?: { id: string; url: string; cloudinaryPublicId: string };
      };

      if (!recordRes.ok || !recordData.file) {
        throw new Error(recordData.error || "Failed to register file");
      }

      onUploaded({
        fileId: recordData.file.id,
        url: recordData.file.url,
        cloudinaryPublicId: recordData.file.cloudinaryPublicId,
        originalName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
      });
      toast.success("File uploaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  }

  const isPdf = currentUrl?.toLowerCase().endsWith(".pdf");

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={handleFileChange}
        className="hidden"
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
        >
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Upload className="h-4 w-4" />
          )}
          {uploading ? "Uploading..." : label}
        </Button>

        {currentUrl && onClear ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClear}
            className="text-muted-foreground"
          >
            <X className="h-3.5 w-3.5" />
            Remove
          </Button>
        ) : null}
      </div>

      {currentUrl ? (
        <div className="mt-2 inline-flex items-center gap-2 rounded-lg border border-border bg-muted/40 p-2">
          {isPdf ? (
            <a
              href={currentUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 text-xs font-medium text-primary underline"
            >
              <FileText className="h-4 w-4" />
              View attached PDF
            </a>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={currentUrl}
              alt="Uploaded preview"
              className="h-16 w-24 rounded-md object-cover"
            />
          )}
        </div>
      ) : null}
    </div>
  );
}
