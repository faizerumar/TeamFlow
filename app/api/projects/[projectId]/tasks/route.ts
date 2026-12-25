
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { getActiveWorkspaceMembership } from "@/lib/workspace";
import { createActivity } from "@/lib/activity";

type RouteContext = {
  params: Promise<{
    projectId: string;
  }>;
};

const priorityMap = {
  Low: "LOW",
  Medium: "MEDIUM",
  High: "HIGH",
} as const;

// POST: Create a task inside a project.
export async function POST(
  request: Request,
  { params }: RouteContext
) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "You must be logged in." },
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

    const membership = await getActiveWorkspaceMembership(userId);

    if (!membership) {
      return NextResponse.json(
        { error: "You do not belong to a workspace." },
        { status: 403 }
      );
    }

    const { projectId } = await params;
    const id = Number(projectId);

    if (!Number.isSafeInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "Invalid project ID." },
        { status: 400 }
      );
    }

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
      typeof body !== "object" ||
      body === null ||
      Array.isArray(body) ||
      !("title" in body) ||
      typeof body.title !== "string"
    ) {
      return NextResponse.json(
        { error: "A valid task title is required." },
        { status: 400 }
      );
    }

    const title = body.title.trim();

    if (title.length === 0 || title.length > 100) {
      return NextResponse.json(
        { error: "Task title must be between 1 and 100 characters." },
        { status: 400 }
      );
    }

    const priority =
      "priority" in body && body.priority !== undefined
        ? body.priority
        : "Medium";

    if (
      typeof priority !== "string" ||
      !(priority in priorityMap)
    ) {
      return NextResponse.json(
        { error: "Priority must be Low, Medium, or High." },
        { status: 400 }
      );
    }

    const dueDate =
      "dueDate" in body && body.dueDate !== undefined
        ? body.dueDate
        : "";

    if (
      typeof dueDate !== "string" ||
      (dueDate !== "" &&
        !/^\d{4}-\d{2}-\d{2}$/.test(dueDate))
    ) {
      return NextResponse.json(
        { error: "Due date must use YYYY-MM-DD format." },
        { status: 400 }
      );
    }

    // Validate the calendar date.
    let parsedDueDate: Date | null = null;

    if (dueDate !== "") {
      const candidate = new Date(`${dueDate}T00:00:00.000Z`);

      if (
        Number.isNaN(candidate.getTime()) ||
        candidate.toISOString().slice(0, 10) !== dueDate
      ) {
        return NextResponse.json(
          { error: "Please provide a valid calendar date." },
          { status: 400 }
        );
      }

      parsedDueDate = candidate;
    }

    // Create the task and its activity together.
    const task = await prisma.$transaction(async (tx) => {
      const project = await tx.project.findFirst({
        where: {
          id,
          workspaceId: membership.workspaceId,
        },
        select: {
          id: true,
          name: true,
        },
      });

      if (!project) {
        return null;
      }

      const highestPosition = await tx.task.aggregate({
        where: { projectId: id },
        _max: {
          position: true,
        },
      });

      const createdTask = await tx.task.create({
        data: {
          title,
          status: "TODO",
          priority: priorityMap[priority as keyof typeof priorityMap],
          dueDate: parsedDueDate,
          position: (highestPosition._max.position ?? -1) + 1,
          projectId: id,
        },
      });

      await createActivity(tx, {
        workspaceId: membership.workspaceId,
        actorId: userId,
        actorName: session.user.name?.trim() || "Unknown user",
        actorEmail:
          session.user.email?.trim().toLowerCase() || "unknown",
        action: "TASK_CREATED",
        description: `Created task "${createdTask.title}" in project "${project.name}".`,
        metadata: {
          taskId: createdTask.id,
          taskTitle: createdTask.title,
          projectId: project.id,
          projectName: project.name,
          priority: createdTask.priority,
          dueDate: createdTask.dueDate
            ? createdTask.dueDate.toISOString().slice(0, 10)
            : null,
        },
      });

      return createdTask;
    });

    if (!task) {
      return NextResponse.json(
        { error: "Project not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        id: task.id,
        title: task.title,
        completed: task.status === "DONE",
        status: "To Do",
        priority:
          task.priority === "LOW"
            ? "Low"
            : task.priority === "MEDIUM"
              ? "Medium"
              : "High",
        dueDate: task.dueDate
          ? task.dueDate.toISOString().slice(0, 10)
          : "",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Failed to create task:", error);

    return NextResponse.json(
      { error: "Unable to create task." },
      { status: 500 }
    );
  }
}
