import { signIn } from "@/app/actions";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <main className="login-shell">
      <section className="login-card">
        <p className="eyebrow">SERVICIO TÉCNICO</p>
        <h1>CRM Simplificado</h1>
        <p className="muted">Acceso para administración</p>
        <form action={signIn} className="stack-form">
          <label>
            Correo del administrador
            <input autoComplete="username" name="username" required type="email" />
          </label>
          <label>
            Contraseña
            <input autoComplete="current-password" name="password" required type="password" />
          </label>
          {error === "invalid" && <p className="form-error" role="alert">Correo o contraseña incorrectos.</p>}
          {error === "not-admin" && <p className="form-error" role="alert">Esta cuenta no tiene acceso de administración.</p>}
          <button className="button button-primary" type="submit">Iniciar sesión</button>
        </form>
      </section>
    </main>
  );
}
