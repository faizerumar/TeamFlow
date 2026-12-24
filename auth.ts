
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";

import prisma from "@/lib/prisma";
import { getActiveWorkspaceMembership } from "@/lib/workspace";

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  
  session: { strategy: "jwt" },

  pages: {
    signIn: "/login",
  },

  providers: [
    Credentials({
      name: "Email and Password",

      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },

      async authorize(credentials) {
        const email =
          typeof credentials?.email === "string"
            ? credentials.email.trim().toLowerCase()
            : "";

        const password =
          typeof credentials?.password === "string"
            ? credentials.password
            : "";

        if (!email || !password) return null;

        const user = await prisma.user.findUnique({
          where: { email },
        });

        if (!user) return null;

        const passwordMatches = await bcrypt.compare(
          password,
          user.passwordHash
        );

        if (!passwordMatches) return null;

        return {
          id: String(user.id),
          name: user.name,
          email: user.email,
        };
      },
    }),
  ],

  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
      }

      return token;
    },

    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;

        const userId = Number(token.sub);

        if (Number.isSafeInteger(userId) && userId > 0) {
          const membership =
            await getActiveWorkspaceMembership(userId);

          session.user.activeWorkspaceId =
            membership?.workspaceId ?? null;

          session.user.activeWorkspaceName =
            membership?.workspaceName ?? null;
        } else {
          session.user.activeWorkspaceId = null;
          session.user.activeWorkspaceName = null;
        }
      }

      return session;
    },
  },
});
