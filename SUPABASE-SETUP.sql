-- Chạy phần này trong Supabase SQL Editor sau khi đã chạy SQL tạo bảng trước đó.
-- Cho phép người dùng đã đăng nhập chỉ đọc bản ghi admin của chính họ để trang quản trị xác minh quyền.
grant select on public.admin_users to authenticated;
drop policy if exists "Admins can read own admin record" on public.admin_users;
create policy "Admins can read own admin record"
on public.admin_users for select
to authenticated
using (user_id = (select auth.uid()));
