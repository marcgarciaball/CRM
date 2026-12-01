import type { Metadata } from "next";
import { AssetViewer } from "@/components/asset-viewer";
import { ReviewActions } from "@/components/review-actions";
import { Linkified, SlideMeta } from "@/components/slide";
import { Badge, DeliverableStatusBadge } from "@/components/ui";
import { APP_NAME } from "@/lib/brand";
import { asGuest } from "@/lib/db";
import { formatInstant } from "@/lib/dates";
import { CREATIVE_FORMAT_LABEL } from "@/lib/labels";
import { openReview, reviewData, type ReviewAsset, type ReviewComment, type ReviewPiece } from "@/lib/services/review";
import { SavingIndicator } from "@/components/saving";

// El enlace va en la dirección: que no viaje a otras webs al pulsar un enlace de la inspo.
export const metadata: Metadata = { title: "Revisión", robots: { index: false, follow: false }, referrer: "no-referrer" };
export const dynamic = "force-dynamic";

function Piece({ p, token, assets, comments, name }: { p: ReviewPiece; token: string; assets: ReviewAsset[]; comments: ReviewComment[]; name: string }) {
  const done = p.status === "approved" || p.status === "scheduled";
  const by = p.approved_by_guest ?? p.approver_name;
  return (
    <article className="card mb-6 grid overflow-hidden lg:grid-cols-2" aria-label={p.title}>
      <div className="min-w-0 p-4 sm:p-6">
        <SlideMeta d={p} />
        <h2 className="mt-1 text-xl font-extrabold tracking-tight break-words">{p.title}</h2>
        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
          <DeliverableStatusBadge status={p.status} />
          {p.campaign_name && <span>{p.campaign_name}</span>}
          {done && by && p.approved_at && <span>Validada por {by} · <span className="font-mono">{formatInstant(p.approved_at)}</span></span>}
        </div>
        <div className="mt-5">
          <p className="eyebrow mb-1">Copy out</p>
          {p.copy ? <Linkified text={p.copy} /> : <p className="text-sm text-muted">Sin copy todavía.</p>}
        </div>
        {comments.length > 0 && (
          <div className="mt-5">
            <p className="eyebrow mb-1">Comentarios</p>
            <ul className="border-t border-line">
              {comments.map((m, i) => (
                <li key={i} className="border-b border-line py-2 text-sm">
                  <span className="font-semibold">{m.author}</span>{!m.guest && <span className="text-muted"> · equipo</span>} · <span className="font-mono text-xs text-muted">{formatInstant(m.created_at)}</span>
                  <p className="font-read mt-0.5 whitespace-pre-wrap break-words">{m.body}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
        <ReviewActions token={token} deliverable={p.id} revision={p.revision} canDecide={p.status === "in_review"} defaultName={name} />
      </div>
      <div className="min-w-0 border-t border-ink bg-subtle p-4 sm:p-6 lg:border-t-0 lg:border-l">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="eyebrow">{assets.length ? "Creatividad final" : "Propuesta creativa"}</p>
          {p.creative_format && <Badge tone="neutral">{CREATIVE_FORMAT_LABEL[p.creative_format]}</Badge>}
        </div>
        {assets.length > 0 ? (
          <AssetViewer base={`/revision/${token}/media`} items={assets.map((a) => ({ id: a.id, kind: a.kind, name: a.file_name }))} label={`Creatividad final de «${p.title}»`} />
        ) : p.inspo || p.copy_in ? (
          <>
            {p.inspo && <div className="mb-3"><p className="eyebrow mb-1">Inspo</p><Linkified text={p.inspo} /></div>}
            {p.copy_in && <div><p className="eyebrow mb-1">Copy in</p><Linkified text={p.copy_in} /></div>}
          </>
        ) : <p className="text-sm text-muted">Sin propuesta creativa todavía.</p>}
        {assets.length > 0 && p.copy_in && <div className="mt-3"><p className="eyebrow mb-1">Copy in</p><Linkified text={p.copy_in} /></div>}
      </div>
    </article>
  );
}

/** Página pública del enlace de revisión: sin cuenta; la autoriza el enlace en la base de datos. */
export default async function ReviewPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const data = await asGuest(async (q) => {
    const link = await openReview(q, token);
    return link ? { link, ...(await reviewData(q, token)) } : null;
  });

  const frame = (children: React.ReactNode) => (
    <div className="min-h-screen">
      <header className="border-b-2 border-ink bg-ink px-4 py-4 text-white sm:px-6">
        <p className="font-brand text-[22px] leading-none">{APP_NAME}<span aria-hidden className="text-accent">.</span></p>
      </header>
      <main className="mx-auto max-w-6xl px-4 pt-6 pb-16 sm:px-6">{children}</main>
      <SavingIndicator />
    </div>
  );
  if (!data) {
    return frame(
      <div className="mx-auto mt-10 max-w-md border-t-2 border-ink pt-4">
        <h1 className="page-title">Este enlace ya no es válido</h1>
        <p className="mt-3 text-sm text-muted">Puede haber caducado o haberse revocado. Pide un enlace nuevo a quien te lo envió.</p>
      </div>,
    );
  }

  const { link, pieces, assets, comments } = data;
  const of = <T extends { deliverable_id: string }>(xs: T[], id: string) => xs.filter((x) => x.deliverable_id === id);
  const groups: [string, ReviewPiece[]][] = [
    ["Para revisar", pieces.filter((p) => p.status === "in_review")],
    ["Con cambios pedidos", pieces.filter((p) => p.status === "changes_requested")],
    ["Validadas, pendientes de publicar", pieces.filter((p) => p.status === "approved" || p.status === "scheduled")],
  ];
  return frame(
    <>
      <p className="eyebrow mb-1">{link.client_name} · Revisión</p>
      <h1 className="page-title">Hola, {link.label}</h1>
      <p className="font-read mt-2 max-w-2xl text-[15px]">
        Estas son las piezas que esperan tu visto bueno. Valídalas o pide cambios diciendo qué cambiarías: el equipo lo verá al momento.
        Este enlace caduca el <span className="font-mono">{formatInstant(link.expires_at)}</span>.
      </p>
      {pieces.length === 0 && <p className="mt-8 border-t border-ink pt-3 text-sm text-muted">Ahora mismo no hay nada pendiente de revisar.</p>}
      {groups.map(([title, list]) => list.length > 0 && (
        <section key={title} className="mt-8">
          <h2 className="mb-3 border-t-2 border-ink pt-3 text-lg font-bold">{title} <span className="font-mono text-sm text-muted">{list.length}</span></h2>
          {list.map((p) => <Piece key={p.id} p={p} token={token} assets={of(assets, p.id)} comments={of(comments, p.id)} name={link.label} />)}
        </section>
      ))}
    </>,
  );
}
