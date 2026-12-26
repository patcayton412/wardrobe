-- Wardrobe database. Paste this whole file into Supabase > SQL Editor and press Run, once.
-- Every table is private: a signed-in person can only reach rows that carry their own user id.

-- Accounts are created by the app after it checks the invite code. It marks them as members.
-- An account made any other way is not a member and can reach nothing.
create function public.is_member() returns boolean
language sql stable set search_path = ''
as $$ select coalesce((auth.jwt() -> 'app_metadata' ->> 'member')::boolean, false) $$;

create table public.items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 80),
  category text not null check (category in
    ('top', 'bottom', 'dress', 'outerwear', 'shoes', 'bag', 'accessory')),
  original_path text not null,
  display_path text not null,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  check (starts_with(original_path, user_id::text || '/' || id::text || '/')),
  check (starts_with(display_path, user_id::text || '/' || id::text || '/'))
);
create index on public.items (user_id, created_at desc);

create table public.wardrobes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  kind text not null check (kind in ('feeling', 'season', 'other')),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create index on public.wardrobes (user_id);

-- The two-column references below stop anyone linking to another person's rows.
create table public.wardrobe_items (
  wardrobe_id uuid not null,
  item_id uuid not null,
  user_id uuid not null default auth.uid(),
  primary key (wardrobe_id, item_id),
  foreign key (wardrobe_id, user_id) references public.wardrobes (id, user_id) on delete cascade,
  foreign key (item_id, user_id) references public.items (id, user_id) on delete cascade
);
create index on public.wardrobe_items (item_id);

create table public.outfits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  wardrobe_id uuid,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (wardrobe_id, user_id) references public.wardrobes (id, user_id)
    on delete set null (wardrobe_id)
);
create index on public.outfits (user_id);

create table public.outfit_items (
  outfit_id uuid not null,
  item_id uuid not null,
  user_id uuid not null default auth.uid(),
  position int not null,
  primary key (outfit_id, item_id),
  foreign key (outfit_id, user_id) references public.outfits (id, user_id) on delete cascade,
  foreign key (item_id, user_id) references public.items (id, user_id) on delete cascade
);
create index on public.outfit_items (item_id);

-- One row per flat picture requested. It is both the version history and the spending count,
-- so people can read their rows but only the server can write them.
create table public.photo_edits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  item_id uuid references public.items (id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'done', 'failed')),
  path text,
  created_at timestamptz not null default now()
);
create index on public.photo_edits (created_at);
create index on public.photo_edits (item_id);

alter table public.items enable row level security;
alter table public.wardrobes enable row level security;
alter table public.wardrobe_items enable row level security;
alter table public.outfits enable row level security;
alter table public.outfit_items enable row level security;
alter table public.photo_edits enable row level security;

create policy "own items" on public.items for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_member()))
  with check (user_id = (select auth.uid()) and (select public.is_member()));
create policy "own wardrobes" on public.wardrobes for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_member()))
  with check (user_id = (select auth.uid()) and (select public.is_member()));
create policy "own wardrobe items" on public.wardrobe_items for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_member()))
  with check (user_id = (select auth.uid()) and (select public.is_member()));
create policy "own outfits" on public.outfits for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_member()))
  with check (user_id = (select auth.uid()) and (select public.is_member()));
create policy "own outfit items" on public.outfit_items for all to authenticated
  using (user_id = (select auth.uid()) and (select public.is_member()))
  with check (user_id = (select auth.uid()) and (select public.is_member()));
create policy "read own photo edits" on public.photo_edits for select to authenticated
  using (user_id = (select auth.uid()) and (select public.is_member()));

revoke all on public.items, public.wardrobes, public.wardrobe_items,
  public.outfits, public.outfit_items, public.photo_edits from anon, authenticated;
grant select, insert, update, delete on public.items, public.wardrobes,
  public.wardrobe_items, public.outfits, public.outfit_items to authenticated;
grant select on public.photo_edits to authenticated;
grant all on public.items, public.photo_edits to service_role;

-- Saves an outfit and its pieces together, so a dropped connection cannot leave half an outfit.
create function public.save_outfit(p_id uuid, p_name text, p_wardrobe_id uuid, p_item_ids uuid[])
returns uuid language plpgsql set search_path = ''
as $$
declare v_id uuid := p_id;
begin
  if v_id is null then
    insert into public.outfits (name, wardrobe_id) values (p_name, p_wardrobe_id) returning id into v_id;
  else
    update public.outfits set name = p_name, wardrobe_id = p_wardrobe_id where id = v_id;
    if not found then raise exception 'outfit not found'; end if;
    delete from public.outfit_items where outfit_id = v_id;
  end if;
  insert into public.outfit_items (outfit_id, item_id, position)
    select v_id, t.item_id, t.n from unnest(p_item_ids) with ordinality as t (item_id, n);
  return v_id;
end $$;
revoke execute on function public.save_outfit from public, anon;
grant execute on function public.save_outfit to authenticated;

-- Reserves one flat picture if the monthly limits allow it. Returns null when a limit is reached.
-- The lock makes simultaneous requests count one after another, so the limit cannot be overrun.
create function public.claim_photo_edit(p_user uuid, p_item uuid, p_per_person int, p_total int)
returns uuid language plpgsql set search_path = ''
as $$
declare v_id uuid; v_mine int; v_all int;
begin
  perform pg_advisory_xact_lock(727401);
  select count(*) filter (where user_id = p_user), count(*) into v_mine, v_all
    from public.photo_edits
    where status <> 'failed' and created_at >= date_trunc('month', now());
  if v_mine >= p_per_person or v_all >= p_total then return null; end if;
  insert into public.photo_edits (user_id, item_id) values (p_user, p_item) returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.claim_photo_edit from public, anon, authenticated;
grant execute on function public.claim_photo_edit to service_role;

-- Private photo storage. Files live at <user id>/<item id>/<file>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('clothes', 'clothes', false, 5242880, array['image/jpeg', 'image/webp']);

create policy "read own photos" on storage.objects for select to authenticated
  using (bucket_id = 'clothes' and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_member()));
create policy "add own photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'clothes' and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_member()));
create policy "delete own photos" on storage.objects for delete to authenticated
  using (bucket_id = 'clothes' and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select public.is_member()));
