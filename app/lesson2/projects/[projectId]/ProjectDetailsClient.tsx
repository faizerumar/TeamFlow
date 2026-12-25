
"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Project,
  ProjectCard,
  TaskPriority,
  TaskStatus,
} from "../../DashboardClient";

type ProjectDetailsClientProps = {
  projectId: number;
};

type ApiError = {
  error?: string;
};

export default function ProjectDetailsClient({
  projectId,
}: ProjectDetailsClientProps) {
  const router = useRouter();

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadProject = useCallback(async () => {
    const response = await fetch("/api/projects", {
      method: "GET",
      cache: "no-store",
    });

    const data: unknown = await response.json();

    if (!response.ok) {
      const message =
        typeof data === "object" &&
        data !== null &&
        "error" in data &&
        typeof (data as ApiError).error === "string"
          ? (data as ApiError).error
          : "Unable to load projects.";

      throw new Error(message);
    }

    if (!Array.isArray(data)) {
      throw new Error("The server returned an unexpected response.");
    }

    const selectedProject = (data as Project[]).find(
      (item) => item.id === projectId
    );

    setProject(selectedProject ?? null);
  }, [projectId]);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        await loadProject();
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Unable to load project."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void load();

    return () => {
      active = false;
    };
  }, [loadProject]);

  async function performMutation(
    url: string,
    method: "POST" | "PATCH" | "DELETE",
    body?: Record<string, unknown>,
    successMessage = "Changes saved successfully."
  ) {
    try {
      setError("");
      setNotice("");

      const response = await fetch(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });

      const data: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const message =
          typeof data === "object" &&
          data !== null &&
          "error" in data &&
          typeof (data as ApiError).error === "string"
            ? (data as ApiError).error
            : "The requested action could not be completed.";

        throw new Error(message);
      }

      if (url === `/api/projects/${projectId}` && method === "DELETE") {
        router.push("/lesson2");
        router.refresh();
        return;
      }

      await loadProject();
      setNotice(successMessage);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    }
  }

  function handleCompleteTask(id: number) {
    const nextTask = project?.tasks.find(
      (task) => task.status !== "Done"
    );

    if (!nextTask) {
      setNotice("All tasks in this project are already completed.");
      return;
    }

    void performMutation(
      `/api/projects/${id}/tasks/${nextTask.id}`,
      "PATCH",
      { status: "Done" },
      "Task completed successfully."
    );
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[var(--background)] p-6">
        <p className="text-[var(--muted)]">Loading project...</p>
      </main>
    );
  }

  if (!project) {
    return (
      <main className="min-h-screen bg-[var(--background)] p-6">
        <button
          onClick={() => router.push("/lesson2")}
          className="mb-6 rounded-lg border border-[var(--border)] px-4 py-2 text-sm"
        >
          ← Back to Dashboard
        </button>

        <h1 className="text-xl font-semibold text-[var(--foreground)]">
          Project not found
        </h1>

        <p className="mt-2 text-sm text-[var(--muted)]">
          This project may have been deleted or may not belong to your active
          workspace.
        </p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[var(--background)] p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl">
        <button
          onClick={() => router.push("/lesson2")}
          className="mb-6 rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-medium text-[var(--foreground)] transition hover:bg-[var(--surface)]"
        >
          ← Back to Dashboard
        </button>

        <div className="mb-5">
          <p className="text-sm text-[var(--muted)]">Project workspace</p>
          <h1 className="mt-1 text-2xl font-bold text-[var(--foreground)] sm:text-3xl">
            {project.name}
          </h1>
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {notice && (
          <div className="mb-4 rounded-lg border border-green-300 bg-green-50 p-3 text-sm text-green-700">
            {notice}
          </div>
        )}

        <ProjectCard
          project={project}
          onCompleteTask={handleCompleteTask}
          onAddTask={(id, title, priority, dueDate) =>
            void performMutation(
              `/api/projects/${id}/tasks`,
              "POST",
              { title, priority, dueDate: dueDate || null },
              "Task added successfully."
            )
          }
          onChangeTaskStatus={(projectId, taskId, status: TaskStatus) =>
            void performMutation(
              `/api/projects/${projectId}/tasks/${taskId}`,
              "PATCH",
              { status },
              "Task status updated."
            )
          }
          onEditTask={(
            projectId,
            taskId,
            title,
            priority: TaskPriority,
            dueDate
          ) =>
            void performMutation(
              `/api/projects/${projectId}/tasks/${taskId}`,
              "PATCH",
              { title, priority, dueDate: dueDate || null },
              "Task updated successfully."
            )
          }
          onDeleteTask={(projectId, taskId) =>
            void performMutation(
              `/api/projects/${projectId}/tasks/${taskId}`,
              "DELETE",
              undefined,
              "Task deleted successfully."
            )
          }
          onEditProject={(id, name) =>
            void performMutation(
              `/api/projects/${id}`,
              "PATCH",
              { name },
              "Project name updated successfully."
            )
          }
          onDeleteProject={(id) =>
            void performMutation(
              `/api/projects/${id}`,
              "DELETE",
              undefined,
              "Project deleted successfully."
            )
          }
        />
      </div>
    </main>
  );
}
