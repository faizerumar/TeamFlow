
"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";

type WorkspaceRole = "OWNER" | "ADMIN" | "MEMBER";

type WorkspaceInfo = {
  id: number;
  name: string;
  role: WorkspaceRole;
  joinedAt: string;
  isActive: boolean;
};

type WorkspaceMember = {
  id: number;
  userId: number;
  name: string;
  email: string;
  role: WorkspaceRole;
  joinedAt: string;
};

type WorkspaceResponse = {
  activeWorkspaceId: number | null;
  activeWorkspaceName: string | null;
  workspaces: WorkspaceInfo[];
};

type MembersResponse = {
  currentUser: {
    userId: number;
    role: WorkspaceRole;
  };
  members: WorkspaceMember[];
};

type WorkspaceInvitation = {
  id: number;
  email: string;
  role: "ADMIN" | "MEMBER";
  status: "PENDING" | "ACCEPTED" | "REVOKED" | "EXPIRED";
  expiresAt: string;
  createdAt: string;
  invitedBy: {
    name: string | null;
  };
};

type InvitationsResponse = {
  invitations: WorkspaceInvitation[];
};

export default function WorkspaceManagementClient() {
  const [workspaceName, setWorkspaceName] = useState("");
  const [workspaceId, setWorkspaceId] = useState<number | null>(null);
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  const [currentUserRole, setCurrentUserRole] =
    useState<WorkspaceRole | null>(null);

  const [members, setMembers] = useState<WorkspaceMember[]>([]);

  const [invitations, setInvitations] = useState<WorkspaceInvitation[]>([]);
const [invitationActionLoading, setInvitationActionLoading] =
  useState<number | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [invitationEmail, setInvitationEmail] = useState("");
  const [invitationRole, setInvitationRole] =
    useState<"ADMIN" | "MEMBER">("MEMBER");
  const [invitationLink, setInvitationLink] = useState("");
  const [invitationLoading, setInvitationLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const [memberActionLoading, setMemberActionLoading] =
    useState<number | null>(null);


  const loadWorkspaceData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [workspaceResponse, membersResponse] = await Promise.all([
        fetch("/api/workspace"),
        fetch("/api/workspace/members"),
      ]);

      const workspaceData: WorkspaceResponse | { error?: string } =
        await workspaceResponse.json();

      const membersData: MembersResponse | { error?: string } =
        await membersResponse.json();

      if (!workspaceResponse.ok) {
        throw new Error(
          "error" in workspaceData
            ? workspaceData.error || "Unable to load workspace."
            : "Unable to load workspace."
        );
      }

      if (!membersResponse.ok) {
        throw new Error(
          "error" in membersData
            ? membersData.error || "Unable to load members."
            : "Unable to load members."
        );
      }

      if (!("workspaces" in workspaceData)) {
        throw new Error("Invalid workspace response.");
      }

      if (!("members" in membersData)) {
        throw new Error("Invalid members response.");
      }

      setWorkspaceName(workspaceData.activeWorkspaceName || "");
      setWorkspaceId(workspaceData.activeWorkspaceId);
      setMembers(membersData.members);
      setCurrentUserId(membersData.currentUser.userId);
      setCurrentUserRole(membersData.currentUser.role);

      // Only owners and admins can view invitation history.
      if (
        membersData.currentUser.role === "OWNER" ||
        membersData.currentUser.role === "ADMIN"
      ) {
        const invitationsResponse = await fetch(
          "/api/workspace/invitations"
        );

        const invitationsData: InvitationsResponse | { error?: string } =
          await invitationsResponse.json();

        if (!invitationsResponse.ok) {
          throw new Error(
            "error" in invitationsData
              ? invitationsData.error || "Unable to load invitations."
              : "Unable to load invitations."
          );
        }

        if (!("invitations" in invitationsData)) {
          throw new Error("Invalid invitations response.");
        }

        setInvitations(invitationsData.invitations);
      } else {
        setInvitations([]);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while loading workspace information."
      );
    } finally {
      setLoading(false);
    }
  }, []);


  useEffect(() => {
    void loadWorkspaceData();
  }, [loadWorkspaceData]);

  async function createInvitation(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setInvitationLoading(true);
    setError("");
    setSuccess("");
    setInvitationLink("");
    setCopied(false);

    try {
      const response = await fetch("/api/workspace/invitations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: invitationEmail.trim(),
          role: invitationRole,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to create invitation.");
      }

      if (!data.invitationPath) {
        throw new Error("The invitation link was not returned.");
      }

      setInvitationLink(
        `${window.location.origin}${data.invitationPath}`
      );

      setInvitationEmail("");
setSuccess("Invitation created successfully.");

await loadWorkspaceData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to create invitation."
      );
    } finally {
      setInvitationLoading(false);
    }
  }


  async function revokeInvitation(invitationId: number) {
    setInvitationActionLoading(invitationId);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/workspace/invitations/${invitationId}`,
        {
          method: "PATCH",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to revoke invitation.");
      }

      setSuccess("Invitation revoked successfully.");

      await loadWorkspaceData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to revoke invitation."
      );
    } finally {
      setInvitationActionLoading(null);
    }
  }


  async function copyInvitationLink() {
    try {
      await navigator.clipboard.writeText(invitationLink);
      setCopied(true);
    } catch {
      setError("Unable to copy the invitation link.");
    }
  }

  async function updateMemberRole(
    memberId: number,
    newRole: "ADMIN" | "MEMBER"
  ) {
    setMemberActionLoading(memberId);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/workspace/members/${memberId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ role: newRole }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to update member role.");
      }

      setSuccess("Member role updated successfully.");
      await loadWorkspaceData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to update member role."
      );
    } finally {
      setMemberActionLoading(null);
    }
  }

  async function removeMember(member: WorkspaceMember) {
    const confirmed = window.confirm(
      `Are you sure you want to remove ${member.name} from this workspace?`
    );

    if (!confirmed) return;

    setMemberActionLoading(member.id);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/workspace/members/${member.id}`,
        {
          method: "DELETE",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to remove member.");
      }

      setSuccess(`${member.name} was removed from the workspace.`);
      await loadWorkspaceData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to remove member."
      );
    } finally {
      setMemberActionLoading(null);
    }
  }

  const canInvite =
    currentUserRole === "OWNER" || currentUserRole === "ADMIN";

  const isOwner = currentUserRole === "OWNER";

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[var(--background)] text-[var(--foreground)]">
        <p className="text-sm text-[var(--muted)]">
          Loading workspace management...
        </p>
      </main>
    );
  }

  if (error && !workspaceName) {
    return (
      <main className="min-h-screen bg-[var(--background)] p-6 text-[var(--foreground)]">
        <div className="mx-auto max-w-5xl">
          <p className="mb-4 text-sm text-red-500">{error}</p>
          <button
            onClick={() => void loadWorkspaceData()}
            className="rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-medium text-white"
          >
            Try again
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[var(--background)] px-4 py-8 text-[var(--foreground)] sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">

        {/* PAGE HEADER */}

        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Link
              href="/lesson2"
              className="mb-3 inline-flex text-sm text-[var(--muted)] transition hover:text-[var(--primary)]"
            >
              ← Back to Dashboard
            </Link>

            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Workspace Management
            </h1>

            <p className="mt-2 text-sm text-[var(--muted)]">
              Manage your workspace, members, permissions and invitations.
            </p>
          </div>

          <button
            onClick={() => void loadWorkspaceData()}
            className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-medium transition hover:bg-[var(--surface-secondary)]"
          >
            Refresh
          </button>
        </div>

        {/* ALERTS */}

        {error && (
          <div className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-500">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-5 rounded-xl border border-green-500/30 bg-green-500/10 p-4 text-sm text-green-600">
            {success}
          </div>
        )}

        {/* WORKSPACE OVERVIEW */}

   <section
  id="members"
  className="mb-8 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm"
>
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-medium text-[var(--muted)]">
                ACTIVE WORKSPACE
              </p>

              <h2 className="mt-2 text-2xl font-bold">
                {workspaceName || "No active workspace"}
              </h2>

              <p className="mt-2 text-sm text-[var(--muted)]">
                Workspace ID: {workspaceId ?? "Not available"}
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              <div className="rounded-xl bg-[var(--surface-secondary)] px-5 py-3">
                <p className="text-xs text-[var(--muted)]">
                  Your role
                </p>
                <p className="mt-1 font-semibold">
                  {currentUserRole || "Unknown"}
                </p>
              </div>

              <div className="rounded-xl bg-[var(--surface-secondary)] px-5 py-3">
                <p className="text-xs text-[var(--muted)]">
                  Total members
                </p>
                <p className="mt-1 font-semibold">
                  {members.length}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* MEMBERS */}

        <section className="mb-8 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
          <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-bold">
                Workspace Members
              </h2>
              <p className="mt-1 text-sm text-[var(--muted)]">
                People who currently belong to this workspace.
              </p>
            </div>

            <span className="text-sm text-[var(--muted)]">
              {members.length} {members.length === 1 ? "member" : "members"}
            </span>
          </div>

          {members.length === 0 ? (
            <p className="rounded-xl bg-[var(--surface-secondary)] p-5 text-sm text-[var(--muted)]">
              No workspace members found.
            </p>
          ) : (
            <div className="space-y-3">
              {members.map((member) => {
                const isCurrentUser =
                  member.userId === currentUserId;

                const canManageMember =
                  (isOwner && member.role !== "OWNER" && !isCurrentUser) ||
                  (currentUserRole === "ADMIN" &&
                    member.role === "MEMBER" &&
                    !isCurrentUser);

                return (
                  <div
                    key={member.id}
                    className="flex flex-col gap-4 rounded-xl border border-[var(--border)] p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold">
                          {member.name}
                        </p>

                        {isCurrentUser && (
                          <span className="rounded-full bg-[var(--primary-soft)] px-2 py-1 text-xs font-medium text-[var(--primary-muted)]">
                            You
                          </span>
                        )}
                      </div>

                      <p className="mt-1 break-all text-sm text-[var(--muted)]">
                        {member.email}
                      </p>

                      <p className="mt-1 text-xs text-[var(--muted)]">
                        Joined{" "}
                        {new Date(member.joinedAt).toLocaleDateString()}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      {isOwner &&
                      member.role !== "OWNER" &&
                      !isCurrentUser ? (
                        <select
                          value={member.role}
                          disabled={memberActionLoading === member.id}
                          onChange={(event) =>
                            void updateMemberRole(
                              member.id,
                              event.target.value as "ADMIN" | "MEMBER"
                            )
                          }
                          className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)]"
                        >
                          <option value="MEMBER">Member</option>
                          <option value="ADMIN">Admin</option>
                        </select>
                      ) : (
                        <span className="rounded-lg bg-[var(--surface-secondary)] px-3 py-2 text-sm font-medium">
                          {member.role}
                        </span>
                      )}

                      {canManageMember && (
                        <button
                          disabled={memberActionLoading === member.id}
                          onClick={() => void removeMember(member)}
                          className="rounded-lg border border-red-500/30 px-3 py-2 text-sm font-medium text-red-500 transition hover:bg-red-500/10 disabled:opacity-50"
                        >
                          {memberActionLoading === member.id
                            ? "Please wait..."
                            : "Remove"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>


        {/* INVITATION HISTORY */}

        {(isOwner || currentUserRole === "ADMIN") && (
          <section
  id="invitations"
  className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm"
>
            <div className="mb-6">
              <h2 className="text-xl font-bold">
                Invitation History
              </h2>

              <p className="mt-1 text-sm text-[var(--muted)]">
                View pending, accepted, revoked, and expired invitations.
              </p>
            </div>

            {invitations.length === 0 ? (
              <p className="rounded-xl bg-[var(--surface-secondary)] p-4 text-sm text-[var(--muted)]">
                No invitations found for this workspace.
              </p>
            ) : (
              <div className="space-y-3">
                {invitations.map((invitation) => (
                  <div
                    key={invitation.id}
                    className="flex flex-col gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="break-all font-semibold">
                        {invitation.email}
                      </p>

                      <p className="text-sm text-[var(--muted)]">
                        Role: {invitation.role}
                      </p>

                      <p className="text-sm text-[var(--muted)]">
                        Invited by: {invitation.invitedBy.name || "Unknown"}
                      </p>

                      <p className="text-xs text-[var(--muted)]">
                        Created:{" "}
                        {new Date(invitation.createdAt).toLocaleString()}
                      </p>

                      <p className="text-xs text-[var(--muted)]">
                        Expires:{" "}
                        {new Date(invitation.expiresAt).toLocaleString()}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-3">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${
                          invitation.status === "PENDING"
                            ? "bg-amber-500/10 text-amber-500"
                            : invitation.status === "ACCEPTED"
                              ? "bg-emerald-500/10 text-emerald-500"
                              : invitation.status === "REVOKED"
                                ? "bg-red-500/10 text-red-500"
                                : "bg-[var(--border)] text-[var(--muted)]"
                        }`}
                      >
                        {invitation.status}
                      </span>

                      {isOwner && invitation.status === "PENDING" && (
                        <button
                          type="button"
                          onClick={() =>
                            void revokeInvitation(invitation.id)
                          }
                          disabled={
                            invitationActionLoading !== null
                          }
                          className="rounded-lg border border-red-500/40 px-3 py-2 text-sm font-semibold text-red-500 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {invitationActionLoading === invitation.id
                            ? "Revoking..."
                            : "Revoke"}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}


        {/* INVITATIONS */}

        <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
          <div className="mb-6">
            <h2 className="text-xl font-bold">
              Invite New Members
            </h2>

            <p className="mt-1 text-sm text-[var(--muted)]">
              Invite someone to join this workspace.
            </p>
          </div>

          {!canInvite ? (
            <p className="rounded-xl bg-[var(--surface-secondary)] p-4 text-sm text-[var(--muted)]">
              Only workspace owners and admins can send invitations.
            </p>
          ) : (
            <form onSubmit={createInvitation} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="invitationEmail"
                    className="mb-2 block text-sm font-medium"
                  >
                    Email address
                  </label>

                  <input
                    id="invitationEmail"
                    type="email"
                    required
                    value={invitationEmail}
                    onChange={(event) =>
                      setInvitationEmail(event.target.value)
                    }
                    placeholder="person@example.com"
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="invitationRole"
                    className="mb-2 block text-sm font-medium"
                  >
                    Assign role
                  </label>

                  <select
                    id="invitationRole"
                    value={invitationRole}
                    onChange={(event) =>
                      setInvitationRole(
                        event.target.value as "ADMIN" | "MEMBER"
                      )
                    }
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)]"
                  >
                    <option value="MEMBER">Member</option>
                    {isOwner && (
                      <option value="ADMIN">Admin</option>
                    )}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={invitationLoading || !invitationEmail.trim()}
                className="rounded-lg bg-[var(--primary)] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {invitationLoading
                  ? "Creating invitation..."
                  : "Create Invitation"}
              </button>
            </form>
          )}

          {invitationLink && (
            <div className="mt-6 rounded-xl border border-[var(--border)] bg-[var(--surface-secondary)] p-4">
              <p className="mb-2 text-sm font-semibold">
                Invitation link
              </p>

              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  readOnly
                  value={invitationLink}
                  className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)]"
                />

                <button
                  type="button"
                  onClick={() => void copyInvitationLink()}
                  className="rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[var(--primary-hover)]"
                >
                  {copied ? "Copied!" : "Copy Link"}
                </button>
              </div>

              <p className="mt-3 text-xs text-[var(--muted)]">
                This invitation expires after seven days.
              </p>
            </div>
          )}
        </section>

        {/* PERMISSIONS INFORMATION */}

        <section className="mt-8 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6">
          <h2 className="text-lg font-bold">
            Workspace Role Permissions
          </h2>

          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <div className="rounded-xl bg-[var(--surface-secondary)] p-4">
              <h3 className="font-semibold">OWNER</h3>
              <p className="mt-2 text-sm text-[var(--muted)]">
                Full workspace management, invitations, member roles and removal.
              </p>
            </div>

            <div className="rounded-xl bg-[var(--surface-secondary)] p-4">
              <h3 className="font-semibold">ADMIN</h3>
              <p className="mt-2 text-sm text-[var(--muted)]">
                Invite members and manage or remove regular members.
              </p>
            </div>

            <div className="rounded-xl bg-[var(--surface-secondary)] p-4">
              <h3 className="font-semibold">MEMBER</h3>
              <p className="mt-2 text-sm text-[var(--muted)]">
                View workspace members without administrative permissions.
              </p>
            </div>
          </div>
        </section>

      </div>
    </main>
  );
}
