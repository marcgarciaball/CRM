import type { Metadata } from "next";
import { updateEmailPrefsAction, updateOwnNameAction } from "@/app/actions/account";
import { ActionForm } from "@/components/action-form";
import { Field, PageHeader, Section } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { withUser } from "@/lib/db";
import { ROLE_LABEL } from "@/lib/labels";

export const metadata: Metadata = { title: "Perfil" };

export default async function ProfilePage() {
  const user = await requireUser();
  const [prefs] = await withUser(user.id, (q) =>
    q<{ email_notices: boolean; email_digest: boolean }>("select email_notices, email_digest from profiles where id = $1", [user.id]));
  return (
    <div className="max-w-md">
      <PageHeader title="Perfil" />
      <Section title="Tu nombre">
        <ActionForm action={updateOwnNameAction}>
          <Field label="Nombre visible para el equipo" htmlFor="f-name">
            <input id="f-name" name="display_name" required maxLength={80} defaultValue={user.display_name} className="field" />
          </Field>
        </ActionForm>
        <p className="mt-4 text-sm text-muted">Rol: <span className="font-mono uppercase">{ROLE_LABEL[user.role]}</span>. Solo administración puede cambiar roles.</p>
      </Section>
      <Section title="Avisos por email">
        <ActionForm action={updateEmailPrefsAction}>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="email_notices" defaultChecked={prefs?.email_notices} className="mt-1" />
            <span><strong>Al momento</strong>: lo que te aparece en Novedades (te asignan una tarea, te comentan, piden tu revisión…). Si pasan varias cosas a la vez, llegan juntas.</span>
          </label>
          <label className="mt-3 flex items-start gap-2 text-sm">
            <input type="checkbox" name="email_digest" defaultChecked={prefs?.email_digest} className="mt-1" />
            <span><strong>Resumen de la mañana</strong> (de lunes a viernes): lo atrasado, lo que vence hoy o mañana y lo que espera tu revisión.</span>
          </label>
        </ActionForm>
      </Section>
    </div>
  );
}
