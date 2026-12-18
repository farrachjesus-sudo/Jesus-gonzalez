-- =====================================================================
-- Pago por SINPE Móvil con confirmación manual
-- =====================================================================
-- El cliente puede DECLARAR que ya pagó (referencia del comprobante).
-- Eso NO cambia el estado de la inscripción: solo el administrador lo
-- confirma, después de comprobar el movimiento en su banca
-- (admin_register_registration_payment). Ningún mensaje automático
-- confirma un pago.

alter table public.business_settings
  add column sinpe_number text
  check (sinpe_number is null or sinpe_number ~ '^[0-9]{4}-?[0-9]{4}$');

update public.business_settings set sinpe_number = '7192-2679' where id = 1;

alter table public.registration_requests
  add column payment_reference   text check (payment_reference is null or char_length(payment_reference) between 4 and 60),
  add column payment_note        text check (payment_note is null or char_length(payment_note) <= 300),
  add column payment_declared_at timestamptz;

create or replace function public.client_declare_payment(p_reference text, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ref text := btrim(coalesce(p_reference, ''));
  v_req record;
begin
  if char_length(v_ref) < 4 or char_length(v_ref) > 60 or v_ref !~ '^[A-Za-z0-9 .\-]+$' then
    raise exception 'La referencia del SINPE debe tener entre 4 y 60 caracteres (letras, números, guiones o puntos).';
  end if;

  select id, full_name into v_req
    from public.registration_requests
   where user_id = auth.uid() and status in ('solicitada', 'pendiente_pago')
   order by created_at desc
   limit 1;
  if not found then
    raise exception 'No tienes una solicitud de inscripción abierta.';
  end if;

  update public.registration_requests
     set payment_reference = v_ref,
         payment_note = nullif(left(btrim(coalesce(p_note, '')), 300), ''),
         payment_declared_at = now()
   where id = v_req.id;

  perform public.notify_admins('pago_declarado', 'PAGO DECLARADO',
    v_req.full_name || ' declaró el pago SINPE. Referencia: ' || v_ref || '. Verifícalo en tu banca.',
    jsonb_build_object('request_id', v_req.id));
end;
$$;

revoke all on function public.client_declare_payment(text, text) from public, anon;
grant execute on function public.client_declare_payment(text, text) to authenticated;
