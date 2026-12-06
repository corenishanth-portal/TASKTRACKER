-- Remove legacy nishanthv041@gmail.com row if present and ensure only corenishanth@gmail.com is superadmin
delete from public."user"
where lower(email) = 'nishanthv041@gmail.com';

update public."user"
set role = 'admin',
    updated_at = now()
where role = 'superadmin'
  and lower(email) <> 'corenishanth@gmail.com';

insert into public."user" (uid, org_id, name, email, phone, role, staff_status, avatar_url)
values (
  'admin_1',
  'default_org',
  'Nishanth V',
  'corenishanth@gmail.com',
  '+91 98400 11001',
  'superadmin',
  'active',
  ''
)
on conflict (email) do update
  set role = 'superadmin',
      updated_at = now();
