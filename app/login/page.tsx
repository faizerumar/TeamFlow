
"use client";

import { FormEvent, Suspense, useState } from "react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

function LoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const requestedUrl = searchParams.get("callbackUrl");

  const callbackUrl =
    requestedUrl &&
    requestedUrl.startsWith("/") &&
    !requestedUrl.startsWith("//") &&
    !requestedUrl.includes("\\")
      ? requestedUrl
      : "/lesson2";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setLoading(true);

    try {
      const result = await signIn("credentials", {
        email: email.trim().toLowerCase(),
        password,
        redirect: false,
      });

      if (!result || result.error) {
        setError("Invalid email address or password.");
        setLoading(false);
        return;
      }

      router.replace(callbackUrl);
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f8f5f6] px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <Link
            href="/login"
            className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#701c35] text-3xl font-bold text-white shadow-lg shadow-[#701c35]/20"
          >
            T
          </Link>

          <h1 className="text-3xl font-bold tracking-tight text-[#29151d]">
            Welcome to TeamFlow
          </h1>

          <p className="mt-2 text-sm text-[#786b70]">
            Sign in to continue to your workspace.
          </p>
        </div>

        <div className="rounded-2xl border border-[#eadfe3] bg-white p-8 shadow-xl shadow-[#701c35]/5 sm:p-9">
          <h2 className="mb-2 text-xl font-bold text-[#29151d]">
            Sign in to your account
          </h2>

          <p className="mb-7 text-sm text-[#786b70]">
            Enter your account details below.
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-semibold text-[#44343a]"
              >
                Email address
              </label>

              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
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
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl border border-[#e5d9de] bg-white px-4 py-3 text-sm text-[#29151d] outline-none transition placeholder:text-[#a99ba1] focus:border-[#701c35] focus:ring-4 focus:ring-[#701c35]/10"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#701c35] px-4 py-3.5 font-semibold text-white shadow-md shadow-[#701c35]/15 transition hover:bg-[#571429] hover:shadow-lg disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>

          <div className="my-7 border-t border-[#eee5e8]" />

          <p className="text-center text-sm text-[#786b70]">
            Don&apos;t have an account?{" "}
            <Link
              href="/register"
              className="font-bold text-[#701c35] transition hover:text-[#a04460] hover:underline"
            >
              Create an account
            </Link>
          </p>

          <p className="mt-6 text-center text-xs text-[#a09499]">
            Secure workspace access powered by TeamFlow.
          </p>
        </div>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center bg-[#f8f5f6] px-4 py-10">
          <p className="text-sm text-[#786b70]">Loading login page...</p>
        </main>
      }
    >
      <LoginPageContent />
    </Suspense>
  );
}
