-- Run once after setup.sql, as the database owner. Existing profiles stay active.
begin;
alter table public.teachers
  add column if not exists access_status text not null default 'active'
    check (access_status in ('pending','active','locked')),
  add column if not exists is_admin boolean not null default false;
alter table public.teachers alter column access_status set default 'pending';

revoke insert, update, delete, truncate on public.teachers from public, anon, authenticated;
grant insert (id,email,name), update (name,avatar_url) on public.teachers to authenticated;
drop policy if exists profile_edit on public.teachers;
create policy profile_edit on public.teachers for update to authenticated
  using (id=auth.uid() and access_status='active') with check (id=auth.uid());

create or replace function public.daquiz_active() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.teachers where id=auth.uid() and access_status='active')
$$;
revoke all on function public.daquiz_active() from public, anon;
grant execute on function public.daquiz_active() to authenticated;

do $$
declare item text;
begin
  foreach item in array array['classes','students','questions','tests','test_assignments','submissions'] loop
    execute format('drop policy if exists active_teacher on public.%I',item);
    execute format('create policy active_teacher on public.%I as restrictive for all to authenticated
      using ((select public.daquiz_active())) with check ((select public.daquiz_active()))',item);
  end loop;
end $$;
drop policy if exists active_teacher_upload on storage.objects;
create policy active_teacher_upload on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'question-images' or (select public.daquiz_active()));

create or replace function public.daquiz_accounts()
returns table (id uuid, name text, email text, access_status text, is_admin boolean)
language plpgsql security definer set search_path = '' as $$
begin
  if not exists(select 1 from public.teachers t where t.id=auth.uid() and t.is_admin and t.access_status='active')
    then raise exception 'Admin required' using errcode='42501'; end if;
  return query select t.id,t.name,u.email::text,t.access_status,t.is_admin
    from public.teachers t join auth.users u on u.id=t.id
    order by (t.access_status='pending') desc,t.created_at desc;
end $$;

create or replace function public.daquiz_set_access(target uuid, expected text, next_status text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not exists(select 1 from public.teachers where id=auth.uid() and is_admin and access_status='active')
    then raise exception 'Admin required' using errcode='42501'; end if;
  update public.teachers set access_status=next_status
    where id=target and not is_admin and id<>auth.uid() and access_status=expected
      and next_status in ('active','locked') and next_status<>expected;
  if not found then raise exception 'Account unavailable or status changed'; end if;
end $$;
revoke all on function public.daquiz_accounts(), public.daquiz_set_access(uuid,text,text) from public, anon;
grant execute on function public.daquiz_accounts(), public.daquiz_set_access(uuid,text,text) to authenticated;
commit;

-- Sau khi kiểm tra UID của chính bạn trong Supabase Authentication > Users,
-- chạy riêng câu dưới, thay YOUR_UID bằng UUID đã xác minh.
-- update public.teachers set is_admin=true, access_status='active' where id='YOUR_UID' returning id,name;
