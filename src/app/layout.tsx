import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CRM Simplificado",
  description: "Gestión de tickets de reparación de cafeteras",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <head><meta name="referrer" content="no-referrer" /></head>
      <body>{children}</body>
    </html>
  );
}
