
-- Step 1: Add workspaceId as nullable first.
ALTER TABLE "data_migrations"
ADD COLUMN "workspaceId" INTEGER;

-- Step 2: Preserve existing records by assigning them
-- to the TeamFlow owner's workspace (Workspace ID 1).
UPDATE "data_migrations"
SET "workspaceId" = 1
WHERE "workspaceId" IS NULL;

-- Step 3: Make workspaceId mandatory after backfilling.
ALTER TABLE "data_migrations"
ALTER COLUMN "workspaceId" SET NOT NULL;

-- Step 4: Replace the old primary key with a composite key.
ALTER TABLE "data_migrations"
DROP CONSTRAINT "data_migrations_pkey";

ALTER TABLE "data_migrations"
ADD CONSTRAINT "data_migrations_pkey"
PRIMARY KEY ("workspaceId", "id");

-- Step 5: Link migration records to their workspace.
ALTER TABLE "data_migrations"
ADD CONSTRAINT "data_migrations_workspaceId_fkey"
FOREIGN KEY ("workspaceId")
REFERENCES "workspaces"("id")
ON DELETE RESTRICT
ON UPDATE CASCADE;
