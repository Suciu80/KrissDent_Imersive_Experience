-- Existing passwords stay valid. Only an administrator-chosen password requires a change at the next login.

ALTER TABLE "User" ADD COLUMN "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;
