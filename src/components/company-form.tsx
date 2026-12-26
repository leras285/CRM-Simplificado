"use client";

import { useActionState } from "react";
import { createCompany, type ActionState } from "@/app/actions";

const initialState: ActionState = { error: null, message: null };

export default function CompanyForm() {
  const [state, formAction, pending] = useActionState(createCompany, initialState);

  return (
    <form action={formAction} className="form-grid company-form">
      <label className="company-field-wide">
        Nombre de la empresa
        <input autoComplete="organization" maxLength={160} name="name" required />
      </label>
      <label>
        CIF
        <input autoComplete="off" maxLength={20} name="tax_id" placeholder="Ej.: B12345678" />
      </label>
      <label>
        Persona de contacto
        <input autoComplete="name" maxLength={160} name="contact_name" />
      </label>
      <label className="company-field-wide">
        Dirección
        <input autoComplete="street-address" maxLength={300} name="address" />
      </label>
      <label>
        Teléfono
        <input autoComplete="tel" maxLength={40} name="phone" type="tel" />
      </label>
      <label>
        Email de la empresa
        <input autoComplete="email" maxLength={254} name="email" required type="email" />
      </label>
      {state.error && <p className="form-error company-field-wide" role="alert">{state.error}</p>}
      {state.message && <p className="form-success company-field-wide" role="status">{state.message}</p>}
      <div className="company-field-wide company-form-actions">
        <button className="button button-primary" disabled={pending} type="submit">
        {pending ? "Guardando..." : "Añadir empresa"}
        </button>
      </div>
    </form>
  );
}
