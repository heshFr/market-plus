interface EmailPayload {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

const RESEND_BASE = "https://api.resend.com";

export async function sendEmail(payload: EmailPayload): Promise<{ ok: boolean; error?: string }> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM ?? "MarketPulse <noreply@marketpulse.app>";
  if (!key) return { ok: false, error: "RESEND_API_KEY missing" };
  try {
    const res = await fetch(`${RESEND_BASE}/emails`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        from,
        to: payload.to,
        subject: payload.subject,
        text: payload.text,
        html: payload.html,
      }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      return { ok: false, error: `Resend ${res.status}: ${text.slice(0, 200)}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
