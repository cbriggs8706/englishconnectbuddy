create table if not exists public."user" (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  password_hash text,
  display_name text,
  created_at timestamptz not null default now()
);

create unique index if not exists user_email_unique_idx
on public."user" (lower(email));

insert into public."user" (id, email, password_hash, display_name)
select
  au.id,
  au.email,
  null,
  coalesce(p.display_name, au.raw_user_meta_data->>'display_name')
from auth.users au
left join public.profiles p on p.id = au.id
where au.email is not null
on conflict (id) do update
set
  email = excluded.email,
  display_name = coalesce(excluded.display_name, public."user".display_name);
