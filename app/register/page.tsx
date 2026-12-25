
"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

function RegisterPageContent() {
  const searchParams = useSearchParams();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const inviteToken = (
    searchParams.get("inviteToken") || ""
  ).trim().toLowerCase();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccess(false);

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (password.length < 8 || password.length > 72) {
      setError("Password must contain between 8 and 72 characters.");
      return;
    }

    if (inviteToken && !/^[a-f0-9]{64}$/.test(inviteToken)) {
      setError("The invitation link is invalid.");
      return;
    }

    try {
      setLoading(true);

      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name,
          email,
          password,
          ...(inviteToken ? { inviteToken } : {}),
        }),
      });

      const data: unknown = await response.json();

      if (!response.ok) {
        const message =
          typeof data === "object" &&
          data !== null &&
          "error" in data &&
          typeof data.error === "string"
            ? data.error
            : "Unable to create your account.";

        throw new Error(message);
      }

      setSuccess(true);
      setName("");
      setEmail("");
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8f5f6] px-4 py-10">
      <div className="w-full max-w-lg">
        <div className="mb-7 text-center">
          <Link
            href="/login"
            className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#701c35] text-2xl font-bold text-white shadow-lg shadow-[#701c35]/20"
          >
            T
          </Link>

          <h1 className="text-3xl font-bold tracking-tight text-[#29151d]">
            {inviteToken ? "Join a Workspace" : "Create your account"}
          </h1>

          <p className="mt-2 text-sm text-[#786b70]">
            {inviteToken
              ? "Create your account to join the invited TeamFlow workspace."
              : "Get started with your TeamFlow workspace."}
          </p>
        </div>

        <div className="rounded-2xl border border-[#eadfe3] bg-white p-7 shadow-xl shadow-[#701c35]/5 sm:p-9">
          {success ? (
            <div className="space-y-5">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-green-100 text-2xl font-bold text-green-700">
                ✓
              </div>

              <h2 className="text-xl font-bold text-[#29151d]">
                Registration successful!
              </h2>

              <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm leading-6 text-green-800">
                {inviteToken
                  ? "Your account has been created and you have successfully joined the invited workspace. You can now sign in."
                  : "Account and workspace created successfully! You can now sign in."}
              </div>

              <Link
                href="/login"
                className="block w-full rounded-xl bg-[#701c35] px-4 py-3.5 text-center font-semibold text-white transition hover:bg-[#571429]"
              >
                Go to Login
              </Link>
            </div>
          ) : (
            <>
              <h2 className="mb-2 text-xl font-bold text-[#29151d]">
                Account details
              </h2>

              <p className="mb-6 text-sm text-[#786b70]">
                Fill in the information below to get started.
              </p>

              {inviteToken && (
                <div className="mb-6 rounded-xl border border-[#e8cbd5] bg-[#fbf3f6] p-4 text-sm leading-6 text-[#701c35]">
                  <p className="font-semibold">Workspace invitation</p>
                  <p className="mt-1">
                    You are registering through a workspace invitation.
                    Make sure you use the email address the invitation was sent to.
                  </p>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label
                    htmlFor="name"
                    className="mb-2 block text-sm font-semibold text-[#44343a]"
                  >
                    Full Name
                  </label>

                  <input
                    id="name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full rounded-xl border border-[#e5d9de] bg-white px-4 py-3 text-sm text-[#29151d] outline-none transition placeholder:text-[#a99ba1] focus:border-[#701c35] focus:ring-4 focus:ring-[#701c35]/10"
                  />
                </div>

                <div>
                  <label
                    htmlFor="email"
                    className="mb-2 block text-sm font-semibold text-[#44343a]"
                  >
                    Email Address
                  </label>

                  <input
                    id="email"
                    type="email"
                    required
                    maxLength={254}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email"
                    className="w-full rounded-xl border border-[#e5d9de] bg-white px-4 py-3 text-sm text-[#29151d] outline-none transition placeholder:text-[#a99ba1] focus:border-[#701c35] focus:ring-4 focus:ring-[#701c35]/10"
                  />
                </div>

                <div>
                  <label
                    htmlFor="password"
                    className="mb-2 block text-sm font-semibold text-[#44343a]"
                  >
                    Password
                  </label>

                  <input
                    id="password"
                    type="password"
                    required
                    minLength={8}
                    maxLength={72}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a password"
                    className="w-full rounded-xl border border-[#e5d9de] bg-white px-4 py-3 text-sm text-[#29151d] outline-none transition placeholder:text-[#a99ba1] focus:border-[#701c35] focus:ring-4 focus:ring-[#701c35]/10"
                  />
                  <p className="mt-2 text-xs text-[#a09499]">
                    Use between 8 and 72 characters.
                  </p>
                </div>

                <div>
                  <label
                    htmlFor="confirmPassword"
                    className="mb-2 block text-sm font-semibold text-[#44343a]"
                  >
                    Confirm Password
                  </label>

                  <input
                    id="confirmPassword"
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm your password"
                    className="w-full rounded-xl border border-[#e5d9de] bg-white px-4 py-3 text-sm text-[#29151d] outline-none transition placeholder:text-[#a99ba1] focus:border-[#701c35] focus:ring-4 focus:ring-[#701c35]/10"
                  />
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
                  >
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl bg-[#701c35] px-4 py-3.5 font-semibold text-white shadow-md shadow-[#701c35]/15 transition hover:bg-[#571429] hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading
                    ? "Creating Account..."
                    : inviteToken
                      ? "Create Account & Join Workspace"
                      : "Create Account"}
                </button>
              </form>
            </>
          )}

          {!success && (
            <>
              <div className="my-7 border-t border-[#eee5e8]" />

              <p className="text-center text-sm text-[#786b70]">
                Already have an account?{" "}
                <Link
                  href="/login"
                  className="font-bold text-[#701c35] transition hover:text-[#a04460] hover:underline"
                >
                  Sign in
                </Link>
              </p>
            </>
          )}
        </div>

        <p className="mt-6 text-center text-xs text-[#a09499]">
          TeamFlow Workspace Management
        </p>
      </div>
    </main>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#f8f5f6] px-4 py-12">
          <p className="text-sm text-[#786b70]">
            Loading registration page...
          </p>
        </main>
      }
    >
      <RegisterPageContent />
    </Suspense>
  );
}
