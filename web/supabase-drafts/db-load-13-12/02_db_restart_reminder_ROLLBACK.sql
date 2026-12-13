-- Rollback of 02_db_restart_reminder.sql.
select cron.unschedule('db-restart-reminder');
drop function if exists public._db_restart_reminder();
