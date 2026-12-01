import { NextResponse, type NextRequest } from "next/server";
import { getSessionUserId } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { isUuid } from "@/lib/form";
import { serveAsset } from "@/lib/media";
import { getAsset } from "@/lib/services/assets";

/**
 * Entrega un archivo de creatividad. La persona tiene que poder leer su fila (miembro del cliente);
 * si no, la respuesta es la misma que si no existiera.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const userId = await getSessionUserId();
  if (!userId) return new NextResponse("Sin sesión", { status: 401 });
  if (!isUuid(id)) return new NextResponse("No encontrado", { status: 404 });
  const asset = await withUser(userId, (q) => getAsset(q, id));
  if (!asset) return new NextResponse("No encontrado", { status: 404 });
  return serveAsset(request, asset);
}
