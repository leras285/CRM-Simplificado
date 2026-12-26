import AdminWorkspace from "@/components/admin-workspace";
import { requireAdmin } from "@/lib/auth";

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ section?: string }>;
}) {
  const { section } = await searchParams;
  const { supabase } = await requireAdmin();
  const [companiesResult, ticketsResult, actionsResult] = await Promise.all([
    supabase
      .from("companies")
      .select("id, name, tax_id, address, contact_name, phone, email")
      .order("name"),
    supabase
      .from("tickets")
      .select("id, reference, title, customer_name, status, company_id")
      .order("created_at", { ascending: false })
      ,
    supabase.from("ticket_actions").select("ticket_id, first_submitted_at"),
  ]);

  if (companiesResult.error) {
    throw new Error(`No se pudieron cargar las empresas: ${companiesResult.error.message}`);
  }
  if (ticketsResult.error) {
    throw new Error(`No se pudieron cargar los tickets: ${ticketsResult.error.message}`);
  }
  if (actionsResult.error) {
    throw new Error(`No se pudieron cargar las actuaciones: ${actionsResult.error.message}`);
  }

  const companies = companiesResult.data ?? [];
  const companyNames = new Map(companies.map((company) => [company.id, company.name]));
  const actionDates = new Map(
    (actionsResult.data ?? []).map((action) => [action.ticket_id, action.first_submitted_at]),
  );
  const tickets = (ticketsResult.data ?? []).map((ticket) => ({
    id: ticket.id,
    reference: ticket.reference,
    title: ticket.title,
    customer_name: ticket.customer_name,
    status: ticket.status,
    company_name: companyNames.get(ticket.company_id) ?? null,
    first_submitted_at: actionDates.get(ticket.id) ?? null,
  }));

  return (
    <AdminWorkspace
      companies={companies}
      initialSection={section === "tickets" ? "tickets" : "create"}
      tickets={tickets}
    />
  );
}
