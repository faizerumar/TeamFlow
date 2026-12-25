import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import WorkspaceManagementClient from "./WorkspaceManagementClient";

async function ProtectedWorkspacePage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  return <WorkspaceManagementClient />;
}

export default function WorkspacePage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[var(--background)] text-[var(--foreground)]">
          <p className="text-sm text-[var(--muted)]">
            Loading workspace management...
          </p>
        </main>
      }
    >
      <ProtectedWorkspacePage />
    </Suspense>
  );
}
