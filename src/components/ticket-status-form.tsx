"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  updateTicketStatus,
  type TicketStatusState,
} from "@/app/actions";
import { TICKET_STATUSES } from "@/lib/ticket-statuses";

function StatusSelect({
  status,
}: {
  status: string;
}) {
  const { pending } = useFormStatus();

  return (
    <select
      aria-label="Cambiar estado del ticket"
      defaultValue={status}
      disabled={pending}
      name="status"
      onChange={(event) => event.currentTarget.form?.requestSubmit()}
    >
      {TICKET_STATUSES.map((item) => (
        <option key={item.value} value={item.value}>{item.label}</option>
      ))}
    </select>
  );
}

export default function TicketStatusForm({
  status,
  ticketId,
}: {
  status: string;
  ticketId: string;
}) {
  const [state, formAction] = useActionState(updateTicketStatus, {
    status,
    error: null,
  } satisfies TicketStatusState);

  return (
    <form action={formAction} className="ticket-status-form">
      <input name="ticket_id" type="hidden" value={ticketId} />
      <StatusSelect
        key={`${state.status}-${state.error ?? ""}`}
        status={state.status}
      />
      <button hidden type="submit">Guardar estado</button>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
    </form>
  );
}
