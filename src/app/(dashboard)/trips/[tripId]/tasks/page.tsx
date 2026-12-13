import { requirePageUser } from "@/lib/auth";
import { requireTripAccess } from "@/lib/permissions";
import { listTasks } from "@/lib/services/operations-service";
import { TasksClient } from "@/components/tasks/tasks-client";

export default async function TripTasksPage({
  params,
}: {
  params: Promise<{ tripId: string }>;
}) {
  const user = await requirePageUser();
  const { tripId } = await params;
  const { role } = await requireTripAccess(tripId, user.id, "viewer");
  const data = await listTasks(tripId, user.id, false);

  return (
    <TasksClient
      tripId={tripId}
      currentUserId={user.id}
      role={role}
      timezone={user.timezone}
      members={data.members}
      tasks={data.tasks}
    />
  );
}
