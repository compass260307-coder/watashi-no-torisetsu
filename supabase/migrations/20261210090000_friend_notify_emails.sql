-- 友達の回答を知らせるメールアドレスと、その確認日時を保存する。
-- 購入の復元に使う users.email と分け、通知には確認済みの宛先だけを使う。
-- 確認リンクのトークンはハッシュだけを保存する。すべて service_role 専用。

begin;

create table public.friend_notify_emails (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  email text not null check (email = lower(btrim(email)) and char_length(email) between 1 and 254),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  verified_at timestamptz
);

create index friend_notify_emails_user_verified_idx
  on public.friend_notify_emails (user_id, verified_at desc);

alter table public.friend_notify_emails enable row level security;
revoke all on table public.friend_notify_emails from public, anon, authenticated;
grant select, insert, update, delete on table public.friend_notify_emails to service_role;

commit;
