import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { getSessionUser } from "@/lib/auth";
import { connectDB } from "@/lib/mongodb";
import {
  AuthorizationError,
  canEditOrDeleteOwnResource,
  requireTripAccess,
} from "@/lib/permissions";
import { FileModel } from "@/models/File";
import { deleteCloudinaryAsset } from "@/lib/cloudinary";
import { recordAuditLog } from "@/lib/audit";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ fileId: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { fileId } = await context.params;
    if (!mongoose.Types.ObjectId.isValid(fileId)) {
      return NextResponse.json({ error: "Invalid file ID" }, { status: 400 });
    }

    await connectDB();
    const file = await FileModel.findById(fileId);
    if (!file) {
      return NextResponse.json({ error: "File not found" }, { status: 404 });
    }

    if (file.tripId) {
      const { role } = await requireTripAccess(
        file.tripId.toString(),
        user.id,
        "member"
      );
      if (!canEditOrDeleteOwnResource(role, user.id, file.uploadedBy.toString())) {
        return NextResponse.json(
          { error: "You do not have permission to delete this file" },
          { status: 403 }
        );
      }
    } else if (file.uploadedBy.toString() !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    await deleteCloudinaryAsset(file.cloudinaryPublicId, file.resourceType);
    await FileModel.deleteOne({ _id: file._id });

    if (file.tripId) {
      await recordAuditLog({
        tripId: file.tripId.toString(),
        actorId: user.id,
        actorNameSnapshot: user.name,
        actionType: "file_deleted",
        entityType: "file",
        entityId: file._id.toString(),
        description: `${user.name} deleted file: ${file.title}`,
        previousValues: { title: file.title, category: file.category },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    console.error("[Delete File Error]", err);
    return NextResponse.json({ error: "Failed to delete file" }, { status: 500 });
  }
}
