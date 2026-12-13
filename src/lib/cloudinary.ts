import { v2 as cloudinary } from "cloudinary";
import {
  ALLOWED_UPLOAD_MIME_TYPES,
  MAX_UPLOAD_SIZE_BYTES,
  type FileCategory,
} from "@/constants";

export function isCloudinaryConfigured(): boolean {
  return Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
}

function configureCloudinary() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error(
      "Cloudinary environment variables are not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET."
    );
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true,
  });

  return { cloudName, apiKey, apiSecret };
}

export function validateUploadMetadata(mimeType: string, sizeBytes: number): void {
  if (
    !ALLOWED_UPLOAD_MIME_TYPES.includes(
      mimeType as (typeof ALLOWED_UPLOAD_MIME_TYPES)[number]
    )
  ) {
    throw new Error(
      "Unsupported file type. Allowed formats: JPEG, PNG, WebP, GIF, and PDF."
    );
  }

  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_UPLOAD_SIZE_BYTES) {
    throw new Error("File size must be between 1 byte and 10 MB.");
  }
}

export interface SignedUploadParams {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  resourceType: "image" | "raw";
}

export function generateSignedUploadParams(options: {
  tripId?: string;
  userId: string;
  category: FileCategory;
  mimeType: string;
  sizeBytes: number;
}): SignedUploadParams {
  validateUploadMetadata(options.mimeType, options.sizeBytes);
  const { cloudName, apiKey, apiSecret } = configureCloudinary();

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = options.tripId
    ? `hyttehub/trips/${options.tripId}/${options.category}`
    : `hyttehub/users/${options.userId}/${options.category}`;
  const resourceType: "image" | "raw" =
    options.mimeType === "application/pdf" ? "raw" : "image";

  const paramsToSign = {
    folder,
    timestamp,
  };

  const signature = cloudinary.utils.api_sign_request(paramsToSign, apiSecret);

  return {
    cloudName,
    apiKey,
    timestamp,
    signature,
    folder,
    resourceType,
  };
}

export async function deleteCloudinaryAsset(
  publicId: string,
  resourceType: "image" | "raw" | "video" | "auto" = "image"
): Promise<void> {
  if (!isCloudinaryConfigured()) {
    return;
  }
  configureCloudinary();
  await cloudinary.uploader.destroy(publicId, {
    resource_type: resourceType === "auto" ? "image" : resourceType,
  });
}
