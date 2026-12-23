
import { NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";

import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { getActiveWorkspaceMembership } from "@/lib/workspace";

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

// POST: Create a secure workspace invitation.
export async function POST(request: Request) {
  try {
    // 1. Check authentication.
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 }
      );
    }

    // 2. Validate the logged-in user's ID.
    const userId = Number(session.user.id);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return NextResponse.json(
        { error: "Invalid user session." },
        { status: 401 }
      );
    }

    // 3. Read and validate the request body.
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

    // 4. Validate the email address.
    if (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return NextResponse.json(
        { error: "Please provide a valid email address." },
        { status: 400 }
      );
    }

    // 5. Validate the requested role.
    if (
      requestedRole !== "ADMIN" &&
      requestedRole !== "MEMBER"
    ) {
      return NextResponse.json(
        { error: "Only ADMIN and MEMBER invitations are allowed." },
        { status: 400 }
      );
    }

    // 6. Get the inviter's currently selected workspace.
    const membership =
      await getActiveWorkspaceMembership(userId);

    if (!membership) {
      return NextResponse.json(
        { error: "You do not belong to a workspace." },
        { status: 403 }
      );
    }

    // 7. Only OWNER and ADMIN can invite members.
    if (
      membership.role !== "OWNER" &&
      membership.role !== "ADMIN"
    ) {
      return NextResponse.json(
        { error: "You do not have permission to invite members." },
        { status: 403 }
      );
    }

    // 8. ADMINs can invite MEMBERs only.
    if (
      membership.role === "ADMIN" &&
      requestedRole !== "MEMBER"
    ) {
      return NextResponse.json(
        { error: "Admins can only invite members with the MEMBER role." },
        { status: 403 }
      );
    }

    // 9. Prevent inviting someone already in this workspace.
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

    // 10. Check for an existing pending invitation.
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

      // Mark an expired invitation before creating a replacement.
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

    // 11. Generate a cryptographically secure invitation token.
    const token = randomBytes(32).toString("hex");

    // Store only the SHA-256 hash, never the original token.
    const tokenHash = createHash("sha256")
      .update(token)
      .digest("hex");

    // 12. Calculate the expiration date.
    const expiresAt = new Date(
      now.getTime() +
        INVITATION_VALIDITY_DAYS * 24 * 60 * 60 * 1000
    );

    // 13. Save the invitation in the active workspace.
    const invitation = await prisma.workspaceInvitation.create({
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

    // 14. Return the invitation link to the authorized inviter.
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
