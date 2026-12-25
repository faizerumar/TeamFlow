
import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";

import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { getActiveWorkspaceMembership } from "@/lib/workspace";

const PAGE_SIZE = 20;

export async function GET(request: NextRequest) {
  await connection();

  try {
    // 1. Verify that the user is authenticated.
    const session = await auth();

    if (!session?.user?.id) {
      return NextResponse.json(
        { error: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    const userId = Number(session.user.id);

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      return NextResponse.json(
        { error: "Invalid user account." },
        { status: 400 }
      );
    }

    // 2. Find the user's active workspace membership.
    const membership = await getActiveWorkspaceMembership(userId);

    if (!membership) {
      return NextResponse.json(
        { error: "You do not belong to a workspace." },
        { status: 403 }
      );
    }

    // 3. Read and validate the requested page.
    const pageParam = request.nextUrl.searchParams.get("page");
    const page = pageParam === null ? 1 : Number(pageParam);

    if (
      !Number.isSafeInteger(page) ||
      page < 1
    ) {
      return NextResponse.json(
        { error: "Page must be a positive integer." },
        { status: 400 }
      );
    }

    const skip = (page - 1) * PAGE_SIZE;

    if (!Number.isSafeInteger(skip)) {
      return NextResponse.json(
        { error: "Requested page is too large." },
        { status: 400 }
      );
    }

    // 4. Retrieve activities and total count together.
    const [activities, total] = await Promise.all([
      prisma.workspaceActivity.findMany({
        where: {
          workspaceId: membership.workspaceId,
        },
        orderBy: [
          { createdAt: "desc" },
          { id: "desc" },
        ],
        skip,
        take: PAGE_SIZE,
        select: {
          id: true,
          actorId: true,
          actorName: true,
          actorEmail: true,
          action: true,
          description: true,
          metadata: true,
          createdAt: true,
        },
      }),

      prisma.workspaceActivity.count({
        where: {
          workspaceId: membership.workspaceId,
        },
      }),
    ]);

    const totalPages = Math.ceil(total / PAGE_SIZE);

    // 5. Return the activities and pagination information.
    return NextResponse.json({
      activities,
      pagination: {
        page,
        pageSize: PAGE_SIZE,
        total,
        totalPages,
        hasMore: page < totalPages,
      },
    });
  } catch (error) {
    console.error("Workspace activity feed error:", error);

    return NextResponse.json(
      { error: "Failed to load workspace activities." },
      { status: 500 }
    );
  }
}
