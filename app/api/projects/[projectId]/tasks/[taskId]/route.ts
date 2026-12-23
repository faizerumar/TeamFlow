
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";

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
    // 1. Check authentication.
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "You must be logged in." },
        { status: 401 }
      );
    }

    const userId = Number(session.user.id);

    if (!Number.isInteger(userId) || userId <= 0) {
      return NextResponse.json(
        { error: "Invalid user session." },
        { status: 401 }
      );
    }

    // 2. Find the user's workspace membership.
    const membership = await prisma.workspaceMember.findFirst({
      where: { userId },
      select: { workspaceId: true },
    });

    if (!membership) {
      return NextResponse.json(
        { error: "You do not belong to a workspace." },
        { status: 403 }
      );
    }

    // 3. Validate the project ID.
    const { projectId } = await params;
    const id = Number(projectId);

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "Invalid project ID." },
        { status: 400 }
      );
    }

    // 4. Validate the request body.
    const body: unknown = await request.json();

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
      dueDate !== null &&
      typeof dueDate !== "string"
    ) {
      return NextResponse.json(
        { error: "Due date must be a string or null." },
        { status: 400 }
      );
    }

    const normalizedDueDate = dueDate ?? "";

    if (
      normalizedDueDate !== "" &&
      !/^\d{4}-\d{2}-\d{2}$/.test(normalizedDueDate)
    ) {
      return NextResponse.json(
        { error: "Due date must use YYYY-MM-DD format." },
        { status: 400 }
      );
    }

    // 5. Validate the calendar date.
    let parsedDueDate: Date | null = null;

    if (normalizedDueDate !== "") {
      const candidate = new Date(
        `${normalizedDueDate}T00:00:00.000Z`
      );

      if (
        Number.isNaN(candidate.getTime()) ||
        candidate.toISOString().slice(0, 10) !== normalizedDueDate
      ) {
        return NextResponse.json(
          { error: "Please provide a valid calendar date." },
          { status: 400 }
        );
      }

      parsedDueDate = candidate;
    }

    // 6. Create the task in a database transaction.
    const task = await prisma.$transaction(async (tx) => {
      // Confirm that the project belongs to this workspace.
      const project = await tx.project.findFirst({
        where: {
          id,
          workspaceId: membership.workspaceId,
        },
        select: {
          id: true,
        },
      });

      if (!project) {
        return null;
      }

      // Find the next available task position.
      const highestPosition = await tx.task.aggregate({
        where: {
          projectId: project.id,
        },
        _max: {
          position: true,
        },
      });

      // Create the task.
      return tx.task.create({
        data: {
          title,
          status: "TODO",
          priority:
            priorityMap[priority as keyof typeof priorityMap],
          dueDate: parsedDueDate,
          position: (highestPosition._max.position ?? -1) + 1,
          projectId: project.id,
        },
      });
    });

    // 7. Reject projects outside the user's workspace.
    if (!task) {
      return NextResponse.json(
        { error: "Project not found." },
        { status: 404 }
      );
    }

    // 8. Return the existing response format.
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
