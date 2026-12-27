-- Digitales Fahrtenbuch (Fahrzeuge bis 3,5 t)
--
-- Grundsatz: Fahrer und Büro dürfen Tabellen nur LESEN (per RLS).
-- Geschrieben wird ausschließlich über die Funktionen unten, damit ein
-- abgegebener Tag nicht unbemerkt geändert werden kann.

create table public.fb_companies (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  join_code text not null unique,
  created_at timestamptz not null default now()
);

create table public.fb_members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  company_id uuid not null references public.fb_companies (id),
  full_name text not null check (char_length(full_name) between 3 and 120),
  role text not null check (role in ('driver', 'office')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.fb_members (company_id);

create table public.fb_vehicles (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.fb_companies (id),
  plate text not null check (char_length(plate) between 3 and 15),
  label text not null default '' check (char_length(label) <= 80),
  active boolean not null default true,
  last_km integer,
  last_km_day date,
  unique (company_id, plate)
);

-- Ein Blatt pro Fahrer und Kalendertag. driver_id hat bewusst keinen
-- Fremdschlüssel: Das Löschen eines Kontos darf keine Nachweise löschen.
create table public.fb_days (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.fb_companies (id),
  driver_id uuid not null,
  driver_name text not null,
  day date not null,
  kind text not null default 'work' check (kind in ('work', 'free')),
  events jsonb not null default '[]',
  legs jsonb not null default '[]',
  note text not null default '',
  signature text,
  status text not null default 'open' check (status in ('open', 'submitted', 'returned')),
  return_reason text,
  rev integer not null default 1,
  submitted_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (driver_id, day)
);
create index on public.fb_days (company_id, day desc);

-- Jede abgegebene Fassung bleibt erhalten.
create table public.fb_day_versions (
  id bigint generated always as identity primary key,
  day_id uuid not null references public.fb_days (id),
  company_id uuid not null,
  driver_id uuid not null,
  rev integer not null,
  snapshot jsonb not null,
  created_at timestamptz not null default now()
);
create index on public.fb_day_versions (day_id);

-- ---------------------------------------------------------------- Rechte

create function public.fb_my_company() returns uuid
language sql stable security definer set search_path = '' as $$
  select company_id from public.fb_members where user_id = auth.uid() and active
$$;

create function public.fb_is_office() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.fb_members
    where user_id = auth.uid() and active and role = 'office'
  )
$$;

alter table public.fb_companies enable row level security;
alter table public.fb_members enable row level security;
alter table public.fb_vehicles enable row level security;
alter table public.fb_days enable row level security;
alter table public.fb_day_versions enable row level security;

revoke all on public.fb_companies, public.fb_members, public.fb_vehicles,
  public.fb_days, public.fb_day_versions from anon, authenticated;
grant select on public.fb_companies, public.fb_members, public.fb_vehicles,
  public.fb_days, public.fb_day_versions to authenticated;

create policy "eigene Firma" on public.fb_companies for select to authenticated
  using (id = (select public.fb_my_company()));

create policy "eigener Eintrag oder Büro" on public.fb_members for select to authenticated
  using (user_id = (select auth.uid())
    or (company_id = (select public.fb_my_company()) and (select public.fb_is_office())));

create policy "Fahrzeuge der Firma" on public.fb_vehicles for select to authenticated
  using (company_id = (select public.fb_my_company()));

create policy "eigene Tage oder Büro" on public.fb_days for select to authenticated
  using (driver_id = (select auth.uid())
    or (company_id = (select public.fb_my_company()) and (select public.fb_is_office())));

create policy "eigene Fassungen oder Büro" on public.fb_day_versions for select to authenticated
  using (driver_id = (select auth.uid())
    or (company_id = (select public.fb_my_company()) and (select public.fb_is_office())));

-- ------------------------------------------------------------ Funktionen

create function public.fb_new_code() returns text
language sql volatile set search_path = '' as $$
  select upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10))
$$;

create function public.fb_create_company(p_name text, p_full_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  if exists (select 1 from public.fb_members where user_id = auth.uid()) then
    raise exception 'Du gehörst bereits zu einer Firma';
  end if;
  insert into public.fb_companies (name, join_code)
    values (trim(p_name), public.fb_new_code()) returning id into v_id;
  insert into public.fb_members (user_id, company_id, full_name, role)
    values (auth.uid(), v_id, trim(p_full_name), 'office');
end $$;

create function public.fb_join_company(p_code text, p_full_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'Nicht angemeldet'; end if;
  if exists (select 1 from public.fb_members where user_id = auth.uid()) then
    raise exception 'Du gehörst bereits zu einer Firma';
  end if;
  select id into v_id from public.fb_companies where join_code = upper(trim(p_code));
  if v_id is null then raise exception 'Dieser Firmencode ist nicht gültig'; end if;
  insert into public.fb_members (user_id, company_id, full_name, role)
    values (auth.uid(), v_id, trim(p_full_name), 'driver');
end $$;

create function public.fb_rotate_code() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.fb_is_office() then raise exception 'Nur für das Büro'; end if;
  update public.fb_companies set join_code = public.fb_new_code()
    where id = public.fb_my_company();
end $$;

create function public.fb_set_member(p_user uuid, p_role text, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.fb_is_office() then raise exception 'Nur für das Büro'; end if;
  if p_user = auth.uid() then
    raise exception 'Den eigenen Zugang kann nur ein anderer Büro-Zugang ändern';
  end if;
  update public.fb_members set role = p_role, active = p_active
    where user_id = p_user and company_id = public.fb_my_company();
  if not found then raise exception 'Fahrer nicht gefunden'; end if;
end $$;

create function public.fb_save_vehicle(p_id uuid, p_plate text, p_label text, p_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_plate text := upper(regexp_replace(trim(p_plate), '\s+', ' ', 'g'));
begin
  if not public.fb_is_office() then raise exception 'Nur für das Büro'; end if;
  if p_id is null then
    insert into public.fb_vehicles (company_id, plate, label)
      values (public.fb_my_company(), v_plate, trim(p_label));
  else
    update public.fb_vehicles set plate = v_plate, label = trim(p_label), active = p_active
      where id = p_id and company_id = public.fb_my_company();
    if not found then raise exception 'Fahrzeug nicht gefunden'; end if;
  end if;
exception when unique_violation then
  raise exception 'Dieses Kennzeichen gibt es schon';
end $$;

-- Speichert den Tag des angemeldeten Fahrers. p_base_rev ist die Fassung,
-- auf der das Gerät aufbaut (0 = neu). Passt sie nicht, wurde der Tag
-- inzwischen woanders geändert -> 'FB_CONFLICT'.
create function public.fb_save_day(
  p_day date, p_kind text, p_events jsonb, p_legs jsonb,
  p_note text, p_signature text, p_submit boolean, p_base_rev integer
) returns public.fb_days
language plpgsql security definer set search_path = '' as $$
declare
  v_member public.fb_members;
  v_old public.fb_days;
  v_row public.fb_days;
  v_leg jsonb;
  v_n integer;
begin
  select * into v_member from public.fb_members where user_id = auth.uid() and active;
  if v_member.user_id is null then raise exception 'Kein aktiver Zugang'; end if;

  if p_day > (now() at time zone 'Europe/Berlin')::date then
    raise exception 'Der Tag liegt in der Zukunft';
  end if;
  if jsonb_typeof(p_events) is distinct from 'array'
     or jsonb_typeof(p_legs) is distinct from 'array'
     or jsonb_array_length(p_events) > 300 or jsonb_array_length(p_legs) > 100
     or pg_column_size(p_events) > 100000 or pg_column_size(p_legs) > 100000
     or char_length(coalesce(p_note, '')) > 2000 then
    raise exception 'Ungültige Daten';
  end if;
  if p_signature is not null and (char_length(p_signature) > 300000
     or p_signature !~ '^data:image/png;base64,[A-Za-z0-9+/=]+$') then
    raise exception 'Ungültige Unterschrift';
  end if;

  if p_submit then
    if p_signature is null then raise exception 'Unterschrift fehlt'; end if;
    v_n := jsonb_array_length(p_events);
    if p_kind = 'work' then
      if v_n < 2 or p_events -> (v_n - 1) ->> 'type' is distinct from 'ende' then
        raise exception 'Der Arbeitstag ist noch nicht beendet';
      end if;
      for v_leg in select * from jsonb_array_elements(p_legs) loop
        if coalesce(v_leg ->> 'plate', '') = '' or coalesce(v_leg ->> 'startPlace', '') = ''
           or coalesce(v_leg ->> 'endPlace', '') = ''
           or jsonb_typeof(v_leg -> 'startKm') is distinct from 'number'
           or jsonb_typeof(v_leg -> 'endKm') is distinct from 'number'
           or (v_leg ->> 'endKm')::numeric < (v_leg ->> 'startKm')::numeric then
          raise exception 'Eine Fahrt ist unvollständig';
        end if;
      end loop;
    end if;
  end if;

  select * into v_old from public.fb_days
    where driver_id = auth.uid() and day = p_day for update;

  if coalesce(v_old.rev, 0) <> p_base_rev then raise exception 'FB_CONFLICT'; end if;
  if v_old.status = 'submitted' then raise exception 'FB_CONFLICT'; end if;
  if v_old.id is not null and v_old.company_id <> v_member.company_id then
    raise exception 'Der Tag gehört zu einer anderen Firma';
  end if;

  if v_old.id is null then
    begin
      insert into public.fb_days (company_id, driver_id, driver_name, day, kind, events, legs,
          note, signature, status, submitted_at)
        values (v_member.company_id, auth.uid(), v_member.full_name, p_day, p_kind, p_events, p_legs,
          coalesce(p_note, ''), p_signature,
          case when p_submit then 'submitted' else 'open' end,
          case when p_submit then now() end)
        returning * into v_row;
    exception when unique_violation then raise exception 'FB_CONFLICT';
    end;
  else
    update public.fb_days set
        driver_name = v_member.full_name, kind = p_kind, events = p_events, legs = p_legs,
        note = coalesce(p_note, ''), signature = p_signature,
        status = case when p_submit then 'submitted' else v_old.status end,
        submitted_at = case when p_submit then now() else v_old.submitted_at end,
        rev = v_old.rev + 1, updated_at = now()
      where id = v_old.id returning * into v_row;
  end if;

  if p_submit then
    insert into public.fb_day_versions (day_id, company_id, driver_id, rev, snapshot)
      values (v_row.id, v_row.company_id, v_row.driver_id, v_row.rev, to_jsonb(v_row));
    -- Letzten km-Stand als Vorschlag für den nächsten Fahrer merken.
    for v_leg in select * from jsonb_array_elements(p_legs) loop
      update public.fb_vehicles
        set last_km = (v_leg ->> 'endKm')::numeric::integer, last_km_day = p_day
        where id::text = v_leg ->> 'vehicleId' and company_id = v_row.company_id
          and (last_km_day is null or last_km_day <= p_day);
    end loop;
  end if;

  return v_row;
end $$;

create function public.fb_return_day(p_id uuid, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.fb_is_office() then raise exception 'Nur für das Büro'; end if;
  if char_length(trim(coalesce(p_reason, ''))) not between 3 and 500 then
    raise exception 'Bitte einen Grund angeben';
  end if;
  update public.fb_days
    set status = 'returned', return_reason = trim(p_reason), signature = null,
        rev = rev + 1, updated_at = now()
    where id = p_id and company_id = public.fb_my_company() and status = 'submitted';
  if not found then raise exception 'Dieser Tag kann nicht zurückgegeben werden'; end if;
end $$;

-- Funktionen sind in Postgres standardmäßig für alle ausführbar.
revoke execute on function
  public.fb_new_code(), public.fb_my_company(), public.fb_is_office(),
  public.fb_create_company(text, text), public.fb_join_company(text, text),
  public.fb_rotate_code(), public.fb_set_member(uuid, text, boolean),
  public.fb_save_vehicle(uuid, text, text, boolean),
  public.fb_save_day(date, text, jsonb, jsonb, text, text, boolean, integer),
  public.fb_return_day(uuid, text)
from public, anon, authenticated;
grant execute on function
  public.fb_my_company(), public.fb_is_office(),
  public.fb_create_company(text, text), public.fb_join_company(text, text),
  public.fb_rotate_code(), public.fb_set_member(uuid, text, boolean),
  public.fb_save_vehicle(uuid, text, text, boolean),
  public.fb_save_day(date, text, jsonb, jsonb, text, text, boolean, integer),
  public.fb_return_day(uuid, text)
to authenticated;
