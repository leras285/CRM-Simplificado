"use client";

import { useActionState } from "react";
import { createTicket, type TicketCreateState } from "@/app/actions";
import CopyTechnicianLink from "@/components/copy-technician-link";

const initialState: TicketCreateState = {
  error: null,
  message: null,
  reference: null,
  mailto: null,
  emailTo: null,
  emailSubject: null,
  emailBody: null,
  technicianUrl: null,
};

export default function TicketCreateForm({
  companies,
}: {
  companies: { id: string; name: string }[];
}) {
  const [state, formAction, pending] = useActionState(createTicket, initialState);

  return (
    <div>
      <form action={formAction} className="form-grid">
        <label>
          Empresa asignada
          <select defaultValue="" name="company_id" required>
            <option disabled value="">Selecciona una empresa</option>
            {companies.map((company) => (
              <option key={company.id} value={company.id}>{company.name}</option>
            ))}
          </select>
        </label>
        <label>
          Nombre del cliente
          <input maxLength={160} name="customer_name" required />
        </label>
        <label>
          Persona de contacto
          <input maxLength={160} name="customer_contact" />
        </label>
        <label>
          Teléfono
          <input autoComplete="tel" maxLength={40} name="customer_phone" />
        </label>
        <label>
          Correo del cliente
          <input autoComplete="email" maxLength={254} name="customer_email" type="email" />
        </label>
        <label className="form-span-two">
          Asunto del ticket
          <input maxLength={180} name="title" placeholder="Ej.: La cafetera no calienta" required />
        </label>
        <label className="form-span-two">
          Avería comunicada
          <textarea maxLength={4000} name="description" required rows={3} />
        </label>
        <label className="form-span-two">
          Dirección del servicio
          <input maxLength={300} name="address" required />
        </label>
        <label>
          Marca del equipo
          <input maxLength={100} name="machine_brand" />
        </label>
        <label>
          Modelo
          <input maxLength={100} name="machine_model" />
        </label>
        <label className="form-span-two">
          Número de serie
          <input maxLength={120} name="machine_serial" />
        </label>
        {state.error && <p className="form-error form-span-two" role="alert">{state.error}</p>}
        {state.message && (
          <div className="form-span-two notice notice-success" role="status">
            <p>{state.message} {state.reference && <strong>{state.reference}</strong>}</p>
            {state.mailto && (
              <div className="email-draft">
                <p>Para: <strong>{state.emailTo}</strong></p>
                <p>Asunto: <strong>{state.emailSubject}</strong></p>
                <a className="button button-secondary" href={state.mailto}>
                  Abrir borrador de correo
                </a>
                {state.technicianUrl && (
                  <div className="technician-access">
                    <p className="muted">
                      Enlace privado del técnico:
                    </p>
                    <CopyTechnicianLink url={state.technicianUrl} />
                  </div>
                )}
                <label>
                  Texto del correo (por si el gestor no abre el borrador)
                  <textarea readOnly rows={8} value={state.emailBody ?? ""} />
                </label>
              </div>
            )}
          </div>
        )}
        <div className="form-span-two">
          <button className="button button-primary" disabled={pending} type="submit">
            {pending ? "Creando ticket..." : "Crear ticket"}
          </button>
        </div>
      </form>
    </div>
  );
}
