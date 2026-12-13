import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import { fileRecordSchema } from "@/lib/validations/operations";
import { AuthorizationError, requireTripAccess } from "@/lib/permissions";
import { FileModel } from "@/models/File";
import { recordAuditLog } from "@/lib/audit";

export async function POST(request: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = fileRecordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid file metadata" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    if (data.tripId) {
      await requireTripAccess(data.tripId, user.id, "member");
    }

    await connectDB();
    const fileDoc = await FileModel.create({
      tripId: data.tripId || undefined,
      uploadedBy: user.id,
      category: data.category,
      title: data.title,
      originalName: data.originalName,
      mimeType: data.mimeType,
      sizeBytes: data.sizeBytes,
      cloudinaryPublicId: data.cloudinaryPublicId,
      url: data.url,
      resourceType: data.resourceType,
      linkedEntityType: data.linkedEntityType,
      linkedEntityId: data.linkedEntityId || undefined,
    });

    if (data.tripId) {
      await recordAuditLog({
        tripId: data.tripId,
        actorId: user.id,
        actorNameSnapshot: user.name,
        actionType: data.category === "receipt" ? "receipt_uploaded" : "file_uploaded",
        entityType: "file",
        entityId: fileDoc._id.toString(),
        description: `${user.name} uploaded ${data.category}: ${data.title}`,
        metadata: {
          category: data.category,
          mimeType: data.mimeType,
          sizeBytes: data.sizeBytes,
        },
      });
    }

    return NextResponse.json(
      {
        file: {
          id: fileDoc._id.toString(),
          title: fileDoc.title,
          url: fileDoc.url,
          category: fileDoc.category,
          cloudinaryPublicId: fileDoc.cloudinaryPublicId,
          mimeType: fileDoc.mimeType,
          sizeBytes: fileDoc.sizeBytes,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error("[Upload Record Error]", err);
    return NextResponse.json({ error: "Failed to save file record" }, { status: 500 });
  }
}
