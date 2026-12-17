import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/auth/requireApiRole";
import { ROLES } from "@/lib/auth/roles";
import { getNotifications, markNotificationsSeen } from "@/lib/adminNotifications";

const ALL_ROLES = [ROLES.ADMIN, ROLES.ASSISTANT, ROLES.VIEWER];

// The bell's feed. Never cached: it's polled while the CRM is open.
export async function GET() {
  const auth = await requireApiRole(ALL_ROLES);
  if (auth.error) return auth.error;
  try {
    return NextResponse.json(await getNotifications(auth.session), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("getNotifications failed:", error);
    return NextResponse.json({ error: "No se pudieron cargar las notificaciones." }, { status: 502 });
  }
}

// "Marcar todo como leído". Per person, so it's allowed for every role.
export async function POST() {
  const auth = await requireApiRole(ALL_ROLES);
  if (auth.error) return auth.error;
  try {
    await markNotificationsSeen(auth.session);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("markNotificationsSeen failed:", error);
    return NextResponse.json({ error: "No se pudo marcar como leído." }, { status: 502 });
  }
}
