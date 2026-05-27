alter table public.profiles
  drop constraint if exists profiles_native_language_check;

alter table public.profiles
  add constraint profiles_native_language_check
  check (native_language in ('en', 'es', 'pt', 'sw', 'chk', 'zh'));

alter table public.phrases
  add column if not exists swa text not null default '';

alter table public.phrases
  add column if not exists chk text not null default '';

alter table public.phrases
  add column if not exists zhs text not null default '';
