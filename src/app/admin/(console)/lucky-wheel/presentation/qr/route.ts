import { NextResponse } from "next/server";
import { getDatabase } from "@/database/client";
import { requireAdminPrincipal } from "@/services/auth/admin-session";
import { AuthorizationError, assertAuthorized } from "@/services/auth/authorization";
import { PERMISSIONS } from "@/services/auth/permissions";
import { permanentPresentationOrigin, presentationPublicUrl, presentationStickerFileName } from "@/services/lucky-wheel/presentation-qr";
import { loadStaffManager } from "@/services/staff/staff-access";
import { tableStickerPng } from "@/services/staff/table-qr";

const refused = "Codul QR nu poate fi tipărit fără adresa publică HTTPS stabilă a platformei.";

export async function GET(request: Request) {
  try {
    const admin = await requireAdminPrincipal();
    const venueId = new URL(request.url).searchParams.get("venue") ?? "";
    if (!admin.venues.some((venue) => venue.id === venueId)) return new NextResponse(null, { status: 404 });
    const principal = await loadStaffManager(admin);
    assertAuthorized(principal, { permission: PERMISSIONS.LUCKY_WHEEL_MANAGE, venueId });
    const presentation = await getDatabase().venuePresentation.findUnique({
      where: { venueId },
      select: { publicToken: true, venue: { select: { name: true } } },
    });
    if (!presentation) return new NextResponse(null, { status: 404 });
    const origin = permanentPresentationOrigin(process.env.PUBLIC_BASE_URL);
    const url = origin.ok ? presentationPublicUrl(origin.origin, presentation.publicToken) : null;
    if (!url) {
      return new NextResponse(refused, {
        status: 409,
        headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store" },
      });
    }
    const png = await tableStickerPng(url, presentation.venue.name, "QR", "PREZENTARE");
    const download = new URL(request.url).searchParams.get("download") === "1";
    return new NextResponse(new Uint8Array(png), {
      headers: {
        "Content-Type": "image/png",
        "Cache-Control": "private, no-store",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${presentationStickerFileName(presentation.venue.name)}"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof AuthorizationError) {
      return new NextResponse(null, { status: error.reason === "unauthenticated" ? 401 : 403 });
    }
    throw error;
  }
}
