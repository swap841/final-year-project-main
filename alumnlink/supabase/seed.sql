/**
 * FILE: supabase/seed.sql
 * PURPOSE: OPTIONAL dev seed — one university, two colleges, departments, platform gateway rows. No users (they come from Google login).
 * TYPE: migration
 * CALLED BY: owner, manually in SQL editor (dev only)
 * CALLS: public.institutions, public.departments, public.payment_gateways
 * EXPORTS: none
 * CONTROL FLOW: run once after 001–005
 * SIZE: small
 */
with u as (
  insert into public.institutions (name, type, city, state) values ('Demo Technological University', 'UNIVERSITY', 'Pune', 'Maharashtra') returning id
), c as (
  insert into public.institutions (name, type, parent_institution_id, city, state)
  select x.name, 'COLLEGE', u.id, x.city, 'Maharashtra' from u,
    (values ('Demo College of Engineering', 'Pune'), ('Demo Institute of Management', 'Nashik')) as x(name, city)
  returning id
)
insert into public.departments (college_id, name)
select c.id, d.name from c, (values ('Computer Engineering'), ('Mechanical Engineering'), ('MBA')) as d(name);

insert into public.payment_gateways (college_id, provider, is_enabled, display_name)
values (null, 'RAZORPAY', true, 'UPI / Cards / Netbanking (Razorpay)')
on conflict do nothing;
