
import type { Prisma } from "@/app/generated/prisma/client";
import type { ActivityAction } from "@/app/generated/prisma/client";

type CreateActivityInput = {
  workspaceId: number;
  actorId: number;
  actorName: string;
  actorEmail: string;
  action: ActivityAction;
  description: string;
  metadata?: Prisma.InputJsonValue;
};

/**
 * Save an activity record using the current Prisma transaction.
 *
 * Call this function inside the same transaction as the
 * operation that generated the activity.
 */
export async function createActivity(
  tx: Prisma.TransactionClient,
  input: CreateActivityInput
) {
  return tx.workspaceActivity.create({
    data: {
      workspaceId: input.workspaceId,
      actorId: input.actorId,
      actorName: input.actorName,
      actorEmail: input.actorEmail,
      action: input.action,
      description: input.description,
      ...(input.metadata !== undefined
        ? { metadata: input.metadata }
        : {}),
    },
  });
}
