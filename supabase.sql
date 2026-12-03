-- Run in Supabase: SQL Editor > New query > paste > Run. Safe to run again (also upgrades the earlier version).
create extension if not exists pgcrypto with schema extensions;

create table if not exists master_items (code text primary key, division text, name text, mrp numeric, pos integer);
create table if not exists stock (code text primary key, division text, name text, mrp numeric, cases numeric not null);
create table if not exists meta (key text primary key, value jsonb not null);
-- Last MRP seen for every basepack in a daily file. Kept even when the item later has zero stock.
create table if not exists item_mrp (code text primary key, mrp numeric not null);
create table if not exists app_auth (who text primary key check (who in ('admin', 'mis')), hash text not null);
create table if not exists login_attempts (id bigserial primary key, who text not null, tried_at timestamptz not null default now());

alter table master_items enable row level security;
alter table stock enable row level security;
alter table meta enable row level security;
alter table item_mrp enable row level security;
alter table app_auth enable row level security;
alter table login_attempts enable row level security;

-- Everyone (salespeople) can read the stock tables. The two password tables have no policy: nobody can read them.
drop policy if exists "anyone can read" on master_items;
drop policy if exists "anyone can read" on stock;
drop policy if exists "anyone can read" on meta;
drop policy if exists "anyone can read" on item_mrp;
create policy "anyone can read" on master_items for select to anon, authenticated using (true);
create policy "anyone can read" on stock for select to anon, authenticated using (true);
create policy "anyone can read" on meta for select to anon, authenticated using (true);
create policy "anyone can read" on item_mrp for select to anon, authenticated using (true);

-- Remove the functions from the earlier email-login version, if they exist.
drop function if exists replace_master(jsonb, jsonb);
drop function if exists replace_stock(jsonb, jsonb);

-- Checks a password against the allowed roles. Returns null if correct, otherwise a message.
-- After 10 wrong attempts in 15 minutes it refuses further tries for a while.
create or replace function _verify(roles text[], pw text) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare bucket text := roles[1];
begin
  if (select count(*) from login_attempts where who = bucket and tried_at > now() - interval '15 minutes') >= 10 then
    return 'Too many wrong attempts. Try again in 15 minutes.';
  end if;
  if exists (select 1 from app_auth where who = any(roles) and hash = crypt(coalesce(pw, ''), hash)) then
    delete from login_attempts where who = bucket;
    return null;
  end if;
  delete from login_attempts where tried_at < now() - interval '1 day';
  insert into login_attempts (who) values (bucket);
  perform pg_sleep(1);
  return 'Wrong password.';
end $$;

create or replace function check_password(who text, pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare e text;
begin
  if who not in ('admin', 'mis') then return jsonb_build_object('ok', false, 'error', 'Unknown page.'); end if;
  e := _verify(array[who], pw);
  if e is not null then return jsonb_build_object('ok', false, 'error', e); end if;
  return jsonb_build_object('ok', true);
end $$;

-- Daily stock file: the MIS or the admin password works.
create or replace function replace_stock(pw text, items jsonb, info jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare e text;
begin
  e := _verify(array['mis', 'admin'], pw);
  if e is not null then return jsonb_build_object('ok', false, 'error', e); end if;
  delete from stock where true;
  insert into stock (code, division, name, mrp, cases)
    select x->>'code', x->>'division', x->>'name', nullif(x->>'mrp', '')::numeric, (x->>'cases')::numeric
    from jsonb_array_elements(items) x;
  insert into item_mrp (code, mrp)
    select x->>'code', (x->>'mrp')::numeric from jsonb_array_elements(items) x
    where nullif(x->>'mrp', '') is not null
  on conflict (code) do update set mrp = excluded.mrp;
  insert into meta (key, value) values ('stock', info) on conflict (key) do update set value = excluded.value;
  return jsonb_build_object('ok', true, 'count', jsonb_array_length(items));
end $$;

-- Master file: admin password only.
create or replace function replace_master(pw text, items jsonb, info jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare e text;
begin
  e := _verify(array['admin'], pw);
  if e is not null then return jsonb_build_object('ok', false, 'error', e); end if;
  delete from master_items where true;
  insert into master_items (code, division, name, mrp, pos)
    select x->>'code', x->>'division', x->>'name', nullif(x->>'mrp', '')::numeric, ord
    from jsonb_array_elements(items) with ordinality as t(x, ord);
  insert into meta (key, value) values ('master', info) on conflict (key) do update set value = excluded.value;
  return jsonb_build_object('ok', true, 'count', jsonb_array_length(items));
end $$;

-- Change the admin or MIS password: admin password only.
create or replace function change_password(admin_pw text, who text, new_pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare e text;
begin
  e := _verify(array['admin'], admin_pw);
  if e is not null then return jsonb_build_object('ok', false, 'error', e); end if;
  if who not in ('admin', 'mis') then return jsonb_build_object('ok', false, 'error', 'Unknown password.'); end if;
  if length(coalesce(new_pw, '')) < 8 then return jsonb_build_object('ok', false, 'error', 'Use at least 8 characters.'); end if;
  update app_auth set hash = crypt(new_pw, gen_salt('bf')) where app_auth.who = change_password.who;
  return jsonb_build_object('ok', true);
end $$;

-- First-time passwords. Only works while no password exists, and only from the SQL Editor.
create or replace function set_initial_passwords(admin_pw text, mis_pw text) returns text
language plpgsql security definer set search_path = public, extensions as $$
begin
  if exists (select 1 from app_auth) then raise exception 'Passwords are already set. Change them from the Admin page.'; end if;
  if length(coalesce(admin_pw, '')) < 8 or length(coalesce(mis_pw, '')) < 8 then raise exception 'Use at least 8 characters.'; end if;
  insert into app_auth (who, hash) values ('admin', crypt(admin_pw, gen_salt('bf'))), ('mis', crypt(mis_pw, gen_salt('bf')));
  return 'Passwords set.';
end $$;

revoke all on function _verify(text[], text) from public, anon, authenticated;
revoke all on function set_initial_passwords(text, text) from public, anon, authenticated;
revoke all on function check_password(text, text) from public, anon, authenticated;
revoke all on function replace_stock(text, jsonb, jsonb) from public, anon, authenticated;
revoke all on function replace_master(text, jsonb, jsonb) from public, anon, authenticated;
revoke all on function change_password(text, text, text) from public, anon, authenticated;
grant execute on function check_password(text, text) to anon, authenticated;
grant execute on function replace_stock(text, jsonb, jsonb) to anon, authenticated;
grant execute on function replace_master(text, jsonb, jsonb) to anon, authenticated;
grant execute on function change_password(text, text, text) to anon, authenticated;
