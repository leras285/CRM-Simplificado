alter type public.ticket_status add value if not exists 'closed';
alter type public.ticket_status add value if not exists 'invoiced';
alter type public.ticket_status add value if not exists 'paid';
alter type public.ticket_status add value if not exists 'in_progress';
