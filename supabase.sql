-- Run this once in Supabase: SQL Editor > New query > paste > Run.
create table master_items (code text primary key, division text, name text, mrp numeric, pos integer);
create table stock (code text primary key, division text, name text, mrp numeric, cases numeric not null);
create table meta (key text primary key, value jsonb not null);

alter table master_items enable row level security;
alter table stock enable row level security;
alter table meta enable row level security;
-- Everyone (salespeople) can read. Nobody can write directly; only the two functions below can.
create policy "anyone can read" on master_items for select to anon, authenticated using (true);
create policy "anyone can read" on stock for select to anon, authenticated using (true);
create policy "anyone can read" on meta for select to anon, authenticated using (true);

create function replace_master(items jsonb, info jsonb) returns integer
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  delete from master_items where true;
  insert into master_items (code, division, name, mrp, pos)
    select x->>'code', x->>'division', x->>'name', nullif(x->>'mrp', '')::numeric, ord
    from jsonb_array_elements(items) with ordinality as t(x, ord);
  insert into meta (key, value) values ('master', info)
    on conflict (key) do update set value = excluded.value;
  return jsonb_array_length(items);
end $$;

create function replace_stock(items jsonb, info jsonb) returns integer
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  delete from stock where true;
  insert into stock (code, division, name, mrp, cases)
    select x->>'code', x->>'division', x->>'name', nullif(x->>'mrp', '')::numeric, (x->>'cases')::numeric
    from jsonb_array_elements(items) x;
  insert into meta (key, value) values ('stock', info)
    on conflict (key) do update set value = excluded.value;
  return jsonb_array_length(items);
end $$;

revoke all on function replace_master(jsonb, jsonb) from public, anon;
revoke all on function replace_stock(jsonb, jsonb) from public, anon;
grant execute on function replace_master(jsonb, jsonb) to authenticated;
grant execute on function replace_stock(jsonb, jsonb) to authenticated;
