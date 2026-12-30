-- Storefront advertisements and authenticated customer feedback.
create table public.storefront_advertisements (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 100),
  description text not null default '' check (char_length(description) <= 300),
  image_url text check (image_url is null or (char_length(image_url) <= 2000 and image_url ~* '^https://[^[:space:]]+$')),
  target_path text not null check (char_length(target_path) <= 500 and target_path ~ '^(product|search|business-buying)\.html(\?[^#[:space:]]*)?$'),
  is_active boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  check (starts_at is null or ends_at is null or ends_at > starts_at)
);
create table public.storefront_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  message text not null default '' check (char_length(message) <= 1500),
  status text not null default 'new' check (status in ('new','reviewed')),
  created_at timestamptz not null default now()
);
create unique index storefront_feedback_user_day on public.storefront_feedback(user_id, ((created_at at time zone 'UTC')::date));
create index storefront_feedback_created on public.storefront_feedback(created_at desc);
create index storefront_ads_created on public.storefront_advertisements(created_at desc);
alter table public.storefront_advertisements enable row level security;
alter table public.storefront_feedback enable row level security;
revoke all on public.storefront_advertisements, public.storefront_feedback from anon, authenticated;
grant select on public.storefront_advertisements to anon, authenticated;
grant insert, update, delete on public.storefront_advertisements to authenticated;
grant insert (rating, message) on public.storefront_feedback to authenticated;
grant select on public.storefront_feedback to authenticated;
grant update (status) on public.storefront_feedback to authenticated;
create policy storefront_ads_public_read on public.storefront_advertisements for select to anon, authenticated
  using (is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()));
create policy storefront_ads_admin on public.storefront_advertisements for all to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin is true))
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin is true));
create policy storefront_feedback_insert on public.storefront_feedback for insert to authenticated
  with check (user_id = (select auth.uid()) and coalesce((select auth.jwt())->>'is_anonymous','false') <> 'true');
create policy storefront_feedback_admin_read on public.storefront_feedback for select to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin is true));
create policy storefront_feedback_admin_update on public.storefront_feedback for update to authenticated
  using (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin is true))
  with check (exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.is_admin is true));
