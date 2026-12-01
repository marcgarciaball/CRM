import { RouteModal } from "@/components/modal";

export default function Loading() {
  return <RouteModal label="Cargando la tarea"><p role="status" className="eyebrow py-10 text-center">Cargando…</p></RouteModal>;
}
