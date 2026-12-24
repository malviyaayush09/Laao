-- A quick-reply message ("Bought it!") has no free-text body: allow it.
alter table public.messages drop constraint if exists messages_check;
alter table public.messages add constraint messages_has_content
  check (body is not null or image_path is not null or quick_reply_key is not null);
