"use client";

import { useState } from "react";
import { Building2, ClipboardPlus, Ticket } from "lucide-react";
import Link from "next/link";
import CompanyForm from "@/components/company-form";
import TicketCreateForm from "@/components/ticket-create-form";
import { ticketStatusLabel } from "@/lib/tickets";

const sections = [
  { id: "create", label: "Crear ticket", icon: ClipboardPlus },
  { id: "tickets", label: "Todos los tickets", icon: Ticket },
  { id: "companies", label: "Empresas", icon: Building2 },
] as const;

type SectionId = (typeof sections)[number]["id"];

type AdminTicket = {
  id: string;
  reference: string;
  title: string;
  customer_name: string;
  status: string;
  company_name: string | null;
  first_submitted_at: string | null;
};

export default function AdminWorkspace({
  companies,
  initialSection,
  tickets,
}: {
  initialSection: SectionId;
  companies: {
    id: string;
    name: string;
    tax_id: string | null;
    address: string | null;
    contact_name: string | null;
    phone: string | null;
    email: string;
  }[];
  tickets: AdminTicket[];
}) {
  const [activeSection, setActiveSection] = useState<SectionId>(initialSection);

  return (
    <div className="page-content">
      <div className="page-heading">
        <div>
          <p className="eyebrow">CENTRO DE OPERACIONES</p>
          <h1>Gestión de reparaciones</h1>
          <p className="muted">Crea tickets, consulta su estado y administra las empresas.</p>
        </div>
      </div>

      <nav aria-label="Secciones de gestión" className="workspace-nav">
        {sections.map(({ id, label, icon: Icon }) => (
          <button
            aria-pressed={activeSection === id}
            className="workspace-tab"
            key={id}
            onClick={() => setActiveSection(id)}
            type="button"
          >
            <Icon aria-hidden="true" size={18} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {activeSection === "create" && (
        <section className="panel" aria-labelledby="create-ticket-heading">
          <div className="section-heading">
            <div>
              <p className="eyebrow">NUEVA SOLICITUD</p>
              <h2 id="create-ticket-heading">Crear ticket</h2>
            </div>
          </div>
          {companies.length ? (
            <TicketCreateForm companies={companies} />
          ) : (
            <p className="notice">Añade una empresa y su correo antes de crear un ticket.</p>
          )}
        </section>
      )}

      {activeSection === "tickets" && (
        <section className="panel" aria-labelledby="all-tickets-heading">
          <div className="section-heading">
            <div>
              <p className="eyebrow">SEGUIMIENTO</p>
              <h2 id="all-tickets-heading">Todos los tickets</h2>
            </div>
            <span className="count-pill">{tickets.length}</span>
          </div>
          {tickets.length ? (
            <div className="ticket-list">
              {tickets.map((ticket) => (
                <Link className="ticket-row" href={`/admin/tickets/${ticket.id}`} key={ticket.id}>
                  <div className="ticket-row-main">
                    <span className="ticket-reference">{ticket.reference}</span>
                    <h3>{ticket.title}</h3>
                    <p className="muted">
                      {ticket.customer_name} · {ticket.company_name ?? "Empresa no disponible"}
                    </p>
                  </div>
                  <div className="ticket-row-meta">
                    <span className={`status status-${ticket.status}`}>
                      {ticketStatusLabel(ticket.status)}
                    </span>
                    <span className="muted">
                      {ticket.first_submitted_at
                        ? "Actuación recibida"
                        : ticket.status === "in_progress"
                          ? "Borrador del técnico"
                          : "Pendiente de actuación"}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <p className="empty-state">Todavía no hay tickets.</p>
          )}
        </section>
      )}

      {activeSection === "companies" && (
        <section className="panel" aria-labelledby="companies-heading">
          <div className="section-heading">
            <div>
              <p className="eyebrow">DESTINATARIOS</p>
              <h2 id="companies-heading">Empresas</h2>
            </div>
            <span className="count-pill">{companies.length}</span>
          </div>
          <div className="company-manager">
            <section className="company-create-card" aria-labelledby="add-company-heading">
              <div className="company-subheading">
                <div>
                  <p className="eyebrow">NUEVO DESTINATARIO</p>
                  <h3 id="add-company-heading">Añadir empresa</h3>
                </div>
                <span className="muted">Nombre y email obligatorios</span>
              </div>
              <CompanyForm />
            </section>

            <section className="company-directory" aria-labelledby="company-directory-heading">
              <div className="company-subheading">
                <div>
                  <p className="eyebrow">DIRECTORIO</p>
                  <h3 id="company-directory-heading">Empresas registradas</h3>
                </div>
              </div>
              {companies.length ? (
                <div className="company-cards">
                  {companies.map((company) => (
                    <article className="company-card" key={company.id}>
                      <div className="company-card-heading">
                        <div>
                          <p className="eyebrow">EMPRESA</p>
                          <h4>{company.name}</h4>
                        </div>
                        <span className="company-tax-id">{company.tax_id || "CIF no indicado"}</span>
                      </div>
                      <dl className="company-details">
                        <div className="company-detail company-detail-wide">
                          <dt>Dirección</dt>
                          <dd>{company.address || "No indicada"}</dd>
                        </div>
                        <div className="company-detail">
                          <dt>Persona de contacto</dt>
                          <dd>{company.contact_name || "No indicada"}</dd>
                        </div>
                        <div className="company-detail">
                          <dt>Teléfono</dt>
                          <dd>
                            {company.phone
                              ? <a href={`tel:${company.phone}`}>{company.phone}</a>
                              : "No indicado"}
                          </dd>
                        </div>
                        <div className="company-detail company-detail-wide">
                          <dt>Email</dt>
                          <dd><a href={`mailto:${company.email}`}>{company.email}</a></dd>
                        </div>
                      </dl>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="empty-state">Todavía no hay empresas registradas.</p>
              )}
            </section>
          </div>
        </section>
      )}
    </div>
  );
}
