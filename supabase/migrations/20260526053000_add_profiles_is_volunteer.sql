alter table public.profiles
  add column if not exists is_volunteer boolean not null default false;

create or replace function public.prevent_profile_admin_flag_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if (
    new.is_admin is distinct from old.is_admin
    or new.is_volunteer is distinct from old.is_volunteer
  ) and not public.is_admin(auth.uid()) then
    raise exception 'Only admins can change admin-managed profile access';
  end if;
  return new;
end;
$$;

drop policy if exists "profiles admin update" on public.profiles;
create policy "profiles admin update"
on public.profiles for update
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));
