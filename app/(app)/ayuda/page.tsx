import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DeliverableStatusBadge, PageHeader, TaskStatusBadge } from "@/components/ui";
import { APP_NAME } from "@/lib/brand";
import type { DeliverableStatus, TaskStatus } from "@/lib/labels";

export const metadata: Metadata = { title: "Ayuda" };

function Block({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 border-t-2 border-ink pt-4 pb-8">
      <h2 className="mb-3 text-xl font-bold">{title}</h2>
      <div className="font-read space-y-3 text-[15px] leading-relaxed">{children}</div>
    </section>
  );
}

const Rows = ({ rows }: { rows: [ReactNode, ReactNode][] }) => (
  <dl className="border-y border-ink">
    {rows.map(([k, v], i) => (
      <div key={i} className="grid gap-1 border-b border-line py-2.5 last:border-b-0 sm:grid-cols-[11rem_1fr] sm:gap-4">
        <dt className="font-sans font-semibold">{k}</dt>
        <dd>{v}</dd>
      </div>
    ))}
  </dl>
);

const TASK_HELP: [TaskStatus, string][] = [
  ["todo", "Está acordada pero nadie ha empezado. Es el estado al crearla y al devolverla."],
  ["in_progress", "Alguien está trabajando en ella ahora. Ponla así cuando empiezas de verdad, no cuando lo planeas. Si no tenía responsable, pasa a ser tuya."],
  ["blocked", "No puede avanzar por algo que no depende de quien la lleva. Deja un comentario diciendo qué falta y de quién."],
  ["done", "Terminada: no queda nada para nadie. «Casi» no es hecha."],
];

const DELIVERABLE_HELP: [DeliverableStatus, string][] = [
  ["idea", "Tema apuntado, sin trabajo todavía."],
  ["in_preparation", "Se está haciendo el copy y la creatividad."],
  ["in_review", "Lista para que la Propiedad la mire."],
  ["changes_requested", "La revisión ha pedido cambios: vuelve a quien la prepara."],
  ["approved", "Validada por la Propiedad. Si después cambia el copy o un material que requiere aprobación, vuelve a revisión."],
  ["scheduled", "Programada en la plataforma (Meta, Mailchimp…) para su fecha."],
  ["published", "Ya ha salido."],
  ["waiting_client", "Parada hasta que el cliente mande fotos, textos o datos."],
  ["waiting_marketing", "Parada hasta que marketing haga su parte (audiencias, presupuesto…)."],
  ["on_hold", "Parada por decisión propia; se retoma más adelante."],
  ["discarded", "No se hará. No cuenta como atrasada ni en el progreso de la campaña."],
];

export default function HelpPage() {
  return (
    <div className="max-w-3xl">
      <PageHeader title="Cómo usar la plataforma" eyebrow="Ayuda">
        <p className="mt-1 text-sm text-muted">Guía rápida de {APP_NAME}: qué hay en cada pestaña y qué significa cada estado.</p>
      </PageHeader>

      <nav aria-label="En esta página" className="mb-6 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {[["basico", "Lo básico"], ["pestanas", "Cada pestaña"], ["dia", "El día a día"], ["estados-tareas", "Estados de tarea"],
          ["estados-entregables", "Estados de entregable"], ["revision", "Revisión del cliente"], ["avisos", "Avisos por email"],
          ["datos", "Cargar cifras"], ["trucos", "Trucos"]].map(([id, label]) => (
          <a key={id} href={`#${id}`} className="underline underline-offset-2 hover:bg-subtle">{label}</a>
        ))}
      </nav>

      <Block id="basico" title="Lo básico">
        <p>
          Todo el trabajo pertenece a un <strong>cliente</strong> (Amapola es uno). Cambias de cliente con el selector de arriba a la izquierda.
          Dentro de un cliente, <strong>todas las personas lo ven todo</strong>: tareas de todos, campañas, piezas, comentarios y cifras.
          Entre clientes no se ve nada.
        </p>
        <Rows rows={[
          ["Propiedad", "Quien crea el cliente. Además de todo lo demás: valida piezas, borra, añade o quita personas, crea enlaces de revisión, ve los salarios en Rentabilidad y edita los gastos."],
          ["Miembro", "Ve todo y edita casi todo: crea tareas y piezas, comenta, pide revisión, importa cifras."],
        ]} />
        <p>Para dar acceso a alguien: <strong>Ajustes → Personas</strong>, añadir por email. Si no tiene cuenta, le llega una invitación. Se entra con email y contraseña o con Google.</p>
      </Block>

      <Block id="pestanas" title="Cada pestaña">
        <Rows rows={[
          ["Resumen", "Tu punto de partida: tus tareas abiertas y lo que está atrasado en el equipo."],
          ["Calendario", "Lo que se publica y cuándo. Vistas Mes, Lista, Semana y Diapositivas (todas las piezas del mes, una tras otra, para revisar). Arrastra una pieza a otro día para cambiar su fecha."],
          ["Trabajo", "Tareas y entregables (piezas). Filtra por persona, estado, prioridad o campaña; vista Lista o Kanban. En la lista arrastra las filas para ordenarlas."],
          ["Campañas", "Agrupan piezas y tareas de varios meses (Black Friday, Navidad…). Con el selector ves también las campañas de Meta importadas."],
          ["Resultados", "Ventas, pedidos, descuentos, inversión en Meta, conversión y clientes, mes a mes y frente al año anterior."],
          ["Rentabilidad", "Escandallo de cada producto, márgenes, qué potenciar, gastos frente a ventas y punto de equilibrio."],
          ["Ideas", "Ideas sueltas o de un brainstorming en una tabla: pincha el encabezado de una columna (prioridad, idea, tema, para cuándo, esfuerzo) para ordenar por ella; por defecto, lo más urgente arriba. Pincha una idea para abrirla en una ventana: leerla, cambiar su prioridad con un clic o editarla. ✓ la marca como usada y ✕ la descarta: sigue guardada, pero sale de las pendientes."],
          ["Notas", "Las notas del equipo (weeklies, planes del mes, brainstormings) como documentos con formato: títulos, negritas, listas y casillas. «Nueva nota» la crea con la fecha de hoy; se guarda sola mientras escribes. La lista sale por fecha, la más reciente arriba, y el buscador mira dentro del texto. Si otra persona cambió la nota mientras escribías, avisa en vez de pisarla."],
          ["Recursos", "Enlaces reutilizables (Figma, Drive, documentos…) que se pueden enganchar a varias tareas o piezas."],
          ["Ajustes", "Datos del cliente y personas con acceso. Archivar un cliente lo deja en solo lectura."],
        ]} />
      </Block>

      <Block id="dia" title="El día a día">
        <ol className="list-decimal space-y-2 pl-5">
          <li>Abre <strong>Resumen</strong> o <strong>Novedades</strong> (la campana) para ver qué te toca y qué han hecho los demás.</li>
          <li>Usa <strong>Crear</strong> (barra lateral) para una tarea, una pieza o un enlace desde cualquier pantalla.</li>
          <li>
            Cada <strong>pieza</strong> es una diapositiva: a la izquierda la información y el copy out; a la derecha la propuesta creativa
            (inspo, copy in, estático, vídeo o carrusel) y, cuando está lista, la creatividad final con sus archivos en orden.
          </li>
          <li>Engancha a cada pieza o tarea los enlaces que hacen falta (Figma, Drive…): quien la abra debe encontrar todo ahí.</li>
          <li>Comenta en la propia tarea o pieza en vez de por WhatsApp: queda el historial y avisa a los demás.</li>
          <li>Cambia el estado en cuanto cambie la realidad. Es lo que permite que todo el equipo sepa qué está pendiente.</li>
        </ol>
        <p>Usa <strong>Buscar</strong> (arriba) para encontrar cualquier tarea, pieza, campaña o enlace por su nombre.</p>
      </Block>

      <Block id="estados-tareas" title="Estados de tarea">
        <Rows rows={TASK_HELP.map(([s, text]) => [<TaskStatusBadge key={s} status={s} />, text])} />
      </Block>

      <Block id="estados-entregables" title="Estados de entregable (pieza)">
        <p>
          El camino normal es <strong>Idea → En preparación → En revisión → Validado → Programado → Publicado</strong>. Solo la Propiedad valida.
          Cambiar el copy o la creatividad final de algo validado lo devuelve a revisión, y queda el historial.
        </p>
        <Rows rows={DELIVERABLE_HELP.map(([s, text]) => [<DeliverableStatusBadge key={s} status={s} />, text])} />
        <p>Los tres estados de espera o pausa no son un atajo: al retomarlos, la pieza vuelve a preparación o a revisión, y solo vuelve a «Validado» si nada ha cambiado desde la validación.</p>
      </Block>

      <Block id="revision" title="Revisión del cliente">
        <p>
          El cliente no necesita cuenta. En <strong>Ajustes → Enlace de revisión</strong>, la Propiedad crea un enlace para una persona
          (por ejemplo, «Maite») y se lo manda. Con él, esa persona ve las piezas en revisión y puede <strong>validarlas</strong>, pedir
          cambios o comentar. En la app aparece como «Maite (cliente)» en el historial, los comentarios y Novedades.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Copia el enlace al crearlo: por seguridad no se vuelve a mostrar. Si se pierde, crea otro.</li>
          <li>Caduca a los 30 días y se puede revocar en cualquier momento.</li>
          <li>Quien tenga el enlace puede validar: mándalo solo a quien deba hacerlo.</li>
          <li>Si la pieza cambia mientras el cliente la mira, tendrá que recargar antes de validar: nunca valida algo que no ha visto.</li>
        </ul>
      </Block>

      <Block id="avisos" title="Avisos por email">
        <p>
          Te llega un email con lo que aparece en tus Novedades: te asignan una tarea, te comentan, piden tu revisión, el cliente valida
          o pide cambios… Nunca por lo que haces tú. Y de lunes a viernes, por la mañana, un resumen con lo atrasado, lo que vence hoy o
          mañana y lo que espera tu revisión. Puedes desactivar cualquiera de los dos en <strong>Perfil</strong>.
        </p>
      </Block>

      <Block id="datos" title="Cargar cifras (Resultados y Rentabilidad)">
        <p>Las cifras se cargan con <strong>Importar CSV</strong> en cada pestaña. Al importar un mes que ya existe, se sustituye; el resto se queda igual.</p>
        <Rows rows={[
          ["Resultados", <>El histórico mensual de ventas (Shopify) y el informe de Meta Ads por campaña, anuncio y mes. Cualquier persona del cliente puede importar; borrar todo, solo la Propiedad.</>],
          ["Rentabilidad", <>Primero rellena <strong>Supuestos</strong> (tela, tinta, IVA, envío, comisiones…). Después importa el escandallo de productos, los costes fijos, los gastos mensuales y el export de Shopify de ventas por producto y variante. Sustituir el escandallo entero pide escribir SUSTITUIR y ser la Propiedad.</>],
        ]} />
        <p>Si un margen sale marcado «sin envío» o «sin comisiones», falta ese dato en Supuestos. Los productos que venden en Shopify pero no tienen escandallo aparecen en «Sin escandallo» para que los añadáis.</p>
      </Block>

      <Block id="trucos" title="Trucos">
        <ul className="list-disc space-y-2 pl-5">
          <li>Cada persona tiene un color: el cuadrado con su inicial aparece en tareas y en el calendario.</li>
          <li>Estado, persona y fecha se cambian directamente en la lista, sin abrir la ficha.</li>
          <li>En el móvil no se puede arrastrar: usa los selectores de estado y fecha.</li>
          <li>Si dos personas editan lo mismo a la vez, la aplicación avisa antes de sobrescribir.</li>
          <li>Si una pantalla dice que la base de datos no está al día, avisa a quien administra la plataforma: sabe qué comando ejecutar.</li>
        </ul>
      </Block>
    </div>
  );
}
