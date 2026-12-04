-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "AccessScope" AS ENUM ('PLATFORM', 'VENUE');

-- CreateTable
CREATE TABLE "Venue" (
    "id" TEXT NOT NULL,
    "slug" VARCHAR(80) NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Venue_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" VARCHAR(320) NOT NULL,
    "name" VARCHAR(120),
    "passwordHash" VARCHAR(512),
    "platformRoleKey" VARCHAR(32),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Role" (
    "key" VARCHAR(32) NOT NULL,
    "scope" "AccessScope" NOT NULL,
    "name" VARCHAR(80) NOT NULL,

    CONSTRAINT "Role_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "Permission" (
    "key" VARCHAR(64) NOT NULL,
    "description" VARCHAR(240) NOT NULL,

    CONSTRAINT "Permission_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "RolePermission" (
    "roleKey" VARCHAR(32) NOT NULL,
    "permissionKey" VARCHAR(64) NOT NULL,

    CONSTRAINT "RolePermission_pkey" PRIMARY KEY ("roleKey","permissionKey")
);

-- CreateTable
CREATE TABLE "Membership" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "roleKey" VARCHAR(32) NOT NULL,
    "canManageStaff" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Membership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffTableAssignment" (
    "id" TEXT NOT NULL,
    "membershipId" TEXT NOT NULL,
    "tableLabel" VARCHAR(40) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffTableAssignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invitation" (
    "id" TEXT NOT NULL,
    "email" VARCHAR(320) NOT NULL,
    "venueId" TEXT,
    "roleKey" VARCHAR(32) NOT NULL,
    "canManageStaff" BOOLEAN NOT NULL DEFAULT false,
    "tokenHash" CHAR(64) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "invitedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Invitation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" CHAR(64) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "venueId" TEXT,
    "action" VARCHAR(80) NOT NULL,
    "entityType" VARCHAR(80) NOT NULL,
    "entityId" VARCHAR(120),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Venue_slug_key" ON "Venue"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_platformRoleKey_idx" ON "User"("platformRoleKey");

-- CreateIndex
CREATE INDEX "Membership_venueId_roleKey_idx" ON "Membership"("venueId", "roleKey");

-- CreateIndex
CREATE UNIQUE INDEX "Membership_userId_venueId_key" ON "Membership"("userId", "venueId");

-- CreateIndex
CREATE UNIQUE INDEX "StaffTableAssignment_membershipId_tableLabel_key" ON "StaffTableAssignment"("membershipId", "tableLabel");

-- CreateIndex
CREATE UNIQUE INDEX "Invitation_tokenHash_key" ON "Invitation"("tokenHash");

-- CreateIndex
CREATE INDEX "Invitation_email_venueId_idx" ON "Invitation"("email", "venueId");

-- CreateIndex
CREATE INDEX "Invitation_venueId_idx" ON "Invitation"("venueId");

-- CreateIndex
CREATE INDEX "Invitation_invitedById_idx" ON "Invitation"("invitedById");

-- CreateIndex
CREATE UNIQUE INDEX "Session_tokenHash_key" ON "Session"("tokenHash");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE INDEX "AuditLog_venueId_createdAt_idx" ON "AuditLog"("venueId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_actorId_createdAt_idx" ON "AuditLog"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_action_idx" ON "AuditLog"("action");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_platformRoleKey_fkey" FOREIGN KEY ("platformRoleKey") REFERENCES "Role"("key") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_roleKey_fkey" FOREIGN KEY ("roleKey") REFERENCES "Role"("key") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_permissionKey_fkey" FOREIGN KEY ("permissionKey") REFERENCES "Permission"("key") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Membership" ADD CONSTRAINT "Membership_roleKey_fkey" FOREIGN KEY ("roleKey") REFERENCES "Role"("key") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffTableAssignment" ADD CONSTRAINT "StaffTableAssignment_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "Membership"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_roleKey_fkey" FOREIGN KEY ("roleKey") REFERENCES "Role"("key") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "Venue"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Role scope and membership rules that Prisma Migrate does not model.
ALTER TABLE "Role" ADD CONSTRAINT "Role_scope_check" CHECK (
    ("key" = 'SUPER_ADMIN' AND "scope" = 'PLATFORM')
    OR ("key" IN ('VENUE_ADMIN', 'STAFF') AND "scope" = 'VENUE')
);

ALTER TABLE "User" ADD CONSTRAINT "User_platform_role_check" CHECK (
    "platformRoleKey" IS NULL OR "platformRoleKey" = 'SUPER_ADMIN'
);

ALTER TABLE "User" ADD CONSTRAINT "User_email_check" CHECK (
    "email" = lower("email")
    AND "email" ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
);

ALTER TABLE "Membership" ADD CONSTRAINT "Membership_role_check" CHECK (
    "roleKey" IN ('VENUE_ADMIN', 'STAFF')
);

ALTER TABLE "Membership" ADD CONSTRAINT "Membership_staff_permission_check" CHECK (
    "roleKey" <> 'STAFF' OR "canManageStaff" = false
);

ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_role_scope_check" CHECK (
    ("roleKey" = 'SUPER_ADMIN' AND "venueId" IS NULL AND "canManageStaff" = false)
    OR ("roleKey" = 'VENUE_ADMIN' AND "venueId" IS NOT NULL)
    OR ("roleKey" = 'STAFF' AND "venueId" IS NOT NULL AND "canManageStaff" = false)
);

ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_email_check" CHECK (
    "email" = lower("email")
    AND "email" ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
);

ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_expiry_check" CHECK (
    "expiresAt" > "createdAt"
);

ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_terminal_state_check" CHECK (
    "acceptedAt" IS NULL OR "revokedAt" IS NULL
);

ALTER TABLE "Session" ADD CONSTRAINT "Session_expiry_check" CHECK (
    "expiresAt" > "createdAt"
);

ALTER TABLE "StaffTableAssignment" ADD CONSTRAINT "StaffTableAssignment_label_check" CHECK (
    char_length(btrim("tableLabel")) >= 1
);

-- Reference roles and baseline permissions. No user accounts are created.
INSERT INTO "Role" ("key", "scope", "name") VALUES
    ('SUPER_ADMIN', 'PLATFORM', 'Super administrator'),
    ('VENUE_ADMIN', 'VENUE', 'Venue administrator'),
    ('STAFF', 'VENUE', 'Staff');

INSERT INTO "Permission" ("key", "description") VALUES
    ('platform.venues.manage', 'Create and update venues for this deployment'),
    ('platform.audit.read', 'Read the administrative audit log'),
    ('platform.roles.grant_super_admin', 'Grant the super administrator role'),
    ('platform.roles.revoke_super_admin', 'Revoke the super administrator role'),
    ('venue.products.manage', 'Manage products for one venue'),
    ('venue.prices.manage', 'Manage prices for one venue'),
    ('venue.promotions.manage', 'Manage promotions for one venue'),
    ('venue.events.manage', 'Manage events for one venue'),
    ('venue.content.manage', 'Manage venue content'),
    ('venue.media.manage', 'Manage venue media'),
    ('venue.translations.manage', 'Manage stored translations for one venue'),
    ('venue.administrators.invite', 'Invite or grant a venue administrator'),
    ('venue.administrators.revoke', 'Revoke a venue administrator'),
    ('venue.staff.manage', 'Manage staff accounts and table assignments'),
    ('venue.staff.invite', 'Invite a staff account'),
    ('staff.access', 'Open the staff interface'),
    ('staff.tables.read', 'Read tables assigned to the signed-in staff member'),
    ('staff.waiter_calls.read', 'Read waiter-call requests for assigned tables'),
    ('staff.waiter_calls.acknowledge', 'Acknowledge a waiter-call request'),
    ('staff.notifications.manage', 'Update the signed-in staff member''s notification preferences');

INSERT INTO "RolePermission" ("roleKey", "permissionKey") VALUES
    ('SUPER_ADMIN', 'platform.venues.manage'),
    ('SUPER_ADMIN', 'platform.audit.read'),
    ('SUPER_ADMIN', 'platform.roles.grant_super_admin'),
    ('SUPER_ADMIN', 'platform.roles.revoke_super_admin'),
    ('SUPER_ADMIN', 'venue.products.manage'),
    ('SUPER_ADMIN', 'venue.prices.manage'),
    ('SUPER_ADMIN', 'venue.promotions.manage'),
    ('SUPER_ADMIN', 'venue.events.manage'),
    ('SUPER_ADMIN', 'venue.content.manage'),
    ('SUPER_ADMIN', 'venue.media.manage'),
    ('SUPER_ADMIN', 'venue.translations.manage'),
    ('SUPER_ADMIN', 'venue.administrators.invite'),
    ('SUPER_ADMIN', 'venue.administrators.revoke'),
    ('SUPER_ADMIN', 'venue.staff.manage'),
    ('SUPER_ADMIN', 'venue.staff.invite'),
    ('SUPER_ADMIN', 'staff.access'),
    ('SUPER_ADMIN', 'staff.tables.read'),
    ('SUPER_ADMIN', 'staff.waiter_calls.read'),
    ('SUPER_ADMIN', 'staff.waiter_calls.acknowledge'),
    ('SUPER_ADMIN', 'staff.notifications.manage'),
    ('VENUE_ADMIN', 'venue.products.manage'),
    ('VENUE_ADMIN', 'venue.prices.manage'),
    ('VENUE_ADMIN', 'venue.promotions.manage'),
    ('VENUE_ADMIN', 'venue.events.manage'),
    ('VENUE_ADMIN', 'venue.content.manage'),
    ('VENUE_ADMIN', 'venue.media.manage'),
    ('VENUE_ADMIN', 'venue.translations.manage'),
    ('STAFF', 'staff.access'),
    ('STAFF', 'staff.tables.read'),
    ('STAFF', 'staff.waiter_calls.read'),
    ('STAFF', 'staff.waiter_calls.acknowledge'),
    ('STAFF', 'staff.notifications.manage');
