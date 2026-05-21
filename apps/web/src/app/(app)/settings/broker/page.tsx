"use client";

import Link from "next/link";
import { useState } from "react";
import { trpc } from "@/lib/trpc";

const SUPPORTED = [
  {
    id: "groww" as const,
    name: "Groww",
    flow: "keys" as const,
    blurb: "Generate an API key inside the Groww app, paste it here.",
    instructions: [
      "Open the Groww mobile app",
      "Profile → Settings → API Access",
      "Subscribe to API access (₹499/month, paid to Groww)",
      "Generate a new API key + secret",
      "Paste both fields below — we encrypt them at rest",
    ],
  },
  {
    id: "zerodha" as const,
    name: "Zerodha",
    flow: "oauth" as const,
    blurb: "Sign in via Zerodha. Tokens expire daily and need refreshing each morning.",
  },
  {
    id: "upstox" as const,
    name: "Upstox",
    flow: "oauth" as const,
    blurb: "Sign in via Upstox.",
  },
  {
    id: "angelone" as const,
    name: "Angel One",
    flow: "keys" as const,
    blurb: "Provide your client code (key) and PIN|TOTP (secret).",
    instructions: [
      "Client code goes in the API key field",
      "In the secret field enter: <PIN>|<6-digit TOTP>",
      "Example: 1234|987654",
    ],
  },
];

export default function BrokerSettingsPage() {
  const supported = trpc.brokers.supported.useQuery();
  const list = trpc.brokers.list.useQuery();
  const utils = trpc.useUtils();
  const [active, setActive] = useState<typeof SUPPORTED[number] | null>(null);

  const startOAuth = trpc.brokers.startOAuth.useMutation();
  const disconnect = trpc.brokers.disconnect.useMutation({
    onSuccess: () => utils.brokers.list.invalidate(),
  });
  const sync = trpc.brokers.syncHoldings.useMutation({
    onSuccess: () => utils.brokers.list.invalidate(),
  });

  const connections = new Map((list.data ?? []).map((c) => [c.broker, c]));

  async function startConnect(broker: typeof SUPPORTED[number]) {
    if (broker.flow === "oauth") {
      const result = await startOAuth.mutateAsync({ broker: broker.id as "zerodha" | "upstox" });
      window.location.href = result.authUrl;
      return;
    }
    setActive(broker);
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 space-y-8">
      <header>
        <Link href="/settings" className="text-[11px] uppercase tracking-[0.18em] text-[var(--color-text-tertiary)] hover:text-[var(--color-text-secondary)]">
          ← Settings
        </Link>
        <h1 className="font-display text-3xl text-[var(--color-text-primary)] mt-2">Connect your broker</h1>
        <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
          See real holdings inside MarketPulse and jump to trade in one tap. We never place orders for you in v1.
        </p>
        <p className="mt-2 text-[11px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
          India brokers · Beta
        </p>
      </header>

      <section className="grid gap-3 sm:grid-cols-2">
        {SUPPORTED.map((broker) => {
          const conn = connections.get(broker.id);
          const status = conn?.connectionStatus;
          return (
            <article
              key={broker.id}
              className="glass-card gradient-border rounded-2xl p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl text-[var(--color-text-primary)]">{broker.name}</h2>
                  <p className="mt-1 text-xs text-[var(--color-text-secondary)]">{broker.blurb}</p>
                </div>
                {status === "active" ? (
                  <span className="rounded-full border border-[var(--color-up)] bg-[rgba(78,164,106,0.12)] px-2 py-0.5 text-[10px] uppercase tracking-wider text-[var(--color-up)]">
                    Connected
                  </span>
                ) : status === "error" ? (
                  <span className="rounded-full border border-[var(--color-down)] bg-[rgba(194,84,80,0.12)] px-2 py-0.5 text-[10px] uppercase tracking-wider text-[var(--color-down)]">
                    Error
                  </span>
                ) : null}
              </div>

              {conn?.lastError ? (
                <p className="mt-2 text-[11px] text-[var(--color-down)]">Last error: {conn.lastError}</p>
              ) : null}
              {conn?.lastSyncedAt ? (
                <p className="mt-2 text-[11px] uppercase tracking-wider text-[var(--color-text-tertiary)]">
                  Last synced: {new Date(conn.lastSyncedAt).toLocaleString()}
                </p>
              ) : null}

              <div className="mt-4 flex flex-wrap items-center gap-2">
                {!conn ? (
                  <button
                    type="button"
                    onClick={() => startConnect(broker)}
                    disabled={startOAuth.isPending}
                    className="rounded-md border border-[var(--color-text-primary)] bg-[var(--color-text-primary)] px-3 py-1.5 text-xs font-medium uppercase tracking-wider text-[var(--color-canvas)] hover:opacity-90 disabled:opacity-50"
                  >
                    Connect
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => sync.mutate({ broker: broker.id })}
                      disabled={sync.isPending}
                      className="rounded-md border border-[var(--color-border-strong)] px-3 py-1.5 text-xs uppercase tracking-wider text-[var(--color-text-primary)] hover:bg-[var(--color-raised)] disabled:opacity-50"
                    >
                      {sync.isPending ? "Syncing…" : "Sync now"}
                    </button>
                    <button
                      type="button"
                      onClick={() => disconnect.mutate({ broker: broker.id })}
                      disabled={disconnect.isPending}
                      className="rounded-md border border-[var(--color-down)] px-3 py-1.5 text-xs uppercase tracking-wider text-[var(--color-down)] hover:bg-[rgba(194,84,80,0.1)] disabled:opacity-50"
                    >
                      Disconnect
                    </button>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </section>

      <footer className="border-t border-[var(--color-border-subtle)] pt-4 text-[11px] text-[var(--color-text-tertiary)]">
        <p>
          API credentials are encrypted at rest with AES-256-GCM and never returned to your browser. We do not place
          trades for you. Disconnect at any time to delete the credential and cached holdings.
        </p>
      </footer>

      {active ? <KeysModal broker={active} onClose={() => { setActive(null); utils.brokers.list.invalidate(); }} /> : null}
      {/* keep "supported" reactive so React Query stays warm */}
      {supported.data?.length ? null : null}
    </div>
  );
}

function KeysModal({ broker, onClose }: { broker: typeof SUPPORTED[number]; onClose: () => void }) {
  const [apiKey, setApiKey] = useState("");
  const [apiSecret, setApiSecret] = useState("");
  const [error, setError] = useState<string | null>(null);
  const store = trpc.brokers.storeKeys.useMutation();

  async function submit() {
    setError(null);
    try {
      await store.mutateAsync({ broker: broker.id as "groww" | "angelone", apiKey, apiSecret });
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-lg border border-[var(--color-border-strong)] bg-[var(--color-surface)] p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="font-display text-xl text-[var(--color-text-primary)]">Connect {broker.name}</h2>
        {broker.instructions ? (
          <ol className="mt-3 list-decimal pl-5 space-y-1 text-xs text-[var(--color-text-secondary)]">
            {broker.instructions.map((step) => <li key={step}>{step}</li>)}
          </ol>
        ) : null}
        <div className="mt-4 space-y-3">
          <label className="block text-xs uppercase tracking-wider text-[var(--color-text-tertiary)]">
            API key
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="mt-1 block w-full rounded-md border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-text-primary)] font-mono-numbers"
              placeholder="paste from broker"
              autoComplete="off"
            />
          </label>
          <label className="block text-xs uppercase tracking-wider text-[var(--color-text-tertiary)]">
            API secret
            <input
              type="password"
              value={apiSecret}
              onChange={(e) => setApiSecret(e.target.value)}
              className="mt-1 block w-full rounded-md border border-[var(--color-border-strong)] bg-[var(--color-canvas)] px-3 py-2 text-sm text-[var(--color-text-primary)] font-mono-numbers"
              placeholder="paste from broker"
              autoComplete="off"
            />
          </label>
          {error ? <p className="text-xs text-[var(--color-down)]">{error}</p> : null}
        </div>
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-[var(--color-border-subtle)] px-3 py-1.5 text-xs uppercase tracking-wider text-[var(--color-text-secondary)] hover:bg-[var(--color-raised)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            disabled={store.isPending || !apiKey || !apiSecret}
            className="rounded-md border border-[var(--color-text-primary)] bg-[var(--color-text-primary)] px-3 py-1.5 text-xs uppercase tracking-wider text-[var(--color-canvas)] hover:opacity-90 disabled:opacity-50"
          >
            {store.isPending ? "Saving…" : "Save & validate"}
          </button>
        </div>
      </div>
    </div>
  );
}
