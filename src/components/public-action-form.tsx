"use client";

import { useActionState, useEffect, useState } from "react";
import Image from "next/image";
import { savePublicAction, type ActionState } from "@/app/actions";
import SignaturePad from "@/components/signature-pad";

const initialState: ActionState = { error: null, message: null };

type ActionValues = {
  labor_minutes: number | null;
  kilometers: number | null;
  work_performed: string | null;
  parts_used: string | null;
  signer_name: string | null;
};

export default function PublicActionForm({
  token,
  action,
  firstSubmittedAt,
  editableUntil,
  attachments,
}: {
  token: string;
  action: ActionValues | null;
  firstSubmittedAt: string | null;
  editableUntil: string | null;
  attachments: { file_name: string; signed_url: string }[];
}) {
  const [state, formAction, pending] = useActionState(savePublicAction, initialState);
  const [signature, setSignature] = useState("");
  const [expired, setExpired] = useState(false);
  const effectiveFirstSubmittedAt = state.firstSubmittedAt ?? firstSubmittedAt;
  const effectiveEditableUntil = state.editableUntil ?? editableUntil;
  const submitted = Boolean(effectiveFirstSubmittedAt);
  useEffect(() => {
    if (!effectiveEditableUntil) return;
    const remaining = Date.parse(effectiveEditableUntil) - Date.now();
    if (remaining <= 0) {
      const timeout = window.setTimeout(() => setExpired(true), 0);
      return () => window.clearTimeout(timeout);
    }
    const timeout = window.setTimeout(() => setExpired(true), remaining);
    return () => window.clearTimeout(timeout);
  }, [effectiveEditableUntil]);
  const withinEditWindow = !expired;
  const readOnly = submitted && !withinEditWindow;
  const laborTime =
    action?.labor_minutes === null || action?.labor_minutes === undefined
      ? ""
      : `${String(Math.floor(action.labor_minutes / 60)).padStart(2, "0")}:${String(
          action.labor_minutes % 60,
        ).padStart(2, "0")}`;

  return (
    <form action={formAction} className="public-action-form">
      <input name="token" type="hidden" value={token} />
      <div className="form-grid">
        <label>
          Tiempo empleado (HH:MM)
          <input
            defaultValue={laborTime}
            inputMode="numeric"
            name="labor_time"
            pattern="[0-9]{1,3}:[0-5][0-9]"
            placeholder="01:30"
            readOnly={submitted}
          />
          {submitted && <small>Este dato queda bloqueado tras el primer envío.</small>}
        </label>
        <label>
          Kilómetros realizados
          <input
            defaultValue={action?.kilometers ?? ""}
            inputMode="numeric"
            min="0"
            name="kilometers"
            readOnly={submitted}
            type="number"
          />
          {submitted && <small>Este dato queda bloqueado tras el primer envío.</small>}
        </label>
        <label className="form-span-two">
          Trabajo realizado
          <textarea defaultValue={action?.work_performed ?? ""} maxLength={4000} name="work_performed" rows={3} disabled={readOnly} />
        </label>
        <label className="form-span-two">
          Piezas utilizadas (pieza y cantidad)
          <textarea defaultValue={action?.parts_used ?? ""} maxLength={2000} name="parts_used" rows={2} disabled={readOnly} />
        </label>
        {!readOnly && (
          <label className="form-span-two file-picker">
            Añadir fotos
            <input accept="image/jpeg,image/png,image/webp" multiple name="photos" type="file" />
            <small>JPG, PNG o WebP; hasta 5 fotos de 10 MB cada una.</small>
          </label>
        )}
        <label>
          Nombre de quien firma
          <input defaultValue={action?.signer_name ?? ""} maxLength={160} name="signer_name" disabled={readOnly} />
        </label>
        <div className="form-span-two">
          <SignaturePad disabled={readOnly} onChange={setSignature} value={signature} />
        </div>
      </div>

      {attachments.length > 0 && (
        <section className="evidence-list" aria-label="Fotos y firma adjuntas">
          <h3>Archivos adjuntos</h3>
          <div className="evidence-grid">
            {attachments.map((item) => (
              <a href={item.signed_url} key={item.signed_url} rel="noreferrer" target="_blank">
                <Image alt={item.file_name} height={120} src={item.signed_url} unoptimized width={170} />
                <span>{item.file_name}</span>
              </a>
            ))}
          </div>
        </section>
      )}

      {submitted && withinEditWindow && (
        <p className="notice">Puedes editar los campos permitidos hasta {new Date(effectiveEditableUntil!).toLocaleString("es-ES", { timeZone: "Europe/Madrid" })}.</p>
      )}
      {readOnly && <p className="notice">El plazo de edición de 48 horas terminó. La actuación se puede consultar, pero ya no modificar.</p>}
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
      {state.message && <p className="form-success" role="status">{state.message}</p>}

      {!readOnly && (
        <div className="form-actions">
          {!submitted && <button className="button button-secondary" disabled={pending} name="intent" value="draft" type="submit">{pending ? "Guardando..." : "Guardar borrador"}</button>}
          <button className="button button-primary" disabled={pending} name="intent" value={submitted ? "draft" : "submit"} type="submit">
            {pending ? "Guardando..." : submitted ? "Guardar cambios" : "Enviar actuación"}
          </button>
        </div>
      )}
    </form>
  );
}
