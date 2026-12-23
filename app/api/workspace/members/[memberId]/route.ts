
import { NextResponse } from "next/server";
import { connection } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { WorkspaceRole } from "@/app/generated/prisma/client";
import { getActiveWorkspaceMembership } from "@/lib/workspace";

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

    // 1. Get the user's currently selected workspace.
    const currentMembership =
      await getActiveWorkspaceMembership(currentUserId);

    if (!currentMembership) {
      return NextResponse.json(
        { error: "You do not belong to a workspace." },
        { status: 403 }
      );
    }

    // 2. Only OWNER and ADMIN can manage members.
    if (
      currentMembership.role !== "OWNER" &&
      currentMembership.role !== "ADMIN"
    ) {
      return NextResponse.json(
        { error: "You do not have permission to manage members." },
        { status: 403 }
      );
    }

    // 3. Find the target inside the active workspace.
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

    // 4. Prevent users from changing their own roles.
    if (targetMembership.userId === currentUserId) {
      return NextResponse.json(
        { error: "You cannot change your own role." },
        { status: 403 }
      );
    }

    // 5. Protect the workspace OWNER.
    if (targetMembership.role === "OWNER") {
      return NextResponse.json(
        { error: "The workspace owner's role cannot be changed." },
        { status: 403 }
      );
    }

    // 6. ADMIN can only manage MEMBER accounts.
    if (
      currentMembership.role === "ADMIN" &&
      targetMembership.role !== "MEMBER"
    ) {
      return NextResponse.json(
        { error: "Admins can only manage MEMBER accounts." },
        { status: 403 }
      );
    }

    // 7. ADMIN cannot promote members to ADMIN.
    if (
      currentMembership.role === "ADMIN" &&
      newRole === "ADMIN"
    ) {
      return NextResponse.json(
        { error: "Admins cannot promote members to ADMIN." },
        { status: 403 }
      );
    }

    // 8. Update only a membership belonging to the active workspace.
    const updateResult =
      await prisma.workspaceMember.updateMany({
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
      return NextResponse.json(
        { error: "Workspace member could not be updated. Please try again." },
        { status: 409 }
      );
    }

    const updatedMembership =
      await prisma.workspaceMember.findFirst({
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

    if (!updatedMembership) {
      return NextResponse.json(
        { error: "Updated workspace member could not be found." },
        { status: 404 }
      );
    }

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

// DELETE: Remove a member from the active workspace.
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

    // 3. Get the user's currently selected workspace.
    const currentMembership =
      await getActiveWorkspaceMembership(currentUserId);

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

    // 5. Find the target in the active workspace.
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

    // 9. Delete only the target membership in the active workspace.
    const deleteResult =
      await prisma.workspaceMember.deleteMany({
        where: {
          id: targetMembership.id,
          workspaceId: currentMembership.workspaceId,
          role: targetMembership.role,
        },
      });

    if (deleteResult.count === 0) {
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
