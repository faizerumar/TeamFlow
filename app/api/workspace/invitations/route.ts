
import { NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";

import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { getActiveWorkspaceMembership } from "@/lib/workspace";
import { createActivity } from "@/lib/activity";

// Invitations remain valid for seven days.
const INVITATION_VALIDITY_DAYS = 7;

// Validate that an unknown value is a plain object.
function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

// GET: Retrieve invitations belonging to the active workspace.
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

    if (
      membership.role !== "OWNER" &&
      membership.role !== "ADMIN"
    ) {
      return NextResponse.json(
        { error: "You do not have permission to view invitations." },
        { status: 403 }
      );
    }

    const now = new Date();

    await prisma.workspaceInvitation.updateMany({
      where: {
        workspaceId: membership.workspaceId,
        status: "PENDING",
        expiresAt: {
          lte: now,
        },
      },
      data: {
        status: "EXPIRED",
      },
    });

    const invitations =
      await prisma.workspaceInvitation.findMany({
        where: {
          workspaceId: membership.workspaceId,
        },
        orderBy: {
          createdAt: "desc",
        },
        select: {
          id: true,
          email: true,
          role: true,
          status: true,
          expiresAt: true,
          createdAt: true,
          invitedBy: {
            select: {
              name: true,
            },
          },
        },
      });

    return NextResponse.json({
      invitations,
    });
  } catch (error) {
    console.error("Failed to retrieve workspace invitations:", error);

    return NextResponse.json(
      { error: "Unable to retrieve workspace invitations." },
      { status: 500 }
    );
  }
}

// POST: Create a secure workspace invitation.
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

    let body: unknown;

    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Invalid request body." },
        { status: 400 }
      );
    }

    if (!isRecord(body)) {
      return NextResponse.json(
        { error: "Invalid invitation details." },
        { status: 400 }
      );
    }

    const email =
      typeof body.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    const requestedRole =
      typeof body.role === "string"
        ? body.role.trim().toUpperCase()
        : "MEMBER";

    if (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return NextResponse.json(
        { error: "Please provide a valid email address." },
        { status: 400 }
      );
    }

    if (
      requestedRole !== "ADMIN" &&
      requestedRole !== "MEMBER"
    ) {
      return NextResponse.json(
        { error: "Only ADMIN and MEMBER invitations are allowed." },
        { status: 400 }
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

    if (
      membership.role !== "OWNER" &&
      membership.role !== "ADMIN"
    ) {
      return NextResponse.json(
        { error: "You do not have permission to invite members." },
        { status: 403 }
      );
    }

    if (
      membership.role === "ADMIN" &&
      requestedRole !== "MEMBER"
    ) {
      return NextResponse.json(
        { error: "Admins can only invite members with the MEMBER role." },
        { status: 403 }
      );
    }

    const existingMember = await prisma.workspaceMember.findFirst({
      where: {
        workspaceId: membership.workspaceId,
        user: { email },
      },
      select: { id: true },
    });

    if (existingMember) {
      return NextResponse.json(
        { error: "This person is already a workspace member." },
        { status: 409 }
      );
    }

    const existingInvitation =
      await prisma.workspaceInvitation.findFirst({
        where: {
          workspaceId: membership.workspaceId,
          email,
          status: "PENDING",
        },
        orderBy: { createdAt: "desc" },
      });

    const now = new Date();

    if (existingInvitation) {
      if (existingInvitation.expiresAt > now) {
        return NextResponse.json(
          { error: "A pending invitation already exists for this email." },
          { status: 409 }
        );
      }

      await prisma.workspaceInvitation.updateMany({
        where: {
          id: existingInvitation.id,
          workspaceId: membership.workspaceId,
          status: "PENDING",
        },
        data: {
          status: "EXPIRED",
        },
      });
    }

    const token = randomBytes(32).toString("hex");

    const tokenHash = createHash("sha256")
      .update(token)
      .digest("hex");

    const expiresAt = new Date(
      now.getTime() +
        INVITATION_VALIDITY_DAYS * 24 * 60 * 60 * 1000
    );

    // Create the invitation and activity together.
    const invitation = await prisma.$transaction(async (tx) => {
      const createdInvitation =
        await tx.workspaceInvitation.create({
          data: {
            email,
            workspaceId: membership.workspaceId,
            invitedById: userId,
            role: requestedRole,
            status: "PENDING",
            tokenHash,
            expiresAt,
          },
          select: {
            id: true,
            email: true,
            role: true,
            status: true,
            expiresAt: true,
            createdAt: true,
          },
        });

      await createActivity(tx, {
        workspaceId: membership.workspaceId,
        actorId: userId,
        actorName: session.user.name ?? "Workspace member",
        actorEmail: session.user.email ?? "",
        action: "INVITATION_CREATED",
        description: `An invitation was created for ${email} with the ${requestedRole} role.`,
        metadata: {
          invitationId: createdInvitation.id,
          invitedEmail: email,
          invitedRole: requestedRole,
          expiresAt: expiresAt.toISOString(),
        },
      });

      return createdInvitation;
    });

    return NextResponse.json(
      {
        message: "Workspace invitation created successfully.",
        invitation,
        invitationPath: `/invite/${token}`,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Failed to create workspace invitation:", error);

    return NextResponse.json(
      { error: "Unable to create workspace invitation." },
      { status: 500 }
    );
  }
}
