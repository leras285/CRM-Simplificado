import { notFound } from "next/navigation";
import Link from "next/link";
import PublicActionForm from "@/components/public-action-form";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { hashAccessToken, ticketStatusLabel } from "@/lib/tickets";

export const dynamic = "force-dynamic";

export default async function TechnicianTicketPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) notFound();

  const supabase = createSupabaseAdminClient();
  const { data: ticket, error } = await supabase
    .from("tickets")
    .select("id, reference, title, description, address, machine_brand, machine_model, machine_serial, customer_name, customer_contact, customer_phone, customer_email, status, access_revoked_at, companies(name), ticket_actions(labor_minutes, kilometers, work_performed, parts_used, signer_name, first_submitted_at, editable_until), ticket_attachments(file_name, storage_path)")
    .eq("access_token_hash", hashAccessToken(token))
    .maybeSingle();

  if (error) throw new Error(`No se pudo cargar el ticket: ${error.message}`);
  if (!ticket || ticket.access_revoked_at) notFound();

  const actions = Array.isArray(ticket.ticket_actions)
    ? ticket.ticket_actions[0]
    : ticket.ticket_actions;
  const files = ticket.ticket_attachments ?? [];
  const attachments = await Promise.all(files.map(async (file) => {
    const { data, error: signedUrlError } = await supabase.storage
      .from("ticket-action-evidence")
      .createSignedUrl(file.storage_path, 900);
    if (signedUrlError) throw new Error(`No se pudo abrir ${file.file_name}: ${signedUrlError.message}`);
    return { file_name: file.file_name, signed_url: data.signedUrl };
  }));
  const company = ticket.companies as unknown as { name: string } | null;

  return (
    <main className="public-shell">
      <header className="public-header">
        <Link className="brand" href="/">CRM <span>SIMPLIFICADO</span></Link>
        <span className={`status status-${ticket.status}`}>{ticketStatusLabel(ticket.status)}</span>
      </header>
      <div className="public-content">
        <section className="panel">
          <p className="eyebrow">SOLICITUD DE SERVICIO · {ticket.reference}</p>
          <h1>{ticket.title}</h1>
          <div className="ticket-summary">
            <div><span>Empresa</span><strong>{company?.name ?? "—"}</strong></div>
            <div><span>Cliente</span><strong>{ticket.customer_name}</strong></div>
            <div><span>Contacto</span><strong>{ticket.customer_contact || "—"}</strong></div>
            <div><span>Teléfono</span><strong>{ticket.customer_phone || "—"}</strong></div>
            <div><span>Correo</span><strong>{ticket.customer_email || "—"}</strong></div>
            <div><span>Dirección del servicio</span><strong>{ticket.address}</strong></div>
            <div><span>Avería comunicada</span><strong>{ticket.description}</strong></div>
            <div><span>Equipo</span><strong>{[ticket.machine_brand, ticket.machine_model, ticket.machine_serial].filter(Boolean).join(" · ") || "—"}</strong></div>
          </div>
        </section>
        <section className="panel">
          <div className="section-heading">
            <div>
              <p className="eyebrow">PARTE DE SERVICIO</p>
              <h2>{actions?.first_submitted_at ? "Actuación" : "Completar actuación"}</h2>
            </div>
          </div>
          <PublicActionForm
            action={actions}
            attachments={attachments}
            editableUntil={actions?.editable_until ?? null}
            firstSubmittedAt={actions?.first_submitted_at ?? null}
            token={token}
          />
        </section>
      </div>
    </main>
  );
}
