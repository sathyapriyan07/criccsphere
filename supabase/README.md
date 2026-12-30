# Supabase setup

The initial schema is in `migrations/202612300001_initial_cricket_schema.sql`. It creates an empty database foundation; it does not seed or invent cricket records.

## Apply the migration

Link the Supabase CLI to the intended project, then apply migrations:

```sh
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

The migration creates tables with UUID internal keys, provider-scoped external IDs, uniqueness constraints, lookup indexes, and row-level security. Public reads require records to be marked published. Writes and operational tables are restricted to an authenticated admin/operator or the server-side service role.

## Configure server secrets

Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in the backend deployment environment. The service-role key must only be available to server code. Do not add it to a `VITE_*` variable or commit it.

Create the first administrator through Supabase Auth, then insert that account's UUID into `public.admin_users` from the Supabase SQL editor or another trusted administrative session:

```sql
insert into public.admin_users (user_id, role)
values ('AUTH_USER_UUID', 'admin')
on conflict (user_id) do update set role = excluded.role;
```

The service-role credential is not needed in the browser to perform this bootstrap.

## Current boundary

This migration is the schema foundation only. It has not been applied to a Supabase project because this workspace has no project URL or credentials configured. Import processing, database repositories, admin screens, and synchronization workers are subsequent implementation phases.
