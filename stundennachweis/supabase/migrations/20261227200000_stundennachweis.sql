-- Digitaler Stundennachweis fürs Lager
--
-- Grundsatz: Mitarbeiter und Büro dürfen Tabellen nur LESEN (per RLS).
-- Geschrieben wird ausschließlich über die Funktionen unten, damit eine
-- bestätigte Schicht nicht unbemerkt geändert werden kann.

create table public.st_companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  join_code text not null unique,
  created_at timestamptz not null default now()
);

create table public.st_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  company_id uuid not null references public.st_companies (id),
  full_name text not null check (char_length(full_name) between 3 and 120),
  role text not null check (role in ('worker', 'office')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.st_members (company_id);

-- Eine Schicht von Start bis Feierabend. user_id hat bewusst keinen
-- Fremdschlüssel: Das Löschen eines Kontos darf keine Nachweise löschen.
create table public.st_shifts (
  id uuid primary key,
  company_id uuid not null references public.st_companies (id),
  user_id uuid not null,
  worker_name text not null,
  company_name text not null,
  started_at timestamptz not null,
  ended_at timestamptz,
  break_min integer check (break_min between 0 and 600),
  note text not null default '' check (char_length(note) <= 1000),
  -- Uhrzeit kam nicht zeitgleich mit dem Knopfdruck an: nachgetragen,
  -- korrigiert oder ohne Netz gestempelt.
  start_late boolean not null default false,
  end_late boolean not null default false,
  status text not null default 'open' check (status in ('open', 'confirmed', 'returned', 'void')),
  confirmed_at timestamptz,
  -- Grund für Rückgabe oder Storno und wer es war.
  reason text,
  reason_by text,
  checked_at timestamptz,
  checked_by text,
  rev integer not null default 1,
  updated_at timestamptz not null default now(),
  check (ended_at is null or (ended_at > started_at and ended_at <= started_at + interval '24 hours'))
);
create index on public.st_shifts (company_id, started_at desc);
create index on public.st_shifts (user_id, started_at desc);

-- Jede bestätigte Fassung bleibt erhalten.
create table public.st_shift_versions (
  id bigint generated always as identity primary key,
  shift_id uuid not null references public.st_shifts (id),
  company_id uuid not null,
  user_id uuid not null,
  rev integer not null,
  snapshot jsonb not null,
  created_at timestamptz not null default now()
);
create index on public.st_shift_versions (shift_id);

-- ---------------------------------------------------------------- Rechte

create function public.st_my_company() returns uuid
language sql stable security definer set search_path = '' as $$
  select company_id from public.st_members where user_id = auth.uid() and active
$$;

create function public.st_is_office() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.st_members
    where user_id = auth.uid() and active and role = 'office'
  )
$$;

alter table public.st_companies enable row level security;
alter table public.st_members enable row level security;
alter table public.st_shifts enable row level security;
alter table public.st_shift_versions enable row level security;

revoke all on public.st_companies, public.st_members,
  public.st_shifts, public.st_shift_versions from anon, authenticated;
grant select on public.st_companies, public.st_members,
  public.st_shifts, public.st_shift_versions to authenticated;

create policy "eigene Firma" on public.st_companies for select to authenticated
  using (id = (select public.st_my_company()));

create policy "eigener Eintrag oder Büro" on public.st_members for select to authenticated
  using (user_id = (select auth.uid())
    or (company_id = (select public.st_my_company()) and (select public.st_is_office())));

create policy "eigene Schichten oder Büro" on public.st_shifts for select to authenticated
  using (user_id = (select auth.uid())
    or (company_id = (select public.st_my_company()) and (select public.st_is_office())));

create policy "eigene Fassungen oder Büro" on public.st_shift_versions for select to authenticated
  using (user_id = (select auth.uid())
    or (company_id = (select public.st_my_company()) and (select public.st_is_office())));

-- ------------------------------------------------------- Firma und Team

create function public.st_new_code() returns text
language sql volatile set search_path = '' as $$
  select upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))
$$;

create function public.st_create_company(p_name text, p_full_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  if exists (select 1 from public.st_members where user_id = auth.uid()) then
    raise exception 'Du gehörst bereits zu einer Firma';
  end if;
  insert into public.st_companies (name, join_code)
    values (trim(p_name), public.st_new_code()) returning id into v_id;
  insert into public.st_members (user_id, company_id, full_name, role)
    values (auth.uid(), v_id, trim(p_full_name), 'office');
end $$;

create function public.st_join_company(p_code text, p_full_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  if exists (select 1 from public.st_members where user_id = auth.uid()) then
    raise exception 'Du gehörst bereits zu einer Firma';
  end if;
  select id into v_id from public.st_companies where join_code = upper(trim(p_code));
  if v_id is null then raise exception 'Dieser Firmencode ist nicht gültig'; end if;
  insert into public.st_members (user_id, company_id, full_name, role)
    values (auth.uid(), v_id, trim(p_full_name), 'worker');
end $$;

create function public.st_rotate_code() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.st_is_office() then raise exception 'Nur für das Büro'; end if;
  update public.st_companies set join_code = public.st_new_code()
    where id = public.st_my_company();
end $$;

create function public.st_rename_company(p_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.st_is_office() then raise exception 'Nur für das Büro'; end if;
  if char_length(trim(coalesce(p_name, ''))) not between 2 and 120 then
    raise exception 'Bitte einen Firmennamen angeben';
  end if;
  update public.st_companies set name = trim(p_name) where id = public.st_my_company();
end $$;

-- Beim Sperren wird der Firmencode erneuert. Sonst könnte sich die Person
-- mit dem alten Code einfach wieder anmelden.
create function public.st_set_member(p_user uuid, p_role text, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.st_is_office() then raise exception 'Nur für das Büro'; end if;
  if p_user = auth.uid() then
    raise exception 'Den eigenen Zugang kann nur ein anderer Büro-Zugang ändern';
  end if;
  update public.st_members set role = p_role, active = p_active
    where user_id = p_user and company_id = public.st_my_company();
  if not found then raise exception 'Mitarbeiter nicht gefunden'; end if;
  if not p_active then
    update public.st_companies set join_code = public.st_new_code()
      where id = public.st_my_company();
  end if;
end $$;

create function public.st_set_name(p_full_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if char_length(trim(coalesce(p_full_name, ''))) not between 3 and 120 then
    raise exception 'Bitte Vor- und Nachnamen angeben';
  end if;
  update public.st_members set full_name = trim(p_full_name)
    where user_id = auth.uid() and active;
  if not found then raise exception 'Kein aktiver Zugang'; end if;
end $$;

-- ------------------------------------------------------------- Schichten

-- Speichert eine eigene Schicht. p_base_rev ist die Fassung, auf der das
-- Gerät aufbaut (0 = neu). Passt sie nicht -> 'ST_CONFLICT'. Dieselbe
-- Meldung ein zweites Mal (Antwort ging unterwegs verloren) ist kein Fehler.
create function public.st_save_shift(
  p_id uuid, p_start timestamptz, p_end timestamptz, p_break integer,
  p_note text, p_confirm boolean, p_base_rev integer
) returns public.st_shifts
language plpgsql security definer set search_path = '' as $$
declare
  v_member public.st_members;
  v_company text;
  v_old public.st_shifts;
  v_row public.st_shifts;
  v_note text := trim(coalesce(p_note, ''));
begin
  select * into v_member from public.st_members where user_id = auth.uid() and active;
  if v_member.user_id is null then raise exception 'Kein aktiver Zugang'; end if;
  select name into v_company from public.st_companies where id = v_member.company_id;
  -- Zwei Geräte derselben Person nacheinander abarbeiten.
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text, 0));

  if p_id is null or p_start is null or p_confirm is null or p_base_rev is null then
    raise exception 'Ungültige Daten';
  end if;

  select * into v_old from public.st_shifts where id = p_id for update;
  if v_old.id is not null and v_old.user_id <> auth.uid() then raise exception 'Ungültige Daten'; end if;
  if v_old.id is not null and v_old.started_at = p_start and v_old.ended_at is not distinct from p_end
     and v_old.break_min is not distinct from p_break and v_old.note = v_note
     and ((p_confirm and v_old.status = 'confirmed') or (not p_confirm and v_old.status = 'open')) then
    return v_old;
  end if;
  if coalesce(v_old.rev, 0) <> p_base_rev or v_old.status in ('confirmed', 'void') then
    raise exception 'ST_CONFLICT';
  end if;
  if v_old.id is not null and v_old.company_id <> v_member.company_id then
    raise exception 'Die Schicht gehört zu einer anderen Firma';
  end if;

  -- Kleine Abweichungen der Handy-Uhr sind erlaubt.
  if greatest(p_start, p_end) > now() + interval '5 minutes' then
    raise exception 'Die Uhrzeit liegt in der Zukunft. Bitte die Uhr am Handy prüfen.';
  end if;
  if p_end <= p_start then raise exception 'Feierabend muss nach dem Start liegen'; end if;
  if p_end > p_start + interval '24 hours' then
    raise exception 'Eine Schicht kann höchstens 24 Stunden dauern';
  end if;
  if char_length(v_note) > 1000 then raise exception 'Die Bemerkung ist zu lang'; end if;
  if p_break not between 0 and 600 then raise exception 'Die Pause ist ungültig'; end if;
  if p_break * interval '1 minute' >= p_end - p_start then
    raise exception 'Die Pause ist länger als die Schicht';
  end if;
  if p_confirm and (p_end is null or p_break is null) then
    raise exception 'Feierabend oder Pause fehlt noch';
  end if;
  if exists (
    select 1 from public.st_shifts s
    where s.user_id = auth.uid() and s.id <> p_id and s.status <> 'void'
      and tstzrange(s.started_at, s.ended_at) && tstzrange(p_start, p_end)
  ) then
    raise exception 'Die Zeit überschneidet sich mit einer anderen Schicht';
  end if;

  if v_old.id is null then
    insert into public.st_shifts (id, company_id, user_id, worker_name, company_name,
        started_at, ended_at, break_min, note, start_late, end_late, status, confirmed_at)
      values (p_id, v_member.company_id, auth.uid(), v_member.full_name, v_company,
        p_start, p_end, p_break, v_note,
        p_start < now() - interval '10 minutes',
        coalesce(p_end < now() - interval '10 minutes', false),
        case when p_confirm then 'confirmed' else 'open' end,
        case when p_confirm then now() end)
      returning * into v_row;
  else
    update public.st_shifts set
        worker_name = v_member.full_name, company_name = v_company,
        started_at = p_start, ended_at = p_end, break_min = p_break, note = v_note,
        start_late = case when p_start = v_old.started_at then v_old.start_late
          else p_start < now() - interval '10 minutes' end,
        end_late = case when p_end is null then false
          when p_end is not distinct from v_old.ended_at then v_old.end_late
          else p_end < now() - interval '10 minutes' end,
        status = case when p_confirm then 'confirmed' else v_old.status end,
        confirmed_at = case when p_confirm then now() end,
        rev = v_old.rev + 1, updated_at = now()
      where id = p_id returning * into v_row;
  end if;

  if p_confirm then
    insert into public.st_shift_versions (shift_id, company_id, user_id, rev, snapshot)
      values (v_row.id, v_row.company_id, v_row.user_id, v_row.rev, to_jsonb(v_row));
  end if;
  return v_row;
end $$;

create function public.st_check_shift(p_id uuid, p_checked boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.st_is_office() then raise exception 'Nur für das Büro'; end if;
  update public.st_shifts set
      checked_at = case when p_checked then now() end,
      checked_by = case when p_checked then
        (select full_name from public.st_members where user_id = auth.uid()) end
    where id = p_id and company_id = public.st_my_company() and status = 'confirmed';
  if not found then raise exception 'Nur bestätigte Schichten können geprüft werden'; end if;
end $$;

create function public.st_return_shift(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.st_is_office() then raise exception 'Nur für das Büro'; end if;
  if char_length(trim(coalesce(p_reason, ''))) not between 3 and 500 then
    raise exception 'Bitte einen Grund angeben';
  end if;
  update public.st_shifts
    set status = 'returned', reason = trim(p_reason),
        reason_by = (select full_name from public.st_members where user_id = auth.uid()),
        confirmed_at = null, checked_at = null, checked_by = null,
        rev = rev + 1, updated_at = now()
    where id = p_id and company_id = public.st_my_company() and status = 'confirmed';
  if not found then raise exception 'Diese Schicht kann nicht zurückgegeben werden'; end if;
end $$;

-- Storno statt Löschen: Der Eintrag zählt nicht mehr, bleibt aber sichtbar.
-- Mitarbeiter können nur stornieren, was sie noch nicht bestätigt haben.
create function public.st_void_shift(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if public.st_my_company() is null then raise exception 'Kein aktiver Zugang'; end if;
  if char_length(trim(coalesce(p_reason, ''))) not between 3 and 500 then
    raise exception 'Bitte einen Grund angeben';
  end if;
  update public.st_shifts
    set status = 'void', reason = trim(p_reason),
        reason_by = (select full_name from public.st_members where user_id = auth.uid()),
        checked_at = null, checked_by = null,
        rev = rev + 1, updated_at = now()
    where id = p_id and company_id = public.st_my_company() and status <> 'void'
      and (public.st_is_office() or (user_id = auth.uid() and status in ('open', 'returned')));
  if not found then raise exception 'Diese Schicht kann nicht storniert werden'; end if;
end $$;

-- ----------------------------------------------------------------- Konto

-- Ist die angemeldete Person der letzte aktive Büro-Zugang ihrer Firma?
create function public.st_is_last_office() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.st_is_office() and not exists (
    select 1 from public.st_members
    where company_id = public.st_my_company() and active and role = 'office'
      and user_id <> auth.uid()
  )
$$;

create function public.st_leave_company() returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.st_companies where id = public.st_my_company() for update;
  if public.st_is_last_office() then
    raise exception 'Bitte zuerst jemand anderem Büro-Rechte geben';
  end if;
  -- Gesperrte dürfen ihren Eintrag nicht löschen, sonst wäre die Sperre umgehbar.
  delete from public.st_members where user_id = auth.uid() and active;
  if not found then raise exception 'Kein aktiver Zugang'; end if;
end $$;

-- Löscht das eigene Konto. Schichten bleiben bei der Firma, weil sie diese
-- aufbewahren muss. Der letzte Büro-Zugang löscht die ganze Firma und muss
-- dafür den Firmennamen eintippen.
create function public.st_delete_account(p_company_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_company public.st_companies;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  select * into v_company from public.st_companies where id = public.st_my_company() for update;
  if public.st_is_last_office() then
    if exists (select 1 from public.st_members
        where company_id = v_company.id and active and user_id <> auth.uid()) then
      raise exception 'Bitte zuerst jemand anderem Büro-Rechte geben oder alle Mitarbeiter sperren';
    end if;
    if trim(coalesce(p_company_name, '')) <> v_company.name then
      raise exception 'Bitte den Firmennamen genau so eintippen, wie er oben steht';
    end if;
    delete from public.st_shift_versions where company_id = v_company.id;
    delete from public.st_shifts where company_id = v_company.id;
    delete from public.st_members where company_id = v_company.id;
    delete from public.st_companies where id = v_company.id;
  end if;
  delete from auth.users where id = auth.uid();
end $$;

-- Funktionen sind in Postgres standardmäßig für alle ausführbar.
revoke execute on function
  public.st_my_company(), public.st_is_office(), public.st_new_code(),
  public.st_create_company(text, text), public.st_join_company(text, text),
  public.st_rotate_code(), public.st_rename_company(text),
  public.st_set_member(uuid, text, boolean), public.st_set_name(text),
  public.st_save_shift(uuid, timestamptz, timestamptz, integer, text, boolean, integer),
  public.st_check_shift(uuid, boolean), public.st_return_shift(uuid, text),
  public.st_void_shift(uuid, text), public.st_is_last_office(),
  public.st_leave_company(), public.st_delete_account(text)
from public, anon, authenticated;
grant execute on function
  public.st_my_company(), public.st_is_office(),
  public.st_create_company(text, text), public.st_join_company(text, text),
  public.st_rotate_code(), public.st_rename_company(text),
  public.st_set_member(uuid, text, boolean), public.st_set_name(text),
  public.st_save_shift(uuid, timestamptz, timestamptz, integer, text, boolean, integer),
  public.st_check_shift(uuid, boolean), public.st_return_shift(uuid, text),
  public.st_void_shift(uuid, text), public.st_is_last_office(),
  public.st_leave_company(), public.st_delete_account(text)
to authenticated;
