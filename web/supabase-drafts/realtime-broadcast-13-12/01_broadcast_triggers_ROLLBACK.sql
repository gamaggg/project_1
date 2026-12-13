-- Откат: триггеры рассылки, функции и правило доступа к закрытым темам. Приложение после отката обновляется только
-- по своим действиям и при возврате в приложение (подписка по рассылке перестанет получать сообщения), поэтому вместе
-- с откатом вернуть и прежний web/lib/supabase/queries/realtime.ts, comments.ts, clans.ts.
do $mig$
declare t text; ev text;
begin
  foreach t in array array['territories', 'catches', 'notifications', 'catch_comments', 'clan_messages'] loop
    foreach ev in array array['insert', 'update', 'delete'] loop
      execute format('drop trigger if exists %I on public.%I', 'rt_' || ev, t);
    end loop;
  end loop;
end
$mig$;
drop function if exists public._rt_territories_changed();
drop function if exists public._rt_catches_changed();
drop function if exists public._rt_notifications_changed();
drop function if exists public._rt_comments_changed();
drop function if exists public._rt_clan_messages_changed();
drop function if exists public._rt_send_sectors(text[], text);
drop policy if exists range_private_topics on realtime.messages;
