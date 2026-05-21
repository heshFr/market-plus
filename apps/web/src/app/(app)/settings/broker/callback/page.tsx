"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { trpc } from "@/lib/trpc";

export default function BrokerCallbackPage() {
  const router = useRouter();
  const params = useSearchParams();
  const complete = trpc.brokers.completeOAuth.useMutation();
  const [status, setStatus] = useState<"working" | "ok" | "error">("working");
  const [message, setMessage] = useState<string>("");

  useEffect(() => {
    const broker = params.get("broker");
    const code = params.get("code") ?? params.get("request_token");
    const state = params.get("state");
    if (!broker || !code || !state) {
      setStatus("error");
      setMessage("Missing broker, code, or state in callback URL.");
      return;
    }
    if (broker !== "zerodha" && broker !== "upstox") {
      setStatus("error");
      setMessage("Unsupported broker in callback.");
      return;
    }
    complete
      .mutateAsync({ broker, code, state })
      .then(() => {
        setStatus("ok");
        setTimeout(() => router.push("/settings/broker"), 800);
      })
      .catch((e) => {
        setStatus("error");
        setMessage(e instanceof Error ? e.message : "OAuth completion failed.");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="font-display text-2xl text-[var(--color-text-primary)]">
        {status === "working" ? "Connecting your broker…" : status === "ok" ? "Connected." : "Connection failed"}
      </h1>
      {message ? <p className="mt-3 text-sm text-[var(--color-down)]">{message}</p> : null}
    </div>
  );
}
