# CRM Simplificado

Aplicación para gestionar reparaciones de cafeteras. La administración crea
tickets, asigna una empresa y prepara un borrador de correo con el ticket y un
enlace privado para que el técnico rellene una única actuación, sin iniciar
sesión. El correo se envía manualmente desde el gestor de correo del usuario.

## Configuración

1. Crea un proyecto Supabase y ejecuta [`supabase/schema.sql`](./supabase/schema.sql)
   desde SQL Editor.
   Si ya habías ejecutado el esquema, ejecuta también
   [`supabase/migrations/20261226000100_company_details.sql`](./supabase/migrations/20261226000100_company_details.sql)
   para añadir CIF, dirección, persona de contacto y teléfono a las empresas.
   Para una base de datos existente, ejecuta después, en orden,
   [`supabase/migrations/20261226000200_ticket_status_values.sql`](./supabase/migrations/20261226000200_ticket_status_values.sql)
   y [`supabase/migrations/20261226000300_ticket_workflow.sql`](./supabase/migrations/20261226000300_ticket_workflow.sql).
2. En **Authentication → Users**, crea la cuenta del administrador. Inserta su
   UUID en `admin_users`:

   ```sql
   insert into public.admin_users (id)
   values ('UUID_DEL_USUARIO');
   ```

   Desactiva el registro público en Supabase Auth; la aplicación no ofrece
   registro de cuentas.
3. Copia `.env.example` a `.env.local` y define `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` y `APP_URL`.
   La clave secreta se usa solo en el servidor para validar enlaces de técnico
   y almacenar archivos privados. Nunca la publiques ni la uses en variables
   `NEXT_PUBLIC_*`.
4. Instala y ejecuta:

   ```bash
   npm install
   npm run dev
   ```

5. Inicia sesión como administrador, registra las empresas con sus correos y
   crea tickets. Después de crear un ticket, abre el borrador generado y envíalo
   manualmente. El correo automático queda pendiente de conectar al sistema que
   confirme la empresa (por ejemplo, Microsoft 365 u otro proveedor).

## Enlace del técnico

El enlace contiene un token aleatorio de alta entropía; en la base de datos solo
se guarda su hash. Si se necesita volver a compartir el acceso, la administración
puede generar un enlace nuevo; esto invalida el anterior. El enlace puede
reutilizarse para guardar un borrador y continuar después. Tras el primer envío,
horas y kilómetros quedan bloqueados; los demás campos se pueden corregir
durante 48 horas. La administración puede revocar el enlace. Los archivos
adjuntos se guardan en un bucket privado.
Los tickets comienzan abiertos; al guardar un borrador pasan a en curso y al
enviar la actuación se cierran. La administración puede marcarlos como
facturados o cobrados desde su ficha.

## Comprobaciones

```bash
npm run lint
npm run typecheck
npm run build
```