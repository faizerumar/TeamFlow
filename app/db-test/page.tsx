
import { Suspense } from "react";
import prisma from "@/lib/prisma";

async function DatabaseStats() {
  try {
    const [projectCount, taskCount] = await Promise.all([
      prisma.project.count(),
      prisma.task.count(),
    ]);

    return (
      <>
        <p className="mb-6 font-semibold text-green-700">
          Successfully connected to PostgreSQL!
        </p>

        <div className="space-y-4">
          <div className="rounded-lg bg-gray-100 p-4">
            <p className="text-gray-600">Total Projects</p>
            <p className="text-3xl font-bold">{projectCount}</p>
          </div>

          <div className="rounded-lg bg-gray-100 p-4">
            <p className="text-gray-600">Total Tasks</p>
            <p className="text-3xl font-bold">{taskCount}</p>
          </div>
        </div>
      </>
    );
  } catch (error) {
    console.error("Database connection failed:", error);

    return (
      <p className="font-semibold text-red-600">
        Database connection failed. Check your terminal for details.
      </p>
    );
  }
}

export default function DatabaseTestPage() {
  return (
    <main className="min-h-screen bg-gray-100 p-10 text-gray-900">
      <div className="mx-auto max-w-2xl rounded-xl bg-white p-8 shadow">
        <h1 className="mb-6 text-3xl font-bold">
          TeamFlow Database Test
        </h1>

        <Suspense
          fallback={
            <p className="text-gray-600">
              Loading database information...
            </p>
          }
        >
          <DatabaseStats />
        </Suspense>
      </div>
    </main>
  );
}
