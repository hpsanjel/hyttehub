import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { FILE_CATEGORIES } from "@/constants";
import { getSessionUser } from "@/lib/auth";
import {
  generateSignedUploadParams,
  isCloudinaryConfigured,
} from "@/lib/cloudinary";
import { AuthorizationError, requireTripAccess } from "@/lib/permissions";

const signRequestSchema = z.object({
  tripId: z.string().optional(),
  category: z.enum(FILE_CATEGORIES).default("other"),
  mimeType: z.string().min(1),
  sizeBytes: z.coerce.number().int().positive(),
});

export async function POST(request: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (!isCloudinaryConfigured()) {
      return NextResponse.json(
        {
          error:
            "Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.",
        },
        { status: 503 }
      );
    }

    const body = await request.json();
    const parsed = signRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid upload metadata" },
        { status: 400 }
      );
    }

    const { tripId, category, mimeType, sizeBytes } = parsed.data;

    if (tripId) {
      await requireTripAccess(tripId, user.id, "member");
    }

    const signed = generateSignedUploadParams({
      tripId,
      userId: user.id,
      category,
      mimeType,
      sizeBytes,
    });

    return NextResponse.json(signed);
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    const message = err instanceof Error ? err.message : "Failed to sign upload";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
