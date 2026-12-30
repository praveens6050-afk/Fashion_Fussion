-- Product reviews require sign-in and approval before public display.
create table public.product_reviews (
  id uuid primary key default gen_random_uuid(),
  product_id bigint not null references public.products(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  review_text text not null check (char_length(btrim(review_text)) between 10 and 1500),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now(),
  unique (product_id,user_id)
);
create index product_reviews_user_idx on public.product_reviews(user_id);
create index product_reviews_public_idx on public.product_reviews(product_id,created_at desc) where status='approved';
create index product_reviews_moderation_idx on public.product_reviews(status,created_at desc);
alter table public.product_reviews enable row level security;
revoke all on public.product_reviews from anon,authenticated;
grant select (id,product_id,rating,review_text,status,created_at) on public.product_reviews to anon,authenticated;
grant insert (product_id,rating,review_text) on public.product_reviews to authenticated;
grant update (status) on public.product_reviews to authenticated;
create policy product_reviews_public_read on public.product_reviews for select to anon,authenticated
  using (status='approved' and exists(select 1 from public.products p where p.id=product_id and p.is_active));
create policy product_reviews_own_read on public.product_reviews for select to authenticated
  using (user_id=(select auth.uid()));
create policy product_reviews_admin_read on public.product_reviews for select to authenticated
  using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.is_admin is true));
create policy product_reviews_customer_insert on public.product_reviews for insert to authenticated
  with check (user_id=(select auth.uid()) and status='pending'
    and coalesce((select auth.jwt())->>'is_anonymous','false')<>'true'
    and exists(select 1 from public.products p where p.id=product_id and p.is_active));
create policy product_reviews_admin_moderate on public.product_reviews for update to authenticated
  using (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.is_admin is true))
  with check (exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.is_admin is true));
create view public.product_review_summary with (security_invoker=true) as
  select product_id,count(*)::integer as review_count,round(avg(rating),1) as average_rating
  from public.product_reviews where status='approved' group by product_id;
revoke all on public.product_review_summary from public,anon,authenticated;
grant select on public.product_review_summary to anon,authenticated;
