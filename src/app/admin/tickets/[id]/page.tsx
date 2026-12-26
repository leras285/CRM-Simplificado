import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { revokeTicketAccess, updateTicketStatus } from "@/app/actions";
import { requireAdmin } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { formatLaborMinutes, ticketStatusLabel, TICKET_STATUSES } from "@/lib/tickets";

export default async function AdminTicketPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  const { data: ticket, error } = await supabase
    .from("tickets")
    .select("*, companies(name, email), ticket_actions(*)")
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(`No se pudo cargar el ticket: ${error.message}`);
  if (!ticket) notFound();

  const action = Array.isArray(ticket.ticket_actions)
    ? ticket.ticket_actions[0]
    : ticket.ticket_actions;
  const hasSavedDraft = Boolean(
    action &&
      !action.first_submitted_at &&
      (ticket.status === "in_progress" ||
        action?.labor_minutes !== null && action?.labor_minutes !== undefined ||
        action?.kilometers !== null && action?.kilometers !== undefined ||
        action?.work_performed ||
        action?.parts_used ||
        action?.signer_name),
  );
  const serviceClient = createSupabaseAdminClient();
  const { data: fileRows, error: fileError } = await supabase
    .from("ticket_attachments")
    .select("file_name, storage_path, kind")
    .eq("ticket_id", id)
    .order("created_at");
  if (fileError) throw new Error(`No se pudieron cargar los archivos: ${fileError.message}`);
  const attachments = await Promise.all((fileRows ?? []).map(async (file) => {
    const { data, error: signedError } = await serviceClient.storage
      .from("ticket-action-evidence")
      .createSignedUrl(file.storage_path, 900);
    if (signedError) throw new Error(`No se pudo abrir ${file.file_name}: ${signedError.message}`);
    return { ...file, url: data.signedUrl };
  }));
  const company = ticket.companies as unknown as { name: string; email: string } | null;

  return (
    <div className="page-content">
      <Link className="back-link" href="/">← Volver a tickets</Link>
      <section className="panel">
        <div className="page-heading">
          <div>
            <p className="eyebrow">{ticket.reference}</p>
            <h1>{ticket.title}</h1>
            <p className="muted">{ticket.customer_name} · {company?.name ?? "—"}</p>
          </div>
          <span className={`status status-${ticket.status}`}>{ticketStatusLabel(ticket.status)}</span>
        </div>
        <div className="ticket-summary">
          <div><span>Cliente</span><strong>{ticket.customer_name}</strong></div>
          <div><span>Contacto</span><strong>{ticket.customer_contact || "—"}</strong></div>
          <div><span>Teléfono</span><strong>{ticket.customer_phone || "—"}</strong></div>
          <div><span>Correo</span><strong>{ticket.customer_email || "—"}</strong></div>
          <div><span>Empresa asignada</span><strong>{company?.name ?? "—"} · {company?.email ?? ""}</strong></div>
          <div><span>Dirección</span><strong>{ticket.address}</strong></div>
          <div><span>Avería comunicada</span><strong>{ticket.description}</strong></div>
          <div><span>Equipo</span><strong>{[ticket.machine_brand, ticket.machine_model, ticket.machine_serial].filter(Boolean).join(" · ") || "—"}</strong></div>
        </div>
      </section>

      {attachments.length > 0 && (
        <section className="panel">
          <p className="eyebrow">FOTOS Y FIRMA</p>
          <h2>Archivos adjuntos</h2>
          <div className="evidence-grid">
            {attachments.map((file) => (
              <a href={file.url} key={file.url} rel="noreferrer" target="_blank">
                <Image alt={file.file_name} height={120} src={file.url} unoptimized width={170} />
                <span>{file.kind === "signature" ? "Firma del cliente" : file.file_name}</span>
              </a>
            ))}
          </div>
        </section>
      )}

      <section className="panel">
        <p className="eyebrow">ACTUACIÓN DEL TÉCNICO</p>
        <h2>
          {action?.first_submitted_at
            ? "Actuación recibida"
            : hasSavedDraft
              ? "Borrador del técnico"
              : "Pendiente de actuación"}
        </h2>
        {action && (action.first_submitted_at || hasSavedDraft) ? (
          <>
            <div className="ticket-summary">
              <div><span>Tiempo empleado</span><strong>{formatLaborMinutes(action.labor_minutes)}</strong></div>
              <div><span>Kilómetros realizados</span><strong>{action.kilometers ?? "—"}</strong></div>
              <div><span>Trabajo realizado</span><strong>{action.work_performed || "—"}</strong></div>
              <div><span>Piezas utilizadas</span><strong>{action.parts_used || "—"}</strong></div>
              <div><span>Firma de</span><strong>{action.signer_name || "—"}</strong></div>
              {action.first_submitted_at ? (
                <div><span>Editable hasta</span><strong>{action.editable_until ? new Date(action.editable_until).toLocaleString("es-ES", { timeZone: "Europe/Madrid" }) : "—"}</strong></div>
              ) : (
                <div><span>Último borrador guardado</span><strong>{new Date(action.updated_at).toLocaleString("es-ES", { timeZone: "Europe/Madrid" })}</strong></div>
              )}
            </div>
          </>
        ) : <p className="empty-state">El técnico todavía no ha enviado la actuación. El enlace se encuentra en el borrador de correo que se genera al crear el ticket.</p>}
      </section>

      <section className="panel">
        <h2>Gestionar estado</h2>
        <form action={updateTicketStatus} className="form-grid">
          <input name="ticket_id" type="hidden" value={ticket.id} />
          <label>
            Estado del ticket
            <select defaultValue={ticket.status} name="status">
              {TICKET_STATUSES.map((item) => (
                <option key={item.value} value={item.value}>{item.label}</option>
              ))}
            </select>
          </label>
          <div className="form-span-two">
            <button className="button button-primary" type="submit">Guardar estado</button>
          </div>
        </form>
      </section>

      <section className="panel danger-panel">
        <h2>Acceso del técnico</h2>
        <p className="muted">
          {ticket.access_revoked_at
            ? "El enlace está revocado."
            : "El enlace es reutilizable y permite consultar este ticket. Puedes revocarlo si deja de ser necesario."}
        </p>
        {!ticket.access_revoked_at && (
          <form action={revokeTicketAccess}>
            <input name="ticket_id" type="hidden" value={ticket.id} />
            <button className="button button-danger" type="submit">Revocar enlace</button>
          </form>
        )}
      </section>
    </div>
  );
}
