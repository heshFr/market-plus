"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { trpc } from "@/lib/trpc";

export default function DeleteAccountPage() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const deleteAcc = trpc.user.deleteAccount.useMutation();

  async function onConfirm() {
    setError(null);
    if (text !== "DELETE MY ACCOUNT") {
      setError(`Type the phrase exactly to confirm.`);
      return;
    }
    try {
      await deleteAcc.mutateAsync({ confirm: "DELETE MY ACCOUNT" });
      setDone(true);
      // Soft redirect after 3s; the auth session may still be valid until the
      // user signs out. The UI explicitly tells them to do so.
      setTimeout(() => router.push("/"), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Deletion failed.");
    }
  }

  if (done) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-12 text-center">
        <h1 className="font-display text-3xl text-[var(--color-text-primary)]">Account erased.</h1>
        <p className="mt-3 text-sm text-[var(--color-text-secondary)]">
          All your watchlists, alerts, holdings, and notification history have been deleted.
          Sign out to fully clear your session.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex rounded-md border border-[var(--color-text-primary)] bg-[var(--color-text-primary)] px-4 py-2 text-xs uppercase tracking-wider text-[var(--color-canvas)]"
        >
          Home
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-6 py-12">
      <header>
        <p className="text-[11px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)]">Settings · Account</p>
        <h1 className="mt-2 font-display text-3xl text-[var(--color-text-primary)]">Delete account</h1>
        <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
          DPDP Act 2023 §5(6) — the right to erasure. We will permanently delete:
        </p>
        <ul className="mt-3 list-disc pl-6 text-sm text-[var(--color-text-secondary)]">
          <li>Profile + preferences</li>
          <li>Watchlists, alert rules + history</li>
          <li>Broker connections + cached holdings</li>
          <li>Notifications + push subscriptions</li>
          <li>Portfolios + dashboards</li>
        </ul>
        <p className="mt-3 text-sm text-[var(--color-text-secondary)]">
          We keep <em>system</em> events and aggregate calibration data (no personal data tied to you) for our public track-record integrity. An entry in <code>audit_log</code> with your user id and a deletion timestamp is retained.
        </p>
      </header>

      <section className="rounded-xl border border-red-500/40 bg-red-500/5 p-5">
        <p className="text-sm font-semibold text-red-500">This is irreversible.</p>
        <p className="mt-2 text-xs text-[var(--color-text-tertiary)]">
          To confirm, type <code className="font-mono">DELETE MY ACCOUNT</code> below.
        </p>
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="DELETE MY ACCOUNT"
          className="mt-4 w-full rounded-md border border-[var(--color-border-subtle)] bg-[var(--color-canvas)] px-3 py-2 font-mono text-sm text-[var(--color-text-primary)]"
        />
        {error ? <p className="mt-2 text-xs text-red-500">{error}</p> : null}
        <div className="mt-4 flex items-center gap-3">
          <button
            type="button"
            onClick={onConfirm}
            disabled={text !== "DELETE MY ACCOUNT" || deleteAcc.isPending}
            className="rounded-md border border-red-500 bg-red-500 px-3 py-1.5 text-xs uppercase tracking-wider text-white disabled:opacity-60"
          >
            {deleteAcc.isPending ? "Deleting…" : "Permanently delete"}
          </button>
          <Link href="/settings" className="text-xs uppercase tracking-wider text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]">
            Cancel
          </Link>
        </div>
      </section>
    </div>
  );
}
