import { NextResponse, type NextRequest } from "next/server";
import { asGuest } from "@/lib/db";
import { isUuid } from "@/lib/form";
import { serveAsset } from "@/lib/media";
import { reviewAsset } from "@/lib/services/review";

/** Archivo de una pieza que se ve desde el enlace de revisión: lo autoriza el enlace, no una sesión. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ token: string; id: string }> }) {
  const { token, id } = await params;
  const asset = isUuid(id) ? await asGuest((q) => reviewAsset(q, token, id)) : null;
  if (!asset) return new NextResponse("No encontrado", { status: 404 });
  return serveAsset(request, asset);
}
