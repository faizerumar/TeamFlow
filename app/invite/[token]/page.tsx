
"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

type Invitation = {
  email: string;
  role: string;
  workspace: string;
  invitedBy: string;
  expiresAt: string;
};

function InvitationPageContent() {
  const params = useParams<{ token: string }>();
  const router = useRouter();

  const token = params.token;

  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [loading, setLoading] = useState(() => Boolean(token));
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const invitationPath = `/invite/${encodeURIComponent(token)}`;
  const registerUrl = `/register?inviteToken=${encodeURIComponent(token)}`;
  const loginUrl = `/login?callbackUrl=${encodeURIComponent(invitationPath)}`;

  const displayError = error || (!token ? "Invalid invitation link." : "");

  useEffect(() => {
    let cancelled = false;

    async function loadInvitation() {
      try {
        const response = await fetch(
          `/api/workspace/invitations/${encodeURIComponent(token)}`,
          { cache: "no-store" }
        );

        const data: unknown = await response.json();

        if (!response.ok) {
          const errorMessage =
            typeof data === "object" &&
            data !== null &&
            "error" in data &&
            typeof data.error === "string"
              ? data.error
              : "Unable to load this invitation.";

          throw new Error(errorMessage);
        }

        if (
          typeof data !== "object" ||
          data === null ||
          !("invitation" in data) ||
          typeof data.invitation !== "object" ||
          data.invitation === null
        ) {
          throw new Error("Invalid invitation response.");
        }

        const details = data.invitation as Invitation;

        if (!cancelled) {
          setInvitation(details);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load this invitation."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    if (token) {
      loadInvitation();
    }

    return () => {
      cancelled = true;
    };
  }, [token]);

  async function handleAcceptInvitation() {
    setError("");
    setMessage("");
    setAccepting(true);

    try {
      const response = await fetch(
        `/api/workspace/invitations/${encodeURIComponent(token)}`,
        {
          method: "POST",
        }
      );

      const data: unknown = await response.json();

      if (response.status === 401) {
        router.push(loginUrl);
        return;
      }

      if (!response.ok) {
        const errorMessage =
          typeof data === "object" &&
          data !== null &&
          "error" in data &&
          typeof data.error === "string"
            ? data.error
            : "Unable to accept this invitation.";

        throw new Error(errorMessage);
      }

      setMessage("Invitation accepted successfully!");

      router.replace("/lesson2");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setAccepting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-12 text-white">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-8 shadow-2xl">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-2xl font-bold">
            T
          </div>

          <h1 className="text-3xl font-bold tracking-tight">
            TeamFlow Invitation
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            You&apos;ve been invited to collaborate on TeamFlow.
          </p>
        </div>

        {loading ? (
          <div className="py-8 text-center text-slate-400">
            Checking your invitation...
          </div>
        ) : displayError && !invitation ? (
          <div
            role="alert"
            className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300"
          >
            {displayError}
          </div>
        ) : invitation ? (
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-700 bg-slate-800/70 p-5">
              <p className="text-sm text-slate-400">Workspace</p>

              <h2 className="mt-1 text-2xl font-semibold text-white">
                {invitation.workspace}
              </h2>

              <div className="mt-5 space-y-3 text-sm">
                <div>
                  <span className="text-slate-400">Invited by: </span>
                  <span className="font-medium text-white">
                    {invitation.invitedBy}
                  </span>
                </div>

                <div>
                  <span className="text-slate-400">Invited email: </span>
                  <span className="font-medium text-white">
                    {invitation.email}
                  </span>
                </div>

                <div>
                  <span className="text-slate-400">Assigned role: </span>
                  <span className="font-medium text-blue-400">
                    {invitation.role}
                  </span>
                </div>

                <div>
                  <span className="text-slate-400">Expires: </span>
                  <span className="font-medium text-white">
                    {new Date(invitation.expiresAt).toLocaleString()}
                  </span>
                </div>
              </div>
            </div>

            <p className="text-center text-sm text-slate-400">
              To join this workspace, use the email address shown above.
            </p>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300"
              >
                {error}
              </div>
            )}

            {message && (
              <div className="rounded-lg border border-green-700 bg-green-950/40 p-3 text-sm text-green-300">
                {message}
              </div>
            )}

            <div className="space-y-3">
              <Link
                href={registerUrl}
                className="block w-full rounded-lg bg-blue-600 px-4 py-3 text-center font-semibold text-white transition hover:bg-blue-500"
              >
                Create Account & Join
              </Link>

              <button
                type="button"
                onClick={handleAcceptInvitation}
                disabled={accepting}
                className="w-full rounded-lg border border-slate-600 px-4 py-3 font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {accepting
                  ? "Accepting Invitation..."
                  : "Already Have an Account? Sign In & Join"}
              </button>
            </div>
          </div>
        ) : null}

        <p className="mt-6 text-center text-xs text-slate-500">
          Secure workspace access powered by TeamFlow.
        </p>
      </div>
    </main>
  );
}

export default function InvitationPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 text-white">
          <div className="text-center text-slate-400">
            Loading invitation page...
          </div>
        </main>
      }
    >
      <InvitationPageContent />
    </Suspense>
  );
}
