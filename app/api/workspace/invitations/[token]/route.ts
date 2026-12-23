
import { NextResponse } from "next/server";
import { createHash } from "node:crypto";

import { auth } from "@/auth";
import prisma from "@/lib/prisma";

type RouteContext = {
  params: Promise<{
    token: string;
  }>;
};

class InvitationError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "InvitationError";
    this.status = status;
  }
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

async function getToken(context: RouteContext): Promise<string | null> {
  const { token } = await context.params;

  if (!/^[a-f0-9]{64}$/i.test(token)) {
    return null;
  }

  return token;
}

// GET: Preview and validate an invitation.
export async function GET(
  request: Request,
  context: RouteContext
) {
  try {
    const token = await getToken(context);

    if (!token) {
      return NextResponse.json(
        { error: "Invalid invitation link." },
        { status: 400 }
      );
    }

    const invitation = await prisma.workspaceInvitation.findUnique({
      where: {
        tokenHash: hashToken(token),
      },
      include: {
        workspace: {
          select: {
            id: true,
            name: true,
          },
        },
        invitedBy: {
          select: {
            name: true,
          },
        },
      },
    });

    if (!invitation) {
      return NextResponse.json(
        { error: "Invitation not found." },
        { status: 404 }
      );
    }

    if (invitation.status !== "PENDING") {
      return NextResponse.json(
        { error: "This invitation is no longer available." },
        { status: 410 }
      );
    }

    if (invitation.expiresAt <= new Date()) {
      await prisma.workspaceInvitation.updateMany({
        where: {
          id: invitation.id,
          status: "PENDING",
        },
        data: {
          status: "EXPIRED",
        },
      });

      return NextResponse.json(
        { error: "This invitation has expired." },
        { status: 410 }
      );
    }

    return NextResponse.json({
      invitation: {
        email: invitation.email,
        role: invitation.role,
        workspace: invitation.workspace.name,
        invitedBy: invitation.invitedBy.name,
        expiresAt: invitation.expiresAt,
      },
    });
  } catch (error) {
    console.error("Invitation preview error:", error);

    return NextResponse.json(
      { error: "Unable to check this invitation." },
      { status: 500 }
    );
  }
}

// POST: Accept an invitation.
export async function POST(
  request: Request,
  context: RouteContext
) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Please log in before accepting this invitation." },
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

    const token = await getToken(context);

    if (!token) {
      return NextResponse.json(
        { error: "Invalid invitation link." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        email: true,
      },
    });

    if (!user) {
      return NextResponse.json(
        { error: "User account not found." },
        { status: 401 }
      );
    }

    const tokenHash = hashToken(token);

    const invitation = await prisma.workspaceInvitation.findUnique({
      where: { tokenHash },
    });

    if (!invitation) {
      return NextResponse.json(
        { error: "Invitation not found." },
        { status: 404 }
      );
    }

    if (user.email.toLowerCase() !== invitation.email.toLowerCase()) {
      return NextResponse.json(
        {
          error:
            "Please log in with the email address this invitation was sent to.",
        },
        { status: 403 }
      );
    }

    if (invitation.status !== "PENDING") {
      return NextResponse.json(
        { error: "This invitation is no longer available." },
        { status: 410 }
      );
    }

    if (invitation.expiresAt <= new Date()) {
      await prisma.workspaceInvitation.updateMany({
        where: {
          id: invitation.id,
          status: "PENDING",
        },
        data: {
          status: "EXPIRED",
        },
      });

      return NextResponse.json(
        { error: "This invitation has expired." },
        { status: 410 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const currentInvitation =
        await tx.workspaceInvitation.findUnique({
          where: { tokenHash },
          include: {
            workspace: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        });

      if (!currentInvitation) {
        throw new InvitationError("Invitation not found.", 404);
      }

      if (currentInvitation.status !== "PENDING") {
        throw new InvitationError(
          "This invitation has already been used or revoked.",
          410
        );
      }

      const now = new Date();

      if (currentInvitation.expiresAt <= now) {
        throw new InvitationError(
          "This invitation has expired.",
          410
        );
      }

      const existingMembership =
        await tx.workspaceMember.findFirst({
          where: {
            userId,
            workspaceId: currentInvitation.workspaceId,
          },
        });

      if (existingMembership) {
        throw new InvitationError(
          "You are already a member of this workspace.",
          409
        );
      }

      const updatedInvitation =
        await tx.workspaceInvitation.updateMany({
          where: {
            id: currentInvitation.id,
            status: "PENDING",
            expiresAt: {
              gt: now,
            },
          },
          data: {
            status: "ACCEPTED",
          },
        });

      if (updatedInvitation.count !== 1) {
        throw new InvitationError(
          "This invitation is no longer available.",
          409
        );
      }

      const membership = await tx.workspaceMember.create({
        data: {
          userId,
          workspaceId: currentInvitation.workspaceId,
          role: currentInvitation.role,
        },
      });

      // Select the invited workspace only if the user
      // does not already have an active workspace.
      await tx.user.updateMany({
        where: {
          id: userId,
          activeWorkspaceId: null,
        },
        data: {
          activeWorkspaceId: currentInvitation.workspaceId,
        },
      });

      return {
        workspace: currentInvitation.workspace,
        role: membership.role,
      };
    });

    return NextResponse.json({
      message: "Invitation accepted successfully.",
      workspace: result.workspace.name,
      role: result.role,
    });
  } catch (error) {
    if (error instanceof InvitationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }

    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "You are already a member of this workspace." },
        { status: 409 }
      );
    }

    console.error("Invitation acceptance error:", error);

    return NextResponse.json(
      { error: "Unable to accept this invitation." },
      { status: 500 }
    );
  }
}
