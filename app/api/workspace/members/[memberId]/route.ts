
import { NextResponse } from "next/server";
import { connection } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { WorkspaceRole } from "@/app/generated/prisma/client";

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

    if (
      !Number.isSafeInteger(memberId) ||
      memberId <= 0
    ) {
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
      await prisma.workspaceMember.findFirst({
        where: {
          userId: currentUserId,
        },
        select: {
          workspaceId: true,
          role: true,
        },
      });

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

    const updatedMembership =
      await prisma.workspaceMember.update({
        where: {
          id: targetMembership.id,
        },
        data: {
          role: newRole,
        },
      });

    return NextResponse.json({
      message: "Workspace member role updated successfully.",
      member: {
        id: updatedMembership.id,
        userId: updatedMembership.userId,
        role: updatedMembership.role,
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

// DELETE: Remove a member from the workspace.
export async function DELETE(
  request: Request,
  context: RouteContext
) {
  await connection();

  try {
    // 1. Authenticate the current user.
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

    // 2. Validate the target membership ID.
    const { memberId: memberIdParam } = await context.params;
    const memberId = Number(memberIdParam);

    if (
      !Number.isSafeInteger(memberId) ||
      memberId <= 0
    ) {
      return NextResponse.json(
        { error: "Invalid workspace member ID." },
        { status: 400 }
      );
    }

    // 3. Find the current user's workspace membership.
    const currentMembership =
      await prisma.workspaceMember.findFirst({
        where: {
          userId: currentUserId,
        },
        select: {
          workspaceId: true,
          role: true,
        },
      });

    if (!currentMembership) {
      return NextResponse.json(
        { error: "You do not belong to a workspace." },
        { status: 403 }
      );
    }

    // 4. Only OWNER and ADMIN can remove members.
    if (
      currentMembership.role !== "OWNER" &&
      currentMembership.role !== "ADMIN"
    ) {
      return NextResponse.json(
        { error: "You do not have permission to remove members." },
        { status: 403 }
      );
    }

    // 5. Find the target in the same workspace.
    const targetMembership =
      await prisma.workspaceMember.findFirst({
        where: {
          id: memberId,
          workspaceId: currentMembership.workspaceId,
        },
      });

    if (!targetMembership) {
      return NextResponse.json(
        { error: "Workspace member not found." },
        { status: 404 }
      );
    }

    // 6. Prevent removing yourself.
    if (targetMembership.userId === currentUserId) {
      return NextResponse.json(
        { error: "You cannot remove yourself from the workspace." },
        { status: 403 }
      );
    }

    // 7. Protect the workspace OWNER.
    if (targetMembership.role === "OWNER") {
      return NextResponse.json(
        { error: "The workspace owner cannot be removed." },
        { status: 403 }
      );
    }

    // 8. ADMIN can only remove MEMBER accounts.
    if (
      currentMembership.role === "ADMIN" &&
      targetMembership.role !== "MEMBER"
    ) {
      return NextResponse.json(
        { error: "Admins can only remove MEMBER accounts." },
        { status: 403 }
      );
    }

    // 9. Delete only the workspace membership.
    await prisma.workspaceMember.delete({
      where: {
        id: targetMembership.id,
      },
    });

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
