import { useCallback, useState } from "react";
import { toast } from "sonner";

import { useApiClient } from "@/app";

// Mirrors the storage plugin's limits in bos.app.ts; the server still enforces them.
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const ALLOWED_UPLOAD_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];

/** A user-facing reason the file can't be uploaded, or null when it's fine to try. */
export function uploadProblem(file: { name: string; type: string; size: number }): string | null {
  const type = (file.type || "image/png").toLowerCase();
  if (!ALLOWED_UPLOAD_TYPES.includes(type)) {
    return "Only PNG, JPEG, WebP or GIF images can be uploaded.";
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return `This image is ${mb} MB; the limit is ${MAX_UPLOAD_BYTES / (1024 * 1024)} MB. Resize or compress it and try again.`;
  }
  return null;
}

export interface UploadedFile {
  id: string;
  url: string;
  name: string;
}

export function useFileUpload() {
  const apiClient = useApiClient();
  const [uploading, setUploading] = useState(false);

  const uploadFiles = useCallback(
    async (fileList: FileList | File[]): Promise<UploadedFile[]> => {
      const filesToUpload = Array.from(fileList);
      const results: UploadedFile[] = [];

      setUploading(true);
      try {
        for (const file of filesToUpload) {
          const problem = uploadProblem(file);
          if (problem) {
            toast.error(`Can't upload ${file.name}`, { description: problem, duration: 10000 });
            continue;
          }
          try {
            const contentType = file.type || "image/png";
            const uploadReq = await apiClient.storage.requestUpload({
              filename: file.name,
              contentType,
              sizeBytes: file.size,
            });

            const uploadRes = await fetch(uploadReq.presignedUrl, {
              method: "PUT",
              body: file,
              headers: { "Content-Type": contentType },
            });

            if (!uploadRes.ok) {
              throw new Error(`Upload failed with status ${uploadRes.status}`);
            }

            const asset = await apiClient.storage.confirmUpload({ key: uploadReq.key });

            results.push({ id: asset.id, url: asset.publicUrl, name: file.name });
          } catch (error) {
            toast.error(`Failed to upload ${file.name}`, {
              description: error instanceof Error ? error.message : "Upload failed",
              duration: 10000,
            });
          }
        }
      } finally {
        setUploading(false);
      }

      return results;
    },
    [apiClient],
  );

  const uploadSingle = useCallback(
    async (file: File): Promise<UploadedFile | null> => {
      const results = await uploadFiles([file]);
      return results[0] ?? null;
    },
    [uploadFiles],
  );

  return { uploadFiles, uploadSingle, uploading };
}
