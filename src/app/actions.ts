"use server";

import { randomBytes, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { hashAccessToken, TICKET_STATUSES } from "@/lib/tickets";

export type ActionState = {
  error: string | null;
  message: string | null;
  firstSubmittedAt?: string | null;
  editableUntil?: string | null;
};

export type TicketCreateState = ActionState & {
  reference: string | null;
  mailto: string | null;
  emailTo: string | null;
  emailSubject: string | null;
  emailBody: string | null;
  technicianUrl: string | null;
};

export type TechnicianLinkState = {
  error: string | null;
  url: string | null;
};

export type TicketStatusState = {
  error: string | null;
  status: string;
};

const emptyActionState: ActionState = { error: null, message: null };
const emptyTicketState: TicketCreateState = {
  ...emptyActionState,
  reference: null,
  mailto: null,
  emailTo: null,
  emailSubject: null,
  emailBody: null,
  technicianUrl: null,
};

function value(formData: FormData, name: string) {
  return String(formData.get(name) ?? "").trim();
}

function validEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

export async function signIn(formData: FormData) {
  const username = value(formData, "username").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: username,
    password,
  });

  if (error) redirect("/login?error=invalid");
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error(`No se pudo cerrar la sesión: ${error.message}`);
  redirect("/login");
}

export async function createCompany(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { supabase } = await requireAdmin();
  const name = value(formData, "name");
  const taxId = value(formData, "tax_id");
  const address = value(formData, "address");
  const contactName = value(formData, "contact_name");
  const phone = value(formData, "phone");
  const email = value(formData, "email");

  if (!name || name.length > 160) {
    return { ...emptyActionState, error: "Indica un nombre válido para la empresa." };
  }
  if (
    taxId.length > 20 ||
    address.length > 300 ||
    contactName.length > 160 ||
    phone.length > 40
  ) {
    return { ...emptyActionState, error: "Revisa los datos de la empresa y sus longitudes." };
  }
  if (!validEmail(email)) {
    return { ...emptyActionState, error: "Indica un correo electrónico válido." };
  }

  const { error } = await supabase.from("companies").insert({
    name,
    tax_id: taxId || null,
    address: address || null,
    contact_name: contactName || null,
    phone: phone || null,
    email,
  });
  if (error?.code === "23505") {
    return { ...emptyActionState, error: "Ya existe una empresa con ese nombre." };
  }
  if (error) {
    return { ...emptyActionState, error: `No se pudo guardar la empresa: ${error.message}` };
  }

  revalidatePath("/admin");
  return { ...emptyActionState, message: "Empresa guardada." };
}

export async function createTicket(
  _previousState: TicketCreateState,
  formData: FormData,
): Promise<TicketCreateState> {
  const { supabase } = await requireAdmin();
  const appUrl = process.env.APP_URL;
  if (!appUrl) {
    return { ...emptyTicketState, error: "Configura APP_URL antes de crear tickets." };
  }

  let baseUrl: URL;
  try {
    baseUrl = new URL(appUrl);
  } catch {
    return { ...emptyTicketState, error: "La configuración APP_URL no es una URL válida." };
  }
  if (
    !["http:", "https:"].includes(baseUrl.protocol) ||
    baseUrl.username ||
    baseUrl.password
  ) {
    return {
      ...emptyTicketState,
      error: "APP_URL debe ser una dirección web HTTP o HTTPS válida.",
    };
  }
  if (
    process.env.NODE_ENV === "production" &&
    baseUrl.protocol !== "https:"
  ) {
    return {
      ...emptyTicketState,
      error: "APP_URL debe usar HTTPS en producción.",
    };
  }

  const companyId = value(formData, "company_id");
  const companyResult = await supabase
    .from("companies")
    .select("name, email")
    .eq("id", companyId)
    .maybeSingle();

  if (companyResult.error) {
    return {
      ...emptyTicketState,
      error: `No se pudo consultar la empresa: ${companyResult.error.message}`,
    };
  }
  if (!companyResult.data) {
    return { ...emptyTicketState, error: "Selecciona una empresa válida." };
  }

  const ticket = {
    title: value(formData, "title"),
    description: value(formData, "description"),
    address: value(formData, "address"),
    machine_brand: value(formData, "machine_brand"),
    machine_model: value(formData, "machine_model"),
    machine_serial: value(formData, "machine_serial"),
    customer_name: value(formData, "customer_name"),
    customer_contact: value(formData, "customer_contact"),
    customer_phone: value(formData, "customer_phone"),
    customer_email: value(formData, "customer_email"),
  };
  if (
    !ticket.title ||
    !ticket.description ||
    !ticket.address ||
    !ticket.customer_name ||
    ticket.title.length > 180 ||
    ticket.description.length > 4000 ||
    ticket.address.length > 300 ||
    ticket.customer_name.length > 160 ||
    ticket.machine_brand.length > 100 ||
    ticket.machine_model.length > 100 ||
    ticket.machine_serial.length > 120
  ) {
    return {
      ...emptyTicketState,
      error: "Revisa los campos obligatorios y sus longitudes.",
    };
  }
  if (ticket.customer_email && !validEmail(ticket.customer_email)) {
    return { ...emptyTicketState, error: "El correo del cliente no es válido." };
  }
  if (ticket.customer_contact.length > 160 || ticket.customer_phone.length > 40) {
    return { ...emptyTicketState, error: "Revisa los datos de contacto del cliente." };
  }

  const token = randomBytes(32).toString("base64url");
  const date = new Date();
  const datePart = date.toISOString().slice(2, 10).replaceAll("-", "");
  const reference = `SRV-${datePart}-${randomBytes(3).toString("hex").toUpperCase()}`;
  const { data: created, error } = await supabase
    .from("tickets")
    .insert({
      ...ticket,
      company_id: companyId,
      reference,
      access_token_hash: hashAccessToken(token),
    })
    .select("id, reference")
    .single();

  if (error || !created) {
    return {
      ...emptyTicketState,
      error: `No se pudo crear el ticket: ${error?.message ?? "respuesta vacía"}`,
    };
  }

  const actionUrl = new URL(`/tecnico/${token}`, baseUrl).toString();
  const body = [
    `Ticket ${created.reference}`,
    `Asunto: ${ticket.title}`,
    `Cliente: ${ticket.customer_name}`,
    ticket.customer_contact ? `Persona de contacto: ${ticket.customer_contact}` : "",
    ticket.customer_phone ? `Teléfono: ${ticket.customer_phone}` : "",
    ticket.customer_email ? `Correo del cliente: ${ticket.customer_email}` : "",
    `Dirección del servicio: ${ticket.address}`,
    `Avería comunicada: ${ticket.description}`,
    ticket.machine_brand ? `Marca: ${ticket.machine_brand}` : "",
    ticket.machine_model ? `Modelo: ${ticket.machine_model}` : "",
    ticket.machine_serial ? `Número de serie: ${ticket.machine_serial}` : "",
    "",
    `Rellena la actuación desde este enlace: ${actionUrl}`,
  ]
    .filter(Boolean)
    .join("\n");
  const subject = `Nuevo ticket ${created.reference} - ${ticket.title}`;
  const mailto = `mailto:${encodeURIComponent(companyResult.data.email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  revalidatePath("/admin");
  return {
    ...emptyTicketState,
    reference: created.reference,
    mailto,
    emailTo: companyResult.data.email,
    emailSubject: subject,
    emailBody: body,
    technicianUrl: actionUrl,
    message: "Ticket creado. Revisa el borrador y pulsa Enviar en tu correo.",
  };
}

export async function savePublicAction(
  _previousState: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const token = value(formData, "token");
  const laborTime = value(formData, "labor_time");
  const kilometersText = value(formData, "kilometers");
  const submit = value(formData, "intent") === "submit";

  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) {
    return { ...emptyActionState, error: "El enlace no es válido." };
  }
  if (laborTime && !/^\d{1,3}:[0-5]\d$/.test(laborTime)) {
    return { ...emptyActionState, error: "Indica el tiempo en formato HH:MM." };
  }
  if (kilometersText && !/^\d{1,6}$/.test(kilometersText)) {
    return { ...emptyActionState, error: "Indica los kilómetros como un número entero." };
  }

  const textFields = {
    work_performed: value(formData, "work_performed"),
    parts_used: value(formData, "parts_used"),
    signer_name: value(formData, "signer_name"),
  };
  if (
    textFields.work_performed.length > 4000 ||
    textFields.parts_used.length > 2000 ||
    textFields.signer_name.length > 160
  ) {
    return { ...emptyActionState, error: "Uno o más campos superan el límite permitido." };
  }

  const supabase = createSupabaseAdminClient();
  const { data: ticket, error: ticketError } = await supabase
    .from("tickets")
    .select("id")
    .eq("access_token_hash", hashAccessToken(token))
    .is("access_revoked_at", null)
    .maybeSingle();

  if (ticketError) {
    return { ...emptyActionState, error: `No se pudo validar el enlace: ${ticketError.message}` };
  }
  if (!ticket) {
    return { ...emptyActionState, error: "El enlace no es válido o ha sido revocado." };
  }

  const photos = formData.getAll("photos").filter(
    (item): item is File => item instanceof File && item.size > 0,
  );
  const signatureData = value(formData, "signature_data");
  if (
    photos.length > 5 ||
    photos.some(
      (file) =>
        !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
        file.size > 10_000_000,
    )
  ) {
    return {
      ...emptyActionState,
      error: "Adjunta como máximo 5 imágenes JPG, PNG o WebP de hasta 10 MB cada una.",
    };
  }
  if (photos.length > 0) {
    const { count, error: photoCountError } = await supabase
      .from("ticket_attachments")
      .select("id", { count: "exact", head: true })
      .eq("ticket_id", ticket.id)
      .eq("kind", "photo");
    if (photoCountError) {
      return {
        ...emptyActionState,
        error: `No se pudo comprobar cuántas fotos tiene el ticket: ${photoCountError.message}`,
      };
    }
    if ((count ?? 0) + photos.length > 5) {
      return {
        ...emptyActionState,
        error: `El ticket ya tiene ${count ?? 0} fotos. El máximo total es 5.`,
      };
    }
  }
  if (
    signatureData &&
    (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(signatureData) ||
      signatureData.length > 1_500_000)
  ) {
    return { ...emptyActionState, error: "La firma no tiene un formato válido." };
  }
  if (submit && !signatureData) {
    return {
      ...emptyActionState,
      error: "La firma del cliente es obligatoria para enviar la actuación.",
    };
  }
  if (signatureData && !textFields.signer_name) {
    return { ...emptyActionState, error: "Escribe el nombre de quien firma." };
  }
  if (
    submit &&
    !laborTime &&
    !kilometersText &&
    !Object.values(textFields).some(Boolean) &&
    photos.length === 0 &&
    !signatureData
  ) {
    return {
      ...emptyActionState,
      error: "Completa algún dato de la actuación antes de enviarla.",
    };
  }

  const uploads: { file: File; kind: "photo" | "signature" }[] = photos.map((file) => ({
    file,
    kind: "photo",
  }));
  if (signatureData) {
    const base64 = signatureData.slice("data:image/png;base64,".length);
    uploads.push({
      file: new File([Buffer.from(base64, "base64")], "firma-cliente.png", {
        type: "image/png",
      }),
      kind: "signature",
    });
  }

  const uploaded: { storage_path: string; file_name: string; kind: "photo" | "signature" }[] =
    [];
  for (const upload of uploads) {
    const safeName = upload.file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const storagePath = `${ticket.id}/${randomUUID()}-${safeName}`;
    const { error: uploadError } = await supabase.storage
      .from("ticket-action-evidence")
      .upload(storagePath, upload.file, {
        contentType: upload.file.type,
        upsert: false,
      });

    if (uploadError) {
      const { error: cleanupError } = uploaded.length
        ? await supabase.storage
            .from("ticket-action-evidence")
            .remove(uploaded.map((item) => item.storage_path))
        : { error: null };
      return {
        ...emptyActionState,
        error: `No se pudo subir ${upload.file.name}: ${uploadError.message}${
          cleanupError ? ` No se pudieron limpiar algunos archivos: ${cleanupError.message}` : ""
        }`,
      };
    }

    uploaded.push({
      storage_path: storagePath,
      file_name: upload.file.name,
      kind: upload.kind,
    });
  }

  const { data, error } = await supabase.rpc("save_public_ticket_action", {
    token_hash_input: hashAccessToken(token),
    submit_input: submit,
    labor_minutes_input: laborTime
      ? Number(laborTime.split(":")[0]) * 60 + Number(laborTime.split(":")[1])
      : null,
    kilometers_input: kilometersText ? Number(kilometersText) : null,
    work_performed_input: textFields.work_performed || null,
    parts_used_input: textFields.parts_used || null,
    signer_name_input: textFields.signer_name || null,
  });

  if (error) {
    const { error: cleanupError } = uploaded.length
      ? await supabase.storage
          .from("ticket-action-evidence")
          .remove(uploaded.map((item) => item.storage_path))
      : { error: null };
    return {
      ...emptyActionState,
      error: `${error.message}${
        cleanupError ? ` No se pudieron limpiar algunos archivos: ${cleanupError.message}` : ""
      }`,
    };
  }

  if (uploaded.length) {
    const { error: attachmentError } = await supabase
      .from("ticket_attachments")
      .insert(uploaded.map((item) => ({ ...item, ticket_id: ticket.id })));

    if (attachmentError) {
      const { error: cleanupError } = await supabase.storage
        .from("ticket-action-evidence")
        .remove(uploaded.map((item) => item.storage_path));
      return {
        ...emptyActionState,
        error: `La actuación se guardó, pero no se pudieron registrar las imágenes: ${attachmentError.message}${
          cleanupError ? ` No se pudieron limpiar algunos archivos: ${cleanupError.message}` : ""
        }`,
      };
    }
  }

  revalidatePath("/admin");
  revalidatePath(`/admin/tickets/${ticket.id}`);
  return {
    ...emptyActionState,
    message: data
      ? "Actuación enviada. Puedes corregir los campos permitidos durante 48 horas."
      : "Borrador guardado. Puedes volver a este enlace para continuar.",
    firstSubmittedAt: data,
    editableUntil: data
      ? new Date(Date.parse(data) + 48 * 60 * 60 * 1000).toISOString()
      : null,
  };
}

export async function updateTicketStatus(
  previousState: TicketStatusState,
  formData: FormData,
): Promise<TicketStatusState> {
  const { supabase } = await requireAdmin();
  const ticketId = value(formData, "ticket_id");
  const requestedStatus = value(formData, "status");
  const status = TICKET_STATUSES.find((item) => item.value === requestedStatus);

  if (!ticketId) {
    return { ...previousState, error: "No se indicó el ticket." };
  }
  if (!status) {
    return { ...previousState, error: "Selecciona un estado válido." };
  }

  const { data, error } = await supabase
    .from("tickets")
    .update({ status: status.value, updated_at: new Date().toISOString() })
    .eq("id", ticketId)
    .select("id")
    .maybeSingle();

  if (error) {
    return {
      ...previousState,
      error: `No se pudo actualizar el estado: ${error.message}`,
    };
  }
  if (!data) {
    return {
      ...previousState,
      error: "No se encontró el ticket para actualizar su estado.",
    };
  }

  revalidatePath("/admin");
  revalidatePath(`/admin/tickets/${ticketId}`);
  return { status: status.value, error: null };
}

export async function revokeTicketAccess(formData: FormData) {
  const { supabase } = await requireAdmin();
  const ticketId = value(formData, "ticket_id");
  if (!ticketId) throw new Error("No se indicó el ticket.");

  const { error } = await supabase
    .from("tickets")
    .update({ access_revoked_at: new Date().toISOString() })
    .eq("id", ticketId);

  if (error) throw new Error(`No se pudo revocar el enlace: ${error.message}`);
  revalidatePath("/admin");
  revalidatePath(`/admin/tickets/${ticketId}`);
}

export async function generateTechnicianLink(
  _previousState: TechnicianLinkState,
  formData: FormData,
): Promise<TechnicianLinkState> {
  const { supabase } = await requireAdmin();
  const ticketId = value(formData, "ticket_id");
  if (!ticketId) {
    return { error: "No se indicó el ticket.", url: null };
  }

  const appUrl = process.env.APP_URL;
  if (!appUrl) {
    return { error: "Configura APP_URL antes de generar enlaces.", url: null };
  }
  let baseUrl: URL;
  try {
    baseUrl = new URL(appUrl);
  } catch {
    return { error: "La configuración APP_URL no es una URL válida.", url: null };
  }
  if (
    !["http:", "https:"].includes(baseUrl.protocol) ||
    baseUrl.username ||
    baseUrl.password ||
    (process.env.NODE_ENV === "production" && baseUrl.protocol !== "https:")
  ) {
    return {
      error: "APP_URL debe ser una dirección web HTTP o HTTPS válida.",
      url: null,
    };
  }

  const token = randomBytes(32).toString("base64url");
  const { data, error } = await supabase
    .from("tickets")
    .update({
      access_token_hash: hashAccessToken(token),
      access_revoked_at: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", ticketId)
    .select("id")
    .maybeSingle();

  if (error) {
    return { error: `No se pudo generar el enlace: ${error.message}`, url: null };
  }
  if (!data) {
    return { error: "No se encontró el ticket para generar el enlace.", url: null };
  }

  revalidatePath("/admin");
  revalidatePath(`/admin/tickets/${ticketId}`);
  return {
    error: null,
    url: new URL(`/tecnico/${token}`, baseUrl).toString(),
  };
}
