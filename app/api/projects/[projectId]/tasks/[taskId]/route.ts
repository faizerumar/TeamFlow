
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";

type RouteContext = {
  params: Promise<{
    projectId: string;
    taskId: string;
  }>;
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

// PATCH: Update an existing task.
export async function PATCH(
  request: Request,
  { params }: RouteContext
) {
  try {
    // 1. Authenticate the user.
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

    // 2. Find the user's workspace.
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

    // 3. Validate IDs.
    const { projectId, taskId } = await params;

    const projectIdNumber = Number(projectId);
    const taskIdNumber = Number(taskId);

    if (
      !Number.isInteger(projectIdNumber) ||
      projectIdNumber <= 0 ||
      !Number.isInteger(taskIdNumber) ||
      taskIdNumber <= 0
    ) {
      return NextResponse.json(
        { error: "Invalid project or task ID." },
        { status: 400 }
      );
    }

    // 4. Validate request body.
    const body: unknown = await request.json();

    if (
      typeof body !== "object" ||
      body === null ||
      Array.isArray(body)
    ) {
      return NextResponse.json(
        { error: "Invalid task information." },
        { status: 400 }
      );
    }

    const updates: {
      title?: string;
      status?: "TODO" | "IN_PROGRESS" | "DONE";
      priority?: "LOW" | "MEDIUM" | "HIGH";
      dueDate?: Date | null;
    } = {};

    if ("title" in body) {
      if (typeof body.title !== "string") {
        return NextResponse.json(
          { error: "Task title must be text." },
          { status: 400 }
        );
      }

      const title = body.title.trim();

      if (title.length === 0 || title.length > 100) {
        return NextResponse.json(
          {
            error: "Task title must be between 1 and 100 characters.",
          },
          { status: 400 }
        );
      }

      updates.title = title;
    }

    if ("status" in body) {
      if (
        typeof body.status !== "string" ||
        !(body.status in statusMap)
      ) {
        return NextResponse.json(
          {
            error: "Status must be To Do, In Progress, or Done.",
          },
          { status: 400 }
        );
      }

      updates.status =
        statusMap[body.status as keyof typeof statusMap];
    }

    if ("priority" in body) {
      if (
        typeof body.priority !== "string" ||
        !(body.priority in priorityMap)
      ) {
        return NextResponse.json(
          {
            error: "Priority must be Low, Medium, or High.",
          },
          { status: 400 }
        );
      }

      updates.priority =
        priorityMap[body.priority as keyof typeof priorityMap];
    }

    if ("dueDate" in body) {
      if (typeof body.dueDate !== "string") {
        return NextResponse.json(
          { error: "Due date must be text." },
          { status: 400 }
        );
      }

      if (body.dueDate === "") {
        updates.dueDate = null;
      } else {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(body.dueDate)) {
          return NextResponse.json(
            { error: "Due date must use YYYY-MM-DD format." },
            { status: 400 }
          );
        }

        const candidate = new Date(
          `${body.dueDate}T00:00:00.000Z`
        );

        if (
          Number.isNaN(candidate.getTime()) ||
          candidate.toISOString().slice(0, 10) !== body.dueDate
        ) {
          return NextResponse.json(
            { error: "Please provide a valid calendar date." },
            { status: 400 }
          );
        }

        updates.dueDate = candidate;
      }
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "No valid task changes were provided." },
        { status: 400 }
      );
    }

    // 5. Confirm that the task belongs to this project
    // and that the project belongs to the user's workspace.
    const existingTask = await prisma.task.findFirst({
      where: {
        id: taskIdNumber,
        projectId: projectIdNumber,
        project: {
          is: {
            workspaceId: membership.workspaceId,
          },
        },
      },
    });

    if (!existingTask) {
      return NextResponse.json(
        { error: "Task not found in this project." },
        { status: 404 }
      );
    }

    // 6. Update the task.
    const updatedTask = await prisma.task.update({
      where: { id: taskIdNumber },
      data: updates,
    });

    return NextResponse.json({
      id: updatedTask.id,
      title: updatedTask.title,
      completed: updatedTask.status === "DONE",
      status:
        updatedTask.status === "TODO"
          ? "To Do"
          : updatedTask.status === "IN_PROGRESS"
            ? "In Progress"
            : "Done",
      priority:
        updatedTask.priority === "LOW"
          ? "Low"
          : updatedTask.priority === "MEDIUM"
            ? "Medium"
            : "High",
      dueDate: updatedTask.dueDate
        ? updatedTask.dueDate.toISOString().slice(0, 10)
        : "",
    });
  } catch (error) {
    console.error("Failed to update task:", error);

    return NextResponse.json(
      { error: "Unable to update task." },
      { status: 500 }
    );
  }
}

// DELETE: Remove a task from its project.
export async function DELETE(
  _request: Request,
  { params }: RouteContext
) {
  try {
    // 1. Authenticate the user.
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

    // 2. Find the user's workspace.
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

    // 3. Validate IDs.
    const { projectId, taskId } = await params;

    const projectIdNumber = Number(projectId);
    const taskIdNumber = Number(taskId);

    if (
      !Number.isInteger(projectIdNumber) ||
      projectIdNumber <= 0 ||
      !Number.isInteger(taskIdNumber) ||
      taskIdNumber <= 0
    ) {
      return NextResponse.json(
        { error: "Invalid project or task ID." },
        { status: 400 }
      );
    }

    // 4. Confirm that the task belongs to this project
    // and that the project belongs to the user's workspace.
    const existingTask = await prisma.task.findFirst({
      where: {
        id: taskIdNumber,
        projectId: projectIdNumber,
        project: {
          is: {
            workspaceId: membership.workspaceId,
          },
        },
      },
      select: { id: true },
    });

    if (!existingTask) {
      return NextResponse.json(
        { error: "Task not found in this project." },
        { status: 404 }
      );
    }

    // 5. Delete the task.
    await prisma.task.delete({
      where: {
        id: taskIdNumber,
      },
    });

    return NextResponse.json({
      message: "Task deleted successfully.",
      deletedTaskId: taskIdNumber,
    });
  } catch (error) {
    console.error("Failed to delete task:", error);

    return NextResponse.json(
      { error: "Unable to delete task." },
      { status: 500 }
    );
  }
}
