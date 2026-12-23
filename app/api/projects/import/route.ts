
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { getActiveWorkspaceMembership } from "@/lib/workspace";

type ImportTask = {
  title: string;
  status: string;
  priority: string;
  dueDate: string;
};

type ImportProject = {
  name: string;
  tasks: ImportTask[];
};

const statusMap = {
  "To Do": "TODO",
  "In Progress": "IN_PROGRESS",
  Done: "DONE",
} as const;

const priorityMap = {
  Low: "LOW",
  Medium: "MEDIUM",
  High: "HIGH",
} as const;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function validateProjects(value: unknown): ImportProject[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 100) {
    return null;
  }

  const projects: ImportProject[] = [];

  for (const item of value) {
    if (!isObject(item)) return null;

    if (
      typeof item.name !== "string" ||
      item.name.trim().length < 3 ||
      item.name.trim().length > 50 ||
      !Array.isArray(item.tasks) ||
      item.tasks.length > 1000
    ) {
      return null;
    }

    const tasks: ImportTask[] = [];

    for (const task of item.tasks) {
      if (!isObject(task)) return null;

      const status =
        typeof task.status === "string"
          ? task.status
          : task.completed === true
            ? "Done"
            : "To Do";

      const priority =
        typeof task.priority === "string" ? task.priority : "Medium";

      const dueDate =
        typeof task.dueDate === "string" ? task.dueDate : "";

      if (
        typeof task.title !== "string" ||
        task.title.trim().length < 1 ||
        task.title.trim().length > 100 ||
        !(status in statusMap) ||
        !(priority in priorityMap) ||
        (dueDate !== "" && !isValidDate(dueDate))
      ) {
        return null;
      }

      tasks.push({
        title: task.title.trim(),
        status,
        priority,
        dueDate,
      });
    }

    projects.push({
      name: item.name.trim(),
      tasks,
    });
  }

  return projects;
}

export async function POST(request: Request) {
  try {
    // 1. Authenticate the user.
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const userId = Number(session.user.id);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return NextResponse.json(
        { error: "Invalid user session." },
        { status: 401 }
      );
    }

    // 2. Resolve the user's currently selected workspace.
    const membership =
      await getActiveWorkspaceMembership(userId);

    if (!membership) {
      return NextResponse.json(
        { error: "You do not belong to a workspace." },
        { status: 403 }
      );
    }

    // 3. Read and validate the backup request.
    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    if (
      !isObject(body) ||
      typeof body.migrationId !== "string" ||
      !/^[a-zA-Z0-9-]{16,100}$/.test(body.migrationId)
    ) {
      return NextResponse.json(
        { error: "A valid migration ID is required." },
        { status: 400 }
      );
    }

    // 4. Validate the projects and tasks.
    const projects = validateProjects(body.projects);

    if (!projects) {
      return NextResponse.json(
        { error: "The project backup contains invalid data." },
        { status: 400 }
      );
    }

    const totalTasks = projects.reduce(
      (total, project) => total + project.tasks.length,
      0
    );

    // 5. Import everything inside one database transaction.
    const result = await prisma.$transaction(async (tx) => {
      // Track this backup separately for each workspace.
      const migrationResult = await tx.dataMigration.createMany({
        data: [
          {
            id: body.migrationId as string,
            workspaceId: membership.workspaceId,
          },
        ],
        skipDuplicates: true,
      });

      // This backup was already imported into this workspace.
      if (migrationResult.count === 0) {
        return { alreadyImported: true };
      }

      // Find the current highest project position
      // inside the active workspace.
      const highestPosition = await tx.project.aggregate({
        where: {
          workspaceId: membership.workspaceId,
        },
        _max: { position: true },
      });

      // Create each project and its tasks.
      for (const [projectIndex, project] of projects.entries()) {
        await tx.project.create({
          data: {
            name: project.name,
            workspaceId: membership.workspaceId,
            position:
              (highestPosition._max.position ?? -1) + 1 + projectIndex,
            tasks: {
              create: project.tasks.map((task, taskIndex) => ({
                title: task.title,
                status: statusMap[task.status as keyof typeof statusMap],
                priority:
                  priorityMap[task.priority as keyof typeof priorityMap],
                dueDate: task.dueDate
                  ? new Date(`${task.dueDate}T00:00:00.000Z`)
                  : null,
                position: taskIndex,
              })),
            },
          },
        });
      }

      return { alreadyImported: false };
    });

    // 6. Return the duplicate-import result.
    if (result.alreadyImported) {
      return NextResponse.json({
        message: "This backup has already been imported.",
        alreadyImported: true,
      });
    }

    // 7. Return the import summary.
    return NextResponse.json({
      message: "Projects and tasks imported successfully.",
      alreadyImported: false,
      importedProjects: projects.length,
      importedTasks: totalTasks,
    });
  } catch (error) {
    console.error("Project import failed:", error);

    return NextResponse.json(
      { error: "Unable to import the project backup." },
      { status: 500 }
    );
  }
}
