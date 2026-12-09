-- Откат hq-sector-stays-09-12: прежнее поведение (сектор штаба уходит вместе с игроком).
drop trigger if exists clan_members_left_xhq on public.clan_members;
drop function if exists public._clan_member_left_hq();
