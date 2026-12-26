import Link from "next/link";
import { signOut } from "@/app/actions";
import { requireAdmin } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await requireAdmin();

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link className="brand" href="/">CRM <span>SIMPLIFICADO</span></Link>
        <div className="topbar-actions">
          <span className="admin-pill">Administración</span>
          <form action={signOut}>
            <button className="text-button" type="submit">Cerrar sesión</button>
          </form>
        </div>
      </header>
      <main className="dashboard">{children}</main>
    </div>
  );
}
