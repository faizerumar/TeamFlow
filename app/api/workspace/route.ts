
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { getActiveWorkspaceMembership } from "@/lib/workspace";

// GET: Retrieve the user's workspaces and active workspace.
export async function GET() {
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

    // Get all workspaces the user belongs to.
    const memberships = await prisma.workspaceMember.findMany({
      where: { userId },
      include: {
        workspace: {
          select: {
            id: true,
            name: true,
          },
        },
      },
      orderBy: [
        { joinedAt: "asc" },
        { id: "asc" },
      ],
    });

    // Resolve the current active workspace.
    const activeMembership =
      await getActiveWorkspaceMembership(userId);

    return NextResponse.json({
      activeWorkspaceId: activeMembership?.workspaceId ?? null,
      activeWorkspaceName: activeMembership?.workspaceName ?? null,
      workspaces: memberships.map((membership) => ({
        id: membership.workspace.id,
        name: membership.workspace.name,
        role: membership.role,
        joinedAt: membership.joinedAt,
        isActive:
          membership.workspaceId === activeMembership?.workspaceId,
      })),
    });
  } catch (error) {
    console.error("Failed to retrieve workspaces:", error);

    return NextResponse.json(
      { error: "Unable to retrieve workspaces." },
      { status: 500 }
    );
  }
}

// POST: Switch the user's active workspace.
export async function POST(request: Request) {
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

    // Validate the request body.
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
      !("workspaceId" in body)
    ) {
      return NextResponse.json(
        { error: "A valid workspace ID is required." },
        { status: 400 }
      );
    }

    const workspaceId = body.workspaceId;

    if (
      typeof workspaceId !== "number" ||
      !Number.isSafeInteger(workspaceId) ||
      workspaceId <= 0
    ) {
      return NextResponse.json(
        { error: "Invalid workspace ID." },
        { status: 400 }
      );
    }

    // Confirm that the user belongs to the requested workspace.
    const membership = await prisma.workspaceMember.findUnique({
      where: {
        userId_workspaceId: {
          userId,
          workspaceId,
        },
      },
      include: {
        workspace: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!membership) {
      return NextResponse.json(
        { error: "You do not belong to this workspace." },
        { status: 403 }
      );
    }

    // Save the selected workspace as active.
    await prisma.user.update({
      where: { id: userId },
      data: {
        activeWorkspaceId: membership.workspaceId,
      },
    });

    return NextResponse.json({
      message: "Workspace switched successfully.",
      activeWorkspaceId: membership.workspace.id,
      activeWorkspaceName: membership.workspace.name,
      role: membership.role,
    });
  } catch (error) {
    console.error("Failed to switch workspace:", error);

    return NextResponse.json(
      { error: "Unable to switch workspace." },
      { status: 500 }
    );
  }
}
