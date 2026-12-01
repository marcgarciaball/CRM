import { RouteModal } from "@/components/modal";
import { NewTask, TASK_MODAL_TITLE, TaskDetail } from "@/components/task-detail";
import type { SearchParams } from "@/lib/params";

/**
 * Tarea abierta en ventana sobre la página en la que se estaba (ruta interceptada: solo al navegar dentro de la app;
 * al recargar o entrar por enlace sale la página completa). `nueva` también cae aquí: es el formulario de tarea nueva.
 */
export default async function TaskModal({ params, searchParams }: { params: Promise<{ client: string; id: string }>; searchParams: SearchParams }) {
  const { client, id } = await params;
  return (
    <RouteModal labelledBy={TASK_MODAL_TITLE} wide={id !== "nueva"}>
      {id === "nueva"
        ? <NewTask clientParam={client} searchParams={await searchParams} inModal />
        : <TaskDetail clientParam={client} id={id} inModal />}
    </RouteModal>
  );
}
