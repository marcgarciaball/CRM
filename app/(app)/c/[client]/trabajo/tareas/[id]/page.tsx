import type { Metadata } from "next";
import { TaskDetail } from "@/components/task-detail";

export const metadata: Metadata = { title: "Tarea" };

/** Página completa de una tarea (al entrar por enlace o recargar). Desde una lista se abre en ventana: `@modal`. */
export default async function TaskPage({ params }: { params: Promise<{ client: string; id: string }> }) {
  const { client, id } = await params;
  return <TaskDetail clientParam={client} id={id} />;
}
