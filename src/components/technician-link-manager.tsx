"use client";

import { useActionState } from "react";
import {
  generateTechnicianLink,
  type TechnicianLinkState,
} from "@/app/actions";
import CopyTechnicianLink from "@/components/copy-technician-link";

const initialState: TechnicianLinkState = { error: null, url: null };

export default function TechnicianLinkManager({
  isRevoked,
  ticketId,
}: {
  isRevoked: boolean;
  ticketId: string;
}) {
  const [state, formAction, pending] = useActionState(
    generateTechnicianLink,
    initialState,
  );

  return (
    <div className="technician-access">
      <p className="muted">
        {state.url
          ? "Enlace nuevo generado. El enlace anterior ya no funciona."
          : isRevoked
            ? "El enlace está revocado. Genera uno nuevo para volver a dar acceso."
            : "El enlace no se puede recuperar desde el ticket. Al generar uno nuevo, el anterior dejará de funcionar."}
      </p>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      {state.url && <CopyTechnicianLink url={state.url} />}
      <form action={formAction}>
        <input name="ticket_id" type="hidden" value={ticketId} />
        <button className="button button-primary" disabled={pending} type="submit">
          {pending
            ? "Generando enlace..."
            : state.url
              ? "Generar otro enlace"
              : "Generar enlace nuevo"}
        </button>
      </form>
    </div>
  );
}
