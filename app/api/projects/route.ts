
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { getActiveWorkspaceMembership } from "@/lib/workspace";
import { createActivity } from "@/lib/activity";

function formatProject(project: {
  id: number;
  name: string;
  tasks: {
    id: number;
    title: string;
    status: "TODO" | "IN_PROGRESS" | "DONE";
    priority: "LOW" | "MEDIUM" | "HIGH";
    dueDate: Date | null;
  }[];
}) {
  return {
    id: project.id,
    name: project.name,
    tasks: project.tasks.map((task) => ({
      id: task.id,
      title: task.title,
      completed: task.status === "DONE",
      status:
        task.status === "TODO"
          ? "To Do"
          : task.status === "IN_PROGRESS"
            ? "In Progress"
            : "Done",
      priority:
        task.priority === "LOW"
          ? "Low"
          : task.priority === "MEDIUM"
            ? "Medium"
            : "High",
      dueDate: task.dueDate
        ? task.dueDate.toISOString().slice(0, 10)
        : "",
    })),
  };
}

// GET: Retrieve projects belonging to the active workspace.
export async function GET() {
  try {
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

    const membership =
      await getActiveWorkspaceMembership(userId);

    if (!membership) {
      return NextResponse.json(
        { error: "You do not belong to a workspace." },
        { status: 403 }
      );
    }

    const projects = await prisma.project.findMany({
      where: {
        workspaceId: membership.workspaceId,
      },
      orderBy: [{ position: "asc" }, { id: "asc" }],
      include: {
        tasks: {
          orderBy: [{ position: "asc" }, { id: "asc" }],
        },
      },
    });

    return NextResponse.json(projects.map(formatProject));
  } catch (error) {
    console.error("Failed to retrieve projects:", error);

    return NextResponse.json(
      { error: "Unable to retrieve projects." },
      { status: 500 }
    );
  }
}

// POST: Create a project with five starter tasks.
export async function POST(request: Request) {
  try {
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

    const membership =
      await getActiveWorkspaceMembership(userId);

    if (!membership) {
      return NextResponse.json(
        { error: "You do not belong to a workspace." },
        { status: 403 }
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
      !("name" in body) ||
      typeof body.name !== "string"
    ) {
      return NextResponse.json(
        { error: "A valid project name is required." },
        { status: 400 }
      );
    }

    const name = body.name.trim();

    if (name.length < 3 || name.length > 50) {
      return NextResponse.json(
        {
          error:
            "Project name must be between 3 and 50 characters.",
        },
        { status: 400 }
      );
    }

    const project = await prisma.$transaction(async (tx) => {
      const highestPosition = await tx.project.aggregate({
        where: {
          workspaceId: membership.workspaceId,
        },
        _max: {
          position: true,
        },
      });

      const createdProject = await tx.project.create({
        data: {
          name,
          workspaceId: membership.workspaceId,
          position: (highestPosition._max.position ?? -1) + 1,
          tasks: {
            create: Array.from({ length: 5 }, (_, index) => ({
              title: `Task ${index + 1}`,
              status: "TODO",
              priority: "MEDIUM",
              position: index,
            })),
          },
        },
        include: {
          tasks: {
            orderBy: [{ position: "asc" }, { id: "asc" }],
          },
        },
      });

      await createActivity(tx, {
        workspaceId: membership.workspaceId,
        actorId: userId,
        actorName: session.user.name?.trim() || "Unknown user",
        actorEmail:
          session.user.email?.trim().toLowerCase() || "unknown",
        action: "PROJECT_CREATED",
        description: `Created project "${createdProject.name}".`,
        metadata: {
          projectId: createdProject.id,
          projectName: createdProject.name,
          starterTaskCount: 5,
        },
      });

      return createdProject;
    });

    return NextResponse.json(formatProject(project), {
      status: 201,
    });
  } catch (error) {
    console.error("Failed to create project:", error);

    return NextResponse.json(
      { error: "Unable to create project." },
      { status: 500 }
    );
  }
}
