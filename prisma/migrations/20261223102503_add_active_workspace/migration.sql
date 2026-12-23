-- AlterTable
ALTER TABLE "users" ADD COLUMN     "activeWorkspaceId" INTEGER;

-- CreateIndex
CREATE INDEX "users_activeWorkspaceId_idx" ON "users"("activeWorkspaceId");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_activeWorkspaceId_fkey" FOREIGN KEY ("activeWorkspaceId") REFERENCES "workspaces"("id") ON DELETE SET NULL ON UPDATE CASCADE;
