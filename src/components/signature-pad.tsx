"use client";

import { useRef, useState, type PointerEvent } from "react";

export default function SignaturePad({
  value,
  onChange,
  disabled = false,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [drawing, setDrawing] = useState(false);

  function point(event: PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  function start(event: PointerEvent<HTMLCanvasElement>) {
    if (disabled) return;
    const canvas = canvasRef.current;
    const location = point(event);
    const context = canvas?.getContext("2d");
    if (!canvas || !location || !context) return;
    canvas.setPointerCapture(event.pointerId);
    context.beginPath();
    context.moveTo(location.x, location.y);
    setDrawing(true);
  }

  function move(event: PointerEvent<HTMLCanvasElement>) {
    if (!drawing) return;
    const canvas = canvasRef.current;
    const location = point(event);
    const context = canvas?.getContext("2d");
    if (!canvas || !location || !context) return;
    context.lineWidth = 3;
    context.lineCap = "round";
    context.strokeStyle = "#183e31";
    context.lineTo(location.x, location.y);
    context.stroke();
    onChange(canvas.toDataURL("image/png"));
  }

  function stop(event: PointerEvent<HTMLCanvasElement>) {
    setDrawing(false);
    if (canvasRef.current?.hasPointerCapture(event.pointerId)) {
      canvasRef.current.releasePointerCapture(event.pointerId);
    }
  }

  function clear() {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    context.clearRect(0, 0, canvas.width, canvas.height);
    onChange("");
  }

  return (
    <div className="signature-field">
      <input name="signature_data" type="hidden" value={value} />
      <canvas
        aria-label="Firma del cliente"
        className={disabled ? "signature-canvas is-disabled" : "signature-canvas"}
        height={160}
        onPointerCancel={stop}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={stop}
        ref={canvasRef}
        width={600}
      />
      <div className="signature-footer">
        <span>Firma del cliente (obligatoria al enviar la actuación)</span>
        <button className="text-button" disabled={disabled || !value} onClick={clear} type="button">
          Borrar firma
        </button>
      </div>
    </div>
  );
}
