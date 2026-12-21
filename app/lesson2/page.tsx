
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import DashboardClient from "./DashboardClient";

async function ProtectedDashboard() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  return <DashboardClient />;
}

export default function LessonTwoPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-slate-950 text-white">
          <p className="text-sm text-slate-400">
            Loading your TeamFlow workspace...
          </p>
        </main>
      }
    >
      <ProtectedDashboard />
    </Suspense>
  );
}
