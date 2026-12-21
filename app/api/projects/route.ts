
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

// Convert database task values into the values used by our frontend.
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

// GET: Retrieve all projects and their tasks.
export async function GET() {
  try {
    const projects = await prisma.project.findMany({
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
    const body: unknown = await request.json();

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
        { error: "Project name must be between 3 and 50 characters." },
        { status: 400 }
      );
    }

    const highestPosition = await prisma.project.aggregate({
      _max: {
        position: true,
      },
    });

    const project = await prisma.project.create({
      data: {
        name,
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
