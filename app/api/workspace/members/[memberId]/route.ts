
import { NextResponse } from "next/server";
import { connection } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { WorkspaceRole } from "@/app/generated/prisma/client";
import { getActiveWorkspaceMembership } from "@/lib/workspace";
import { createActivity } from "@/lib/activity";

type RouteContext = {
  params: Promise<{
    memberId: string;
  }>;
};

// PATCH: Change a workspace member's role.
export async function PATCH(
  request: Request,
  context: RouteContext
) {
  await connection();

  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const currentUserId = Number(session.user.id);

    if (
      !Number.isSafeInteger(currentUserId) ||
      currentUserId <= 0
    ) {
      return NextResponse.json(
        { error: "Invalid user session." },
        { status: 401 }
      );
    }

    const { memberId: memberIdParam } = await context.params;
    const memberId = Number(memberIdParam);

    if (!Number.isSafeInteger(memberId) || memberId <= 0) {
      return NextResponse.json(
        { error: "Invalid workspace member ID." },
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
      !("role" in body) ||
      typeof body.role !== "string" ||
      !["ADMIN", "MEMBER"].includes(body.role)
    ) {
      return NextResponse.json(
        { error: "A valid role is required." },
        { status: 400 }
      );
    }

    const newRole = body.role as WorkspaceRole;

    const currentMembership =
      await getActiveWorkspaceMembership(currentUserId);

    if (!currentMembership) {
      return NextResponse.json(
        { error: "You do not belong to a workspace." },
        { status: 403 }
      );
    }

    if (
      currentMembership.role !== "OWNER" &&
      currentMembership.role !== "ADMIN"
    ) {
      return NextResponse.json(
        { error: "You do not have permission to manage members." },
        { status: 403 }
      );
    }

    const targetMembership =
      await prisma.workspaceMember.findFirst({
        where: {
          id: memberId,
          workspaceId: currentMembership.workspaceId,
        },
        include: {
          user: {
            select: {
              name: true,
              email: true,
            },
          },
        },
      });

    if (!targetMembership) {
      return NextResponse.json(
        { error: "Workspace member not found." },
        { status: 404 }
      );
    }

    if (targetMembership.userId === currentUserId) {
      return NextResponse.json(
        { error: "You cannot change your own role." },
        { status: 403 }
      );
    }

    if (targetMembership.role === "OWNER") {
      return NextResponse.json(
        { error: "The workspace owner's role cannot be changed." },
        { status: 403 }
      );
    }

    if (
      currentMembership.role === "ADMIN" &&
      targetMembership.role !== "MEMBER"
    ) {
      return NextResponse.json(
        { error: "Admins can only manage MEMBER accounts." },
        { status: 403 }
      );
    }

    if (
      currentMembership.role === "ADMIN" &&
      newRole === "ADMIN"
    ) {
      return NextResponse.json(
        { error: "Admins cannot promote members to ADMIN." },
        { status: 403 }
      );
    }

    // Avoid creating an activity when the role has not changed.
    if (targetMembership.role === newRole) {
      return NextResponse.json({
        message: "Workspace member role updated successfully.",
        member: {
          id: targetMembership.id,
          userId: targetMembership.userId,
          role: targetMembership.role,
        },
      });
    }

    const result = await prisma.$transaction(async (tx) => {
      const updateResult =
        await tx.workspaceMember.updateMany({
          where: {
            id: targetMembership.id,
            workspaceId: currentMembership.workspaceId,
            role: targetMembership.role,
          },
          data: {
            role: newRole,
          },
        });

      if (updateResult.count === 0) {
        return null;
      }

      await createActivity(tx, {
        workspaceId: currentMembership.workspaceId,
        actorId: currentUserId,
        actorName: session.user.name ?? "Workspace member",
        actorEmail: session.user.email ?? "",
        action: "MEMBER_ROLE_CHANGED",
        description: `${targetMembership.user.name ?? targetMembership.user.email} changed from ${targetMembership.role} to ${newRole}.`,
        metadata: {
          memberId: targetMembership.id,
          memberUserId: targetMembership.userId,
          memberName: targetMembership.user.name ?? "",
          memberEmail: targetMembership.user.email ?? "",
          previousRole: targetMembership.role,
          newRole,
        },
      });

      return tx.workspaceMember.findFirst({
        where: {
          id: targetMembership.id,
          workspaceId: currentMembership.workspaceId,
        },
        select: {
          id: true,
          userId: true,
          role: true,
        },
      });
    });

    if (!result) {
      return NextResponse.json(
        { error: "Workspace member could not be updated. Please try again." },
        { status: 409 }
      );
    }

    if (!result) {
      return NextResponse.json(
        { error: "Updated workspace member could not be found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: "Workspace member role updated successfully.",
      member: {
        id: result.id,
        userId: result.userId,
        role: result.role,
      },
    });
  } catch (error) {
    console.error("Failed to update workspace member role:", error);

    return NextResponse.json(
      { error: "Unable to update workspace member role." },
      { status: 500 }
    );
  }
}

// DELETE: Remove a member from the active workspace.
export async function DELETE(
  request: Request,
  context: RouteContext
) {
  await connection();

  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    const currentUserId = Number(session.user.id);

    if (
      !Number.isSafeInteger(currentUserId) ||
      currentUserId <= 0
    ) {
      return NextResponse.json(
        { error: "Invalid user session." },
        { status: 401 }
      );
    }

    const { memberId: memberIdParam } = await context.params;
    const memberId = Number(memberIdParam);

    if (!Number.isSafeInteger(memberId) || memberId <= 0) {
      return NextResponse.json(
        { error: "Invalid workspace member ID." },
        { status: 400 }
      );
    }

    const currentMembership =
      await getActiveWorkspaceMembership(currentUserId);

    if (!currentMembership) {
      return NextResponse.json(
        { error: "You do not belong to a workspace." },
        { status: 403 }
      );
    }

    if (
      currentMembership.role !== "OWNER" &&
      currentMembership.role !== "ADMIN"
    ) {
      return NextResponse.json(
        { error: "You do not have permission to remove members." },
        { status: 403 }
      );
    }

    const targetMembership =
      await prisma.workspaceMember.findFirst({
        where: {
          id: memberId,
          workspaceId: currentMembership.workspaceId,
        },
        include: {
          user: {
            select: {
              name: true,
              email: true,
            },
          },
        },
      });

    if (!targetMembership) {
      return NextResponse.json(
        { error: "Workspace member not found." },
        { status: 404 }
      );
    }

    if (targetMembership.userId === currentUserId) {
      return NextResponse.json(
        { error: "You cannot remove yourself from the workspace." },
        { status: 403 }
      );
    }

    if (targetMembership.role === "OWNER") {
      return NextResponse.json(
        { error: "The workspace owner cannot be removed." },
        { status: 403 }
      );
    }

    if (
      currentMembership.role === "ADMIN" &&
      targetMembership.role !== "MEMBER"
    ) {
      return NextResponse.json(
        { error: "Admins can only remove MEMBER accounts." },
        { status: 403 }
      );
    }

    const deleteResult = await prisma.$transaction(async (tx) => {
      const result = await tx.workspaceMember.deleteMany({
        where: {
          id: targetMembership.id,
          workspaceId: currentMembership.workspaceId,
          role: targetMembership.role,
        },
      });

      if (result.count === 0) {
        return 0;
      }

      await createActivity(tx, {
        workspaceId: currentMembership.workspaceId,
        actorId: currentUserId,
        actorName: session.user.name ?? "Workspace member",
        actorEmail: session.user.email ?? "",
        action: "MEMBER_REMOVED",
        description: `${targetMembership.user.name ?? targetMembership.user.email} was removed from the workspace.`,
        metadata: {
          memberId: targetMembership.id,
          memberUserId: targetMembership.userId,
          memberName: targetMembership.user.name ?? "",
          memberEmail: targetMembership.user.email ?? "",
          previousRole: targetMembership.role,
        },
      });

      return result.count;
    });

    if (deleteResult === 0) {
      return NextResponse.json(
        { error: "Workspace member could not be removed. Please try again." },
        { status: 409 }
      );
    }

    return NextResponse.json({
      message: "Member removed from the workspace successfully.",
      memberId: targetMembership.id,
    });
  } catch (error) {
    console.error("Failed to remove workspace member:", error);

    return NextResponse.json(
      { error: "Unable to remove workspace member." },
      { status: 500 }
    );
  }
}
