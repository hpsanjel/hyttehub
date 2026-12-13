import { requirePageUser } from "@/lib/auth";
import { requireTripAccess } from "@/lib/permissions";
import { listTripFiles } from "@/lib/services/operations-service";
import { FilesClient } from "@/components/files/files-client";

export default async function TripFilesPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const user = await requirePageUser();
  const { tripId } = await params;
  const { role } = await requireTripAccess(tripId, user.id, "viewer");
  const files = await listTripFiles(tripId, user.id);

  return (
    <FilesClient
      tripId={tripId}
      currentUserId={user.id}
      role={role}
      timezone={user.timezone}
      files={files}
    />
  );
}
