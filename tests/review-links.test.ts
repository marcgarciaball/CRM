import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runAsGuest } from "@/lib/db/user";
import type { Driver, Q } from "@/lib/db/types";
import { listActivity, listComments } from "@/lib/services/core";
import { listNotices } from "@/lib/services/inbox";
import { createDeliverable, getDeliverable, transitionDeliverable, updateDeliverable } from "@/lib/services/deliverables";
import { createReviewLink, listReviewLinks, openReview, reviewData, reviewDecide, revokeReviewLink } from "@/lib/services/review";
import { as, setupDb, type Clients, type Team } from "./helpers";

let driver: Driver;
let t: Team;
let c: Clients;
beforeAll(async () => ({ driver, team: t, c } = await setupDb()));
afterAll(() => driver.close());

const guest = <T>(fn: (q: Q) => Promise<T>) => runAsGuest(driver, fn);
const sys = <T = Record<string, unknown>>(sql: string, params: unknown[] = []) => driver.transaction((q) => q<T>(sql, params));
async function inReview(client = c.a, title = "Post Navidad") {
  const id = await as(t.sara, (q) => createDeliverable(q, { client_id: client, title, channel: "instagram", campaign_id: null, owner_id: t.sara, planned_date: "2026-12-20", copy: "Copy" }));
  await as(t.sara, (q) => transitionDeliverable(q, id, "in_review"));
  return id;
}
const decide = (token: string, deliverable: string, decision: "approve" | "changes" | "comment", comment = "", revision = 1, name = "Maite") =>
  guest((q) => reviewDecide(q, token, { deliverable, revision, decision, name, comment }));

describe("crear y revocar enlaces", () => {
  it("solo la Propiedad crea y ve los enlaces de su cliente", async () => {
    await expect(as(t.sara, (q) => createReviewLink(q, c.a, "Maite"))).rejects.toThrow();
    const token = await as(t.maite, (q) => createReviewLink(q, c.a, "Maite"));
    expect(token).toMatch(/^[A-Za-z0-9_-]{32}$/);
    expect((await as(t.maite, (q) => listReviewLinks(q, c.a))).map((l) => l.label)).toContain("Maite");
    expect(await as(t.sara, (q) => listReviewLinks(q, c.a))).toEqual([]);
    // Solo se guarda el hash.
    expect(await sys("select 1 from review_links where token_hash = $1", [token])).toEqual([]);
  });
  it("un enlace revocado o caducado deja de abrir", async () => {
    const token = await as(t.maite, (q) => createReviewLink(q, c.a, "Revocar"));
    expect(await guest((q) => openReview(q, token))).toMatchObject({ client_id: c.a, label: "Revocar" });
    const [link] = (await as(t.maite, (q) => listReviewLinks(q, c.a))).filter((l) => l.label === "Revocar");
    await expect(as(t.sara, (q) => revokeReviewLink(q, c.a, link.id))).rejects.toThrow();
    await as(t.maite, (q) => revokeReviewLink(q, c.a, link.id));
    expect(await guest((q) => openReview(q, token))).toBeNull();

    const old = await as(t.maite, (q) => createReviewLink(q, c.a, "Caducado"));
    await sys("update review_links set expires_at = now() - interval '1 minute' where label = 'Caducado'");
    expect(await guest((q) => openReview(q, old))).toBeNull();
    expect(await guest((q) => openReview(q, "x".repeat(32)))).toBeNull();
  });
});

describe("quien abre el enlace", () => {
  it("ve las piezas en revisión de ese cliente y nada de otros", async () => {
    const mine = await inReview();
    const other = await inReview(c.b, "De otro cliente").catch(async () => {
      const id = await as(t.elisa, (q) => createDeliverable(q, { client_id: c.b, title: "De otro cliente", channel: "instagram", campaign_id: null, owner_id: null, planned_date: null }));
      await as(t.elisa, (q) => transitionDeliverable(q, id, "in_review"));
      return id;
    });
    const token = await as(t.maite, (q) => createReviewLink(q, c.a, "Maite"));
    const { pieces } = await guest((q) => reviewData(q, token));
    expect(pieces.map((p) => p.id)).toContain(mine);
    expect(pieces.map((p) => p.id)).not.toContain(other);
    await expect(decide(token, other, "approve")).rejects.toThrow("ya no está en revisión");
  });

  it("valida a su nombre: queda en la pieza y en el historial", async () => {
    const id = await inReview();
    const token = await as(t.maite, (q) => createReviewLink(q, c.a, "Maite"));
    await decide(token, id, "approve", "¡Me encanta!");
    const d = await as(t.sara, (q) => getDeliverable(q, id));
    expect(d).toMatchObject({ status: "approved", approved_by: null, approved_revision: 1 });
    const [row] = await sys<{ approved_by_guest: string }>("select approved_by_guest from deliverables where id = $1", [id]);
    expect(row.approved_by_guest).toBe("Maite");
    const log = await as(t.sara, (q) => listActivity(q, "deliverable", id));
    expect(log.find((a) => a.action === "status")?.detail).toMatchObject({ to: "approved", guest: "Maite" });
    const { comments } = await guest((q) => reviewData(q, token));
    expect(comments.find((m) => m.deliverable_id === id)).toMatchObject({ author: "Maite", guest: true, body: "¡Me encanta!" });
    // En la app: comentario, validación y novedad a nombre de «Maite (cliente)».
    expect((await as(t.sara, (q) => listComments(q, "deliverable", id)))[0]).toMatchObject({ created_by: null, author_name: "Maite (cliente)" });
    expect(d!.approved_by_name).toBe("Maite (cliente)");
    const notices = (await as(t.sara, (q) => listNotices(q, t.sara))).filter((n) => n.id === id);
    expect(notices.map((n) => n.actor)).toEqual(expect.arrayContaining(["Maite (cliente)"]));
  });

  it("pedir cambios exige decir qué; comentar no cambia el estado", async () => {
    const id = await inReview();
    const token = await as(t.maite, (q) => createReviewLink(q, c.a, "Maite"));
    await expect(decide(token, id, "changes")).rejects.toThrow("Escribe qué cambiarías");
    await decide(token, id, "comment", "Una duda");
    expect((await as(t.sara, (q) => getDeliverable(q, id)))!.status).toBe("in_review");
    await decide(token, id, "changes", "Cambia la foto");
    expect((await as(t.sara, (q) => getDeliverable(q, id)))!.status).toBe("changes_requested");
  });

  it("no valida una versión que no ha visto, ni sin nombre", async () => {
    const id = await inReview();
    const token = await as(t.maite, (q) => createReviewLink(q, c.a, "Maite"));
    const d = await as(t.sara, (q) => getDeliverable(q, id));
    await as(t.sara, (q) => updateDeliverable(q, id, d!.version, { copy: "Copy nuevo" }));
    await expect(decide(token, id, "approve", "", 1)).rejects.toThrow("ha cambiado");
    await expect(decide(token, id, "approve", "", 2, "  ")).rejects.toThrow("Escribe tu nombre");
    await decide(token, id, "approve", "", 2);
  });

  it("sin enlace válido no se puede nada; el rol anon no toca las tablas", async () => {
    const id = await inReview();
    await expect(decide("y".repeat(32), id, "approve")).rejects.toThrow("ya no es válido");
    await expect(guest((q) => q("update deliverables set status = 'approved' where id = $1", [id]))).rejects.toThrow();
    await expect(guest((q) => q("select * from review_links"))).rejects.toThrow();
  });

  it("una persona con sesión no puede saltarse la Propiedad fingiendo un enlace", async () => {
    const id = await inReview();
    await expect(as(t.sara, async (q) => {
      await q("select set_config('app.review_client', $1, true), set_config('app.review_guest', 'Yo', true)", [c.a]);
      await transitionDeliverable(q, id, "approved");
    })).rejects.toThrow("Solo una persona propietaria");
  });

  it("un cliente archivado cierra sus enlaces", async () => {
    const token = await as(t.maite, (q) => createReviewLink(q, c.a, "Archivo"));
    await sys("update clients set archived_at = now() where id = $1", [c.a]);
    expect(await guest((q) => openReview(q, token))).toBeNull();
    await sys("update clients set archived_at = null where id = $1", [c.a]);
  });
});
