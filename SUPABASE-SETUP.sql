-- MÊ TRUYỆN: thiết lập Supabase cho website truyện tranh BL.
-- Chạy toàn bộ file này trong Supabase > SQL Editor > New query > Run.
-- Không xóa bảng hiện có; CREATE TABLE IF NOT EXISTS giữ nguyên dữ liệu.

create table if not exists public.stories (
  id text primary key,
  title text not null,
  author text not null default '',
  genres text[] not null default '{}',
  status text not null default 'Đang cập nhật',
  cover_image text not null default '',
  description text not null default '',
  chapters jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.stories enable row level security;
alter table public.admin_users enable row level security;

grant select on public.stories to anon, authenticated;
grant insert, update, delete on public.stories to authenticated;
grant select on public.admin_users to authenticated;

-- Nội dung truyện có thể đọc công khai trên website.
drop policy if exists "Anyone can read stories" on public.stories;
create policy "Anyone can read stories"
on public.stories for select
to anon, authenticated
using (true);

-- Chỉ tài khoản đã được thêm vào admin_users mới được quản lý truyện.
drop policy if exists "Admins can insert stories" on public.stories;
create policy "Admins can insert stories"
on public.stories for insert
to authenticated
with check (exists (
  select 1 from public.admin_users
  where admin_users.user_id = (select auth.uid())
));

drop policy if exists "Admins can update stories" on public.stories;
create policy "Admins can update stories"
on public.stories for update
to authenticated
using (exists (
  select 1 from public.admin_users
  where admin_users.user_id = (select auth.uid())
))
with check (exists (
  select 1 from public.admin_users
  where admin_users.user_id = (select auth.uid())
));

drop policy if exists "Admins can delete stories" on public.stories;
create policy "Admins can delete stories"
on public.stories for delete
to authenticated
using (exists (
  select 1 from public.admin_users
  where admin_users.user_id = (select auth.uid())
));

-- Người dùng chỉ được đọc bản ghi quyền quản trị của chính mình.
drop policy if exists "Admins can read own admin record" on public.admin_users;
create policy "Admins can read own admin record"
on public.admin_users for select
to authenticated
using (user_id = (select auth.uid()));
