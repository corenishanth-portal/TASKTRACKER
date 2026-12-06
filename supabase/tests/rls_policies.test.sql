-- Supabase RLS & Schema Verification Tests (pgTAP compatible)
-- Run via: supabase test db

begin;
select plan(6);

-- 1. Verify all core tables exist
select has_table('public', 'profiles', 'profiles table exists');
select has_table('public', 'works', 'works table exists');
select has_table('public', 'work_messages', 'work_messages table exists');
select has_table('public', 'notifications', 'notifications table exists');
select has_table('public', 'activities', 'activities table exists');

-- 2. Verify RLS is enabled on all core tables
select is(
  (
    select count(*)::int
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname in ('profiles', 'works', 'work_messages', 'notifications', 'activities')
      and c.relrowsecurity = true
  ),
  5,
  'RLS is enabled on all 5 TaskTrack tables'
);

select * from finish();
rollback;
