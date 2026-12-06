-- Supabase RLS & Schema Verification Tests (pgTAP compatible)
-- Run via: supabase test db

begin;
select plan(12);

-- 1. Verify all core tables exist
select has_table('public', 'organizations', 'organizations table exists');
select has_table('public', 'profiles', 'profiles table exists');
select has_table('public', 'works', 'works table exists');
select has_table('public', 'work_messages', 'work_messages table exists');
select has_table('public', 'notifications', 'notifications table exists');
select has_table('public', 'activities', 'activities table exists');

-- 2. Verify org_id isolation columns exist
select has_column('public', 'profiles', 'org_id', 'profiles has org_id');
select has_column('public', 'works', 'org_id', 'works has org_id');
select has_column('public', 'work_messages', 'org_id', 'work_messages has org_id');
select has_column('public', 'notifications', 'org_id', 'notifications has org_id');
select has_column('public', 'activities', 'org_id', 'activities has org_id');

-- 3. Verify RLS is enabled on all 6 tables
select is(
  (
    select count(*)::int
    from pg_class c
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relname in ('organizations', 'profiles', 'works', 'work_messages', 'notifications', 'activities')
      and c.relrowsecurity = true
  ),
  6,
  'RLS is enabled on all 6 TaskTrack tables'
);

select * from finish();
rollback;
