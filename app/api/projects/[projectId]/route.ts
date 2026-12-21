
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

type RouteContext = {
  params: Promise<{
    projectId: string;
  }>;
};

// PATCH: Rename an existing project.
export async function PATCH(
  request: Request,
  { params }: RouteContext
) {
  try {
    const { projectId } = await params;
    const id = Number(projectId);

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "Invalid project ID." },
        { status: 400 }
      );
    }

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
        {
          error: "Project name must be between 3 and 50 characters.",
        },
        { status: 400 }
      );
    }

    const existingProject = await prisma.project.findUnique({
      where: { id },
    });

    if (!existingProject) {
      return NextResponse.json(
        { error: "Project not found." },
        { status: 404 }
      );
    }

    const updatedProject = await prisma.project.update({
      where: { id },
      data: { name },
    });

    return NextResponse.json(updatedProject);
  } catch (error) {
    console.error("Failed to update project:", error);

    return NextResponse.json(
      { error: "Unable to update project." },
      { status: 500 }
    );
  }
}

// DELETE: Delete a project only when it has no tasks.
export async function DELETE(
  _request: Request,
  { params }: RouteContext
) {
  try {
    const { projectId } = await params;
    const id = Number(projectId);

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "Invalid project ID." },
        { status: 400 }
      );
    }

    const existingProject = await prisma.project.findUnique({
      where: { id },
      include: {
        _count: {
          select: { tasks: true },
        },
      },
    });

    if (!existingProject) {
      return NextResponse.json(
        { error: "Project not found." },
        { status: 404 }
      );
    }

    if (existingProject._count.tasks > 0) {
      return NextResponse.json(
        {
          error:
            "This project cannot be deleted because it still contains tasks. Delete its tasks first.",
        },
        { status: 409 }
      );
    }

    await prisma.project.delete({
      where: { id },
    });

    return NextResponse.json({
      message: "Project deleted successfully.",
    });
  } catch (error) {
    console.error("Failed to delete project:", error);

    return NextResponse.json(
      { error: "Unable to delete project." },
      { status: 500 }
    );
  }
}
