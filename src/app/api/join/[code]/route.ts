import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { joinTripByShareCode } from "@/lib/services/trip-service";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(
        { error: "Please sign in or create an account to join this trip" },
        { status: 401 }
      );
    }

    const { code } = await context.params;
    const result = await joinTripByShareCode(code, user.id, user.name);
    return NextResponse.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unable to join trip via invite link";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
