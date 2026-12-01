"use server";

import { run, type ActionState } from "@/lib/action";
import { oneOf, optMonth, text, uuid, version } from "@/lib/form";
import { IDEA_EFFORTS, IDEA_PRIORITIES, IDEA_STATUSES, type IdeaPriority } from "@/lib/labels";
import { createIdea, setIdeaPriority, setIdeaStatus, updateIdea, type IdeaInput } from "@/lib/services/ideas";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

const ideaInput = (fd: FormData): Omit<IdeaInput, "priority"> & { priority?: IdeaPriority } => ({
  title: text(fd, "title", "el título", { required: true }),
  body: text(fd, "body", "el texto", { max: 5000 }),
  target_month: optMonth(fd, "month"),
  target_label: text(fd, "target_label", "el tema", { max: 60 }),
  // El formulario de edición no lleva prioridad (se cambia con un clic): sin el campo, no se toca.
  priority: fd.has("priority") ? oneOf(fd, "priority", IDEA_PRIORITIES, "medium") : undefined,
  effort: fd.get("effort") ? oneOf(fd, "effort", IDEA_EFFORTS) : null,
});

export const createIdeaAction: Action = async (_prev, fd) =>
  run(async (q) => {
    const input = ideaInput(fd);
    await createIdea(q, uuid(fd, "client_id"), { ...input, priority: input.priority ?? "medium" });
    return { state: { ok: true, notice: "Idea guardada." } };
  });

export const updateIdeaAction: Action = async (_prev, fd) =>
  run(async (q) => {
    await updateIdea(q, uuid(fd, "id"), version(fd), ideaInput(fd));
    return { state: { ok: true, notice: "Idea guardada." } };
  });

export const setIdeaStatusAction: Action = async (_prev, fd) =>
  run(async (q) => setIdeaStatus(q, uuid(fd, "id"), oneOf(fd, "status", IDEA_STATUSES)));

export const setIdeaPriorityAction: Action = async (_prev, fd) =>
  run(async (q) => setIdeaPriority(q, uuid(fd, "id"), oneOf(fd, "priority", IDEA_PRIORITIES)));
