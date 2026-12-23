
import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import bcrypt from "bcryptjs";

import prisma from "@/lib/prisma";

class RegistrationError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "RegistrationError";
    this.status = status;
  }
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function POST(request: Request) {
  try {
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
      Array.isArray(body)
    ) {
      return NextResponse.json(
        { error: "Invalid registration details." },
        { status: 400 }
      );
    }

    const data = body as Record<string, unknown>;

    const name =
      typeof data.name === "string" ? data.name.trim() : "";

    const email =
      typeof data.email === "string"
        ? data.email.trim().toLowerCase()
        : "";

    const password =
      typeof data.password === "string" ? data.password : "";

    const inviteToken =
      typeof data.inviteToken === "string"
        ? data.inviteToken.trim().toLowerCase()
        : "";

    if (name.length < 2 || name.length > 80) {
      return NextResponse.json(
        { error: "Name must contain between 2 and 80 characters." },
        { status: 400 }
      );
    }

    if (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
      return NextResponse.json(
        { error: "Please provide a valid email address." },
        { status: 400 }
      );
    }

    if (password.length < 8 || password.length > 72) {
      return NextResponse.json(
        {
          error: "Password must contain between 8 and 72 characters.",
        },
        { status: 400 }
      );
    }

    if (
      inviteToken !== "" &&
      !/^[a-f0-9]{64}$/.test(inviteToken)
    ) {
      return NextResponse.json(
        { error: "Invalid invitation link." },
        { status: 400 }
      );
    }

    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      return NextResponse.json(
        {
          error:
            "An account with this email address already exists. Please log in instead.",
        },
        { status: 409 }
      );
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await prisma.$transaction(async (tx) => {
      // INVITATION REGISTRATION
      if (inviteToken) {
        const tokenHash = hashToken(inviteToken);

        const invitation =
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

        if (!invitation) {
          throw new RegistrationError(
            "Invitation not found.",
            404
          );
        }

        if (invitation.status !== "PENDING") {
          throw new RegistrationError(
            "This invitation is no longer available.",
            410
          );
        }

        const now = new Date();

        if (invitation.expiresAt <= now) {
          await tx.workspaceInvitation.updateMany({
            where: {
              id: invitation.id,
              status: "PENDING",
            },
            data: {
              status: "EXPIRED",
            },
          });

          throw new RegistrationError(
            "This invitation has expired.",
            410
          );
        }

        if (invitation.email.toLowerCase() !== email) {
          throw new RegistrationError(
            "Please register using the email address this invitation was sent to.",
            403
          );
        }

        const user = await tx.user.create({
          data: {
            name,
            email,
            passwordHash,
            activeWorkspaceId: invitation.workspaceId,
          },
          select: {
            id: true,
            name: true,
            email: true,
            createdAt: true,
          },
        });

        const updatedInvitation =
          await tx.workspaceInvitation.updateMany({
            where: {
              id: invitation.id,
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
          throw new RegistrationError(
            "This invitation is no longer available.",
            409
          );
        }

        const membership = await tx.workspaceMember.create({
          data: {
            userId: user.id,
            workspaceId: invitation.workspaceId,
            role: invitation.role,
          },
        });

        return {
          user,
          workspace: invitation.workspace,
          role: membership.role,
          invited: true,
        };
      }

      // NORMAL REGISTRATION
      const user = await tx.user.create({
        data: {
          name,
          email,
          passwordHash,
        },
        select: {
          id: true,
          name: true,
          email: true,
          createdAt: true,
        },
      });

      const workspace = await tx.workspace.create({
        data: {
          name: `${name}'s Workspace`,
          createdById: user.id,
        },
        select: {
          id: true,
          name: true,
        },
      });

      await tx.workspaceMember.create({
        data: {
          userId: user.id,
          workspaceId: workspace.id,
          role: "OWNER",
        },
      });

      await tx.user.update({
        where: { id: user.id },
        data: {
          activeWorkspaceId: workspace.id,
        },
      });

      return {
        user,
        workspace,
        role: "OWNER" as const,
        invited: false,
      };
    });

    return NextResponse.json(
      {
        message: result.invited
          ? "Account created and invitation accepted successfully."
          : "Account and workspace created successfully.",
        user: result.user,
        workspace: result.workspace,
        role: result.role,
        invited: result.invited,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof RegistrationError) {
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
        {
          error: "An account with this email address already exists.",
        },
        { status: 409 }
      );
    }

    console.error("Registration failed:", error);

    return NextResponse.json(
      { error: "Unable to create your account." },
      { status: 500 }
    );
  }
}
