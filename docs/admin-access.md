# Administration access

This deployment keeps one PostgreSQL database and one set of environment variables. A later hospitality client gets its own copy of the application, its own database, and its own brand profile. Nothing in this foundation calls a hosted authentication service.

The public menu, homepage, and catalog files are unchanged. There is no admin screen, no staff screen, no public registration route, and no account in the database.

## Local PostgreSQL

This workstation has PostgreSQL 17.11 installed as the Windows service `postgresql-x64-17`. It listens on localhost port 5432. The local database is `csikisor`, and the application connects as `csikisor_app`, which is not a superuser. Connection settings are in the gitignored `.env.local`. The cluster administrator password is in the gitignored `.env.postgres-admin`, which Next.js and Prisma do not load. Docker is not installed. Do not point `DATABASE_URL` at a shared or hosted database for this project.

After PostgreSQL is available:

1. Create an empty database, for example `csikisor`, and a user that can create objects in it.
2. Copy `.env.example` to `.env.local`. `.env.local` is gitignored.
3. Set `DATABASE_URL` to `postgresql://USER:PASSWORD@127.0.0.1:5432/csikisor` using that local user. Do not commit the password.
4. Set `AUTH_SECRET` to a random value of at least 32 characters. A password manager or `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` is enough. Do not commit it.
5. Run `npx prisma migrate deploy`.
6. Run `npm run db:generate` if `src/database/generated` is missing.

`prisma migrate dev` and `prisma migrate reset` are not part of the setup. The checked-in migration only creates tables, constraints, roles, and permissions. It does not delete existing data and it does not insert users.

## What the migration creates

- `Venue` isolates every membership, invitation, and audit event by `venueId`.
- `User` stores a normalized email and an optional Argon2id password hash. `platformRoleKey` is either empty or `SUPER_ADMIN`.
- `Role`, `Permission`, and `RolePermission` hold the three roles and their baseline grants.
- `Membership` binds a user to one venue as `VENUE_ADMIN` or `STAFF`. A staff row cannot have `canManageStaff`.
- `StaffTableAssignment` stores assigned table labels. The table count stays configurable.
- `Invitation` stores only the SHA-256 hash of a single-use token. A super-administrator invitation has no venue. A venue invitation requires one.
- `Session` stores only the SHA-256 hash of the cookie token and an expiry.
- `AuditLog` records the actor, venue, action, and sanitized metadata.

Database checks reject a staff member with staff-management rights, an administrator role stored as a venue membership, a super-administrator invitation tied to a venue, an uppercase email, and an invitation that is both accepted and revoked.

## Roles

| Role | Scope | What the server allows |
| --- | --- | --- |
| `SUPER_ADMIN` | Platform | Products, prices, promotions, events, content, media, translations, staff, administrator invitations, and role grants for every venue. Granting or revoking `SUPER_ADMIN` is included. |
| `VENUE_ADMIN` | One venue | Products, prices, promotions, events, content, media, and translations for that venue. Staff invitations and staff management require `canManageStaff` on that membership. This role cannot grant or revoke an administrator. |
| `STAFF` | One venue | The staff interface, assigned tables, waiter-call reads, acknowledgement, and that person's notification preferences. No admin permission is granted, even if a caller marks `canManageStaff`. |

Venue checks always require an explicit `venueId`. A membership for venue A does not authorize venue B. A super administrator still has to name the venue when changing venue data, so the audit record has somewhere to point.

Every future server action and route handler must call `assertAuthorized` from `src/services/auth/protected.ts` after loading the principal with `principalFromSession`. The principal comes from the hashed session row and membership rows. Request fields and client-side role checks are not authorization.

## Invitations and passwords

Passwords are hashed with `@node-rs/argon2` using Argon2id. The hash is the only password value that would be stored. Invitation and session tokens are 32 random bytes. The database receives `SHA-256(AUTH_SECRET || token)`. The raw token is returned once to the future email sender and is removed from audit metadata.

There is no self-registration. `planInvitation` refuses a missing actor, a venue administrator inviting another administrator, and a staff member inviting anyone. Only a super administrator can invite another super administrator or a venue administrator. A venue administrator with `canManageStaff` can invite staff for their own venue. Invitation lifetime is seven days. Session lifetime is twelve hours. The session cookie is `HttpOnly`, `SameSite=Lax`, and `Secure` in production.

No message is sent yet. Wiring an email provider is a later task, and it must use the raw token only at send time.

## Account provisioning

No account is created by this task. The first super administrator cannot be invited, because an invitation requires an existing sender. After the migration has been applied, a later provisioning step should prompt for an email and password, hash the password in memory, and insert one `User` row with `platformRoleKey = 'SUPER_ADMIN'`. That step is intentionally not included here. Do not put the password, the hash, or `AUTH_SECRET` in the repository.

Further administrators and staff members are created only by accepting an invitation created by someone `canGrantRole` allows. Customers do not get accounts.

## Moving a client

A client move is a PostgreSQL dump plus the media directory and a new environment file. The same migration directory applies to an empty database on another server. Brand identity stays in `src/configuration/brand.ts`. Secrets stay in the server environment. Docker is not installed here, so this task does not add a container recipe.
