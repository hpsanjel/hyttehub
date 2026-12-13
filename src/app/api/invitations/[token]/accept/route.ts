import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { acceptInvitation } from "@/lib/services/trip-service";
import { AuthorizationError } from "@/lib/permissions";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Please sign in to accept this invitation" }, { status: 401 });
    }

    const { token } = await context.params;
    const result = await acceptInvitation(token, user.id, user.name, user.email);
    return NextResponse.json(result);
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    const message = err instanceof Error ? err.message : "Unable to accept invitation";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
