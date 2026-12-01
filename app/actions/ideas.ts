"use server";

import { run, type ActionState } from "@/lib/action";
import { oneOf, optMonth, text, uuid, version } from "@/lib/form";
import { IDEA_STATUSES } from "@/lib/labels";
import { createIdea, setIdeaStatus, updateIdea, type IdeaInput } from "@/lib/services/ideas";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

const ideaInput = (fd: FormData): IdeaInput => ({
  title: text(fd, "title", "el título", { required: true }),
  body: text(fd, "body", "el texto", { max: 5000 }),
  target_month: optMonth(fd, "month"),
  target_label: text(fd, "target_label", "la etiqueta", { max: 60 }),
});

export const createIdeaAction: Action = async (_prev, fd) =>
  run(async (q) => {
    await createIdea(q, uuid(fd, "client_id"), ideaInput(fd));
    return { state: { ok: true, notice: "Idea guardada." } };
  });

export const updateIdeaAction: Action = async (_prev, fd) =>
  run(async (q) => {
    await updateIdea(q, uuid(fd, "id"), version(fd), ideaInput(fd));
    return { state: { ok: true, notice: "Idea guardada." } };
  });

export const setIdeaStatusAction: Action = async (_prev, fd) =>
  run(async (q) => setIdeaStatus(q, uuid(fd, "id"), oneOf(fd, "status", IDEA_STATUSES)));
