import prisma from "@/lib/prisma";

export async function getActiveWorkspaceMembership(userId: number) {
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      activeWorkspaceId: true,
    },
  });

  if (!user) {
    return null;
  }

  // First, check whether the currently selected workspace
  // is still a valid membership.
  if (user.activeWorkspaceId !== null) {
    const activeMembership =
      await prisma.workspaceMember.findUnique({
        where: {
          userId_workspaceId: {
            userId,
            workspaceId: user.activeWorkspaceId,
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

    if (activeMembership) {
      return {
        workspaceId: activeMembership.workspaceId,
        workspaceName: activeMembership.workspace.name,
        role: activeMembership.role,
        membershipId: activeMembership.id,
      };
    }
  }

  // No valid active workspace exists.
  // Select the user's oldest workspace membership.
  const defaultMembership =
    await prisma.workspaceMember.findFirst({
      where: { userId },
      orderBy: [
        { joinedAt: "asc" },
        { id: "asc" },
      ],
      include: {
        workspace: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

  if (!defaultMembership) {
    // The user has no workspace memberships.
    await prisma.user.updateMany({
      where: {
        id: userId,
        activeWorkspaceId: { not: null },
      },
      data: {
        activeWorkspaceId: null,
      },
    });

    return null;
  }

  // Save the default workspace as active.
  await prisma.user.update({
    where: { id: userId },
    data: {
      activeWorkspaceId: defaultMembership.workspaceId,
    },
  });

  return {
    workspaceId: defaultMembership.workspaceId,
    workspaceName: defaultMembership.workspace.name,
    role: defaultMembership.role,
    membershipId: defaultMembership.id,
  };
}