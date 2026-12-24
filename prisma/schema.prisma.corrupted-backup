
import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      activeWorkspaceId: number | null;
      activeWorkspaceName: string | null;
    } & DefaultSession["user"];
  }
}
