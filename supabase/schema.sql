-- さくらいさんぽ（仮）第1段階のデータ定義と権限
-- Supabase の SQL Editor に全体を貼り付けて実行する（何度実行してもよい）

-- 管理者の一覧。ここで active = true の人だけが情報を変更できる。
-- 追加と停止は SQL Editor で行う（docs/setup.md）。アプリからは読み書きできない。
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

-- 有効な管理者で、認証アプリの確認まで終えているか
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.jwt()) ->> 'aal' = 'aal2', false)
     and exists (select 1 from public.admins where user_id = (select auth.uid()) and active);
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

create table if not exists public.shops (
  id bigint generated always as identity primary key,
  name text not null check (length(btrim(name)) between 1 and 100),
  category text not null check (category in ('飲食店', '美容・理容', '買い物', '公共施設', 'その他')),
  area text not null check (area in ('桜井北', '桜井西', '桜井東', '桜井南', '山間部')),
  hours text not null check (length(btrim(hours)) between 1 and 100),
  holiday text not null check (length(btrim(holiday)) between 1 and 100),
  address text not null check (length(btrim(address)) between 1 and 200),
  phone text not null check (length(btrim(phone)) between 1 and 50),
  service text not null check (length(btrim(service)) between 1 and 500),
  photos text[] not null default '{}' check (cardinality(photos) <= 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 更新日は入力させず、保存のたびに記録する。登録日は変えない
create or replace function public.stamp_shop()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    new.created_at := old.created_at;
  else
    new.created_at := now();
  end if;
  return new;
end;
$$;
drop trigger if exists stamp_shop on public.shops;
create trigger stamp_shop before insert or update on public.shops
  for each row execute function public.stamp_shop();

create table if not exists public.news (
  id bigint generated always as identity primary key,
  title text not null check (length(btrim(title)) between 1 and 100),
  body text not null check (length(btrim(body)) between 1 and 1000),
  ended boolean not null default false,
  created_at timestamptz not null default now()
);

-- 掲載期間（日本時間の日付）。空欄は「すぐに掲載」「終了しない」
alter table public.news add column if not exists start_on date;
alter table public.news add column if not exists end_on date;
alter table public.news drop constraint if exists news_period;
alter table public.news add constraint news_period check (end_on > start_on);

-- 閲覧は誰でも（掲載開始日の前のお知らせは管理者だけ）、追加・修正・削除は管理者だけ
alter table public.shops enable row level security;
alter table public.news enable row level security;
revoke all on public.shops, public.news from anon, authenticated;
grant select on public.shops, public.news to anon, authenticated;
grant insert, update, delete on public.shops, public.news to authenticated;

drop policy if exists "read shops" on public.shops;
create policy "read shops" on public.shops for select to anon, authenticated using (true);
drop policy if exists "admin insert shops" on public.shops;
create policy "admin insert shops" on public.shops for insert to authenticated with check ((select public.is_admin()));
drop policy if exists "admin update shops" on public.shops;
create policy "admin update shops" on public.shops for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "admin delete shops" on public.shops;
create policy "admin delete shops" on public.shops for delete to authenticated using ((select public.is_admin()));

drop policy if exists "read news" on public.news;
create policy "read news" on public.news for select to anon, authenticated
  using (start_on is null or start_on <= (now() at time zone 'Asia/Tokyo')::date);
drop policy if exists "admin read news" on public.news;
create policy "admin read news" on public.news for select to authenticated using ((select public.is_admin()));
drop policy if exists "admin insert news" on public.news;
create policy "admin insert news" on public.news for insert to authenticated with check ((select public.is_admin()));
drop policy if exists "admin update news" on public.news;
create policy "admin update news" on public.news for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists "admin delete news" on public.news;
create policy "admin delete news" on public.news for delete to authenticated using ((select public.is_admin()));

-- 写真の保存場所。表示は公開 URL、追加と削除は管理者だけ
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', true, 2097152, array['image/jpeg'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admin read photos" on storage.objects;
create policy "admin read photos" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and (select public.is_admin()));
drop policy if exists "admin insert photos" on storage.objects;
create policy "admin insert photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (select public.is_admin()));
drop policy if exists "admin delete photos" on storage.objects;
create policy "admin delete photos" on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and (select public.is_admin()));
