-- When the user confirmed their email address. NULL means not confirmed yet:
-- the account works, but no alert emails are sent to it.
ALTER TABLE "User" ADD COLUMN "emailVerifiedAt" DATETIME;

-- Accounts from before this existed count as confirmed, so nobody loses alerts.
UPDATE "User" SET "emailVerifiedAt" = "createdAt";
