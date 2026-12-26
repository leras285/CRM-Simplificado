"use client";

import { useState } from "react";

export default function CopyTechnicianLink({ url }: { url: string }) {
  const [feedback, setFeedback] = useState("");

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setFeedback("Enlace copiado.");
    } catch {
      setFeedback("No se pudo copiar automáticamente. Selecciona y copia el enlace.");
    }
  }

  return (
    <div className="technician-link">
      <input
        aria-label="Enlace privado del técnico"
        onFocus={(event) => event.currentTarget.select()}
        readOnly
        value={url}
      />
      <button className="button button-secondary" onClick={copyLink} type="button">
        Copiar enlace
      </button>
      {feedback && (
        <p aria-live="polite" className="form-success">{feedback}</p>
      )}
    </div>
  );
}
