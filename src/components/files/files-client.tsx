"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FolderOpen, Trash2, ExternalLink, FileText, Eye } from "lucide-react";
import { FILE_CATEGORIES, type FileCategory, type TripRole } from "@/constants";
import { canEditOrDeleteOwnResource, canParticipate } from "@/lib/roles";
import { formatLabel } from "@/lib/utils";
import { formatTimestamp } from "@/lib/utils/dates";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { CloudinaryUploader } from "@/components/shared/cloudinary-uploader";

interface FileDTO {
  id: string;
  category: FileCategory;
  title: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  resourceType: string;
  uploadedBy: { id: string; name: string };
  createdAt: string;
}

export function FilesClient({
  tripId,
  currentUserId,
  role,
  timezone,
  files,
}: {
  tripId: string;
  currentUserId: string;
  role: TripRole;
  timezone: string;
  files: FileDTO[];
}) {
  const router = useRouter();
  const canUpload = canParticipate(role);

  const [categoryFilter, setCategoryFilter] = React.useState("all");
  const [uploadCategory, setUploadCategory] = React.useState<FileCategory>("document");
  const [previewFile, setPreviewFile] = React.useState<FileDTO | null>(null);
  const [deletingFile, setDeletingFile] = React.useState<FileDTO | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  async function handleDelete() {
    if (!deletingFile) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/uploads/${deletingFile.id}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        toast.error(data.error || "Unable to delete file");
        return;
      }
      toast.success("File deleted");
      setDeletingFile(null);
      router.refresh();
    } finally {
      setDeleting(false);
    }
  }

  const filtered = files.filter((f) =>
    categoryFilter === "all" ? true : f.category === categoryFilter
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight">Files &amp; Receipts Library</h2>
          <p className="text-sm text-muted-foreground">
            Cabin instructions, booking confirmations, maps, and expense receipts stored
            securely on Cloudinary.
          </p>
        </div>

        <Select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="sm:w-44"
        >
          <option value="all">All categories</option>
          {FILE_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {formatLabel(c)}
            </option>
          ))}
        </Select>
      </div>

      {canUpload ? (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Upload Document or Receipt</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-end gap-4">
            <div className="space-y-1.5 w-44">
              <Label htmlFor="upload-cat">Category</Label>
              <Select
                id="upload-cat"
                value={uploadCategory}
                onChange={(e) => setUploadCategory(e.target.value as FileCategory)}
              >
                {FILE_CATEGORIES.filter((c) => c !== "avatar").map((c) => (
                  <option key={c} value={c}>
                    {formatLabel(c)}
                  </option>
                ))}
              </Select>
            </div>
            <CloudinaryUploader
              tripId={tripId}
              category={uploadCategory}
              accept="image/*,application/pdf"
              label="Upload file (Image or PDF)"
              onUploaded={() => {
                router.refresh();
              }}
            />
          </CardContent>
        </Card>
      ) : null}

      {filtered.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title="No files uploaded yet"
          description="Upload cabin manuals, ferry tickets, or shopping receipts to keep everything accessible to your trip members."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((file) => {
            const isImage = file.mimeType.startsWith("image/");
            const canDelete = canEditOrDeleteOwnResource(
              role,
              currentUserId,
              file.uploadedBy.id
            );

            return (
              <Card key={file.id} className="overflow-hidden flex flex-col">
                <div className="h-40 bg-muted flex items-center justify-center overflow-hidden">
                  {isImage ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={file.url}
                      alt={file.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <FileText className="h-12 w-12 text-primary/60" />
                  )}
                </div>
                <CardContent className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="secondary">{formatLabel(file.category)}</Badge>
                      <span className="text-[11px] text-muted-foreground">
                        {(file.sizeBytes / 1024).toFixed(0)} KB
                      </span>
                    </div>
                    <p className="font-semibold text-sm mt-2 truncate" title={file.title}>
                      {file.title}
                    </p>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      By {file.uploadedBy.name} ·{" "}
                      {formatTimestamp(file.createdAt, timezone)}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-border">
                    <div className="flex items-center gap-1">
                      {isImage ? (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setPreviewFile(file)}
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Preview
                        </Button>
                      ) : null}
                      <Button asChild size="sm" variant="ghost">
                        <a href={file.url} target="_blank" rel="noreferrer">
                          <ExternalLink className="h-3.5 w-3.5" />
                          Open
                        </a>
                      </Button>
                    </div>
                    {canDelete ? (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => setDeletingFile(file)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog
        open={Boolean(previewFile)}
        onOpenChange={(open) => !open && setPreviewFile(null)}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{previewFile?.title}</DialogTitle>
          </DialogHeader>
          {previewFile ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={previewFile.url}
              alt={previewFile.title}
              className="w-full max-h-[70vh] object-contain rounded-xl"
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deletingFile)}
        onOpenChange={(open) => !open && setDeletingFile(null)}
        title="Delete file?"
        description={`Remove "${deletingFile?.title}" from Cloudinary and this trip workspace?`}
        confirmLabel="Delete File"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
