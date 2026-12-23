
import { NextResponse } from "next/server";
import { connection } from "next/server";

import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { getActiveWorkspaceMembership } from "@/lib/workspace";

// GET: Retrieve all members of the active workspace.
export async function GET() {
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

    // 2. Validate the user ID.
    const userId = Number(session.user.id);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return NextResponse.json(
        { error: "Invalid user session." },
        { status: 401 }
      );
    }

    // 3. Retrieve the active workspace membership.
    const membership =
      await getActiveWorkspaceMembership(userId);

    if (!membership) {
      return NextResponse.json(
        { error: "You do not belong to a workspace." },
        { status: 403 }
      );
    }

    // 4. Retrieve members of the active workspace only.
    const members = await prisma.workspaceMember.findMany({
      where: {
        workspaceId: membership.workspaceId,
      },
      orderBy: {
        joinedAt: "asc",
      },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
          },
        },
      },
    });

    // 5. Return the existing response structure.
    return NextResponse.json({
      currentUser: {
        userId,
        role: membership.role,
      },

      members: members.map((member) => ({
        id: member.id,
        userId: member.user.id,
        name: member.user.name,
        email: member.user.email,
        role: member.role,
        joinedAt: member.joinedAt,
      })),
    });
  } catch (error) {
    console.error("Failed to retrieve workspace members:", error);

    return NextResponse.json(
      { error: "Unable to retrieve workspace members." },
      { status: 500 }
    );
  }
}
