import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Driver } from "@/lib/db/types";
import { as, setupDb, type Clients, type Team } from "./helpers";

// Las acciones fuera de Next: la de Propiedad con `session.user`; la del enlace, sin sesión.
const session = vi.hoisted(() => ({ user: "" }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/auth", async () => {
  const { withUser } = await import("@/lib/db");
  const { getProfile } = await import("@/lib/services/core");
  return { requireUser: async () => (await withUser(session.user, (q) => getProfile(q, session.user)))! };
});

const { createReviewLinkAction, reviewDecideAction, revokeReviewLinkAction } = await import("@/app/actions/review");
const { createDeliverable, getDeliverable, transitionDeliverable } = await import("@/lib/services/deliverables");
const { listReviewLinks } = await import("@/lib/services/review");

let driver: Driver;
let t: Team;
let c: Clients;
beforeAll(async () => ({ driver, team: t, c } = await setupDb()));
afterAll(() => driver.close());
const form = (fields: Record<string, string | number>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.set(k, String(v));
  return fd;
};

describe("acciones del enlace de revisión", () => {
  it("la Propiedad crea el enlace; quien lo abre valida; revocado deja de servir", async () => {
    session.user = t.sara;
    expect((await createReviewLinkAction(null, form({ client_id: c.a, label: "Maite" })))?.error).toBeTruthy();

    session.user = t.maite;
    const created = await createReviewLinkAction(null, form({ client_id: c.a, label: "Maite" }));
    expect(created?.href).toMatch(/^\/revision\/[A-Za-z0-9_-]{32}$/);
    const token = created!.href!.split("/").pop()!;

    const id = await as(t.sara, (q) => createDeliverable(q, { client_id: c.a, title: "Post", channel: "instagram", campaign_id: null, owner_id: t.sara, planned_date: null }));
    await as(t.sara, (q) => transitionDeliverable(q, id, "in_review"));
    const decide = (decision: string, comment = "") =>
      reviewDecideAction(null, form({ token, deliverable: id, revision: 1, decision, name: "Maite", comment }));

    expect(await decide("changes")).toEqual({ error: "Escribe qué cambiarías." });
    expect(await decide("approve", "Perfecto")).toEqual({ ok: true, notice: "Validada. ¡Gracias!" });
    expect((await as(t.sara, (q) => getDeliverable(q, id)))!.status).toBe("approved");

    const [link] = await as(t.maite, (q) => listReviewLinks(q, c.a));
    expect((await revokeReviewLinkAction(null, form({ client_id: c.a, id: link.id })))?.ok).toBe(true);
    expect(await decide("comment", "Hola")).toEqual({ error: "Este enlace ya no es válido. Pide uno nuevo." });
    expect(await reviewDecideAction(null, form({ token: "corto", deliverable: id, revision: 1, decision: "comment", name: "x", comment: "y" })))
      .toEqual({ error: "Este enlace ya no es válido. Pide uno nuevo." });
  });
});
