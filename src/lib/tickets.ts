import { createHash } from "node:crypto";
import { TICKET_STATUSES } from "@/lib/ticket-statuses";

export { TICKET_STATUSES };

export function hashAccessToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function ticketStatusLabel(status: string) {
  return TICKET_STATUSES.find((item) => item.value === status)?.label ?? status;
}

export function formatLaborMinutes(minutes: number | null) {
  if (minutes === null) return "—";
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(
    minutes % 60,
  ).padStart(2, "0")}`;
}
