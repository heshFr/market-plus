import { sseManager } from "./manager.js";
import { randomUUID } from "crypto";

export function handleSSEConnection(req: Request): Response {
  const url = new URL(req.url);
  const symbolsParam = url.searchParams.get("symbols") ?? "";
  const symbols = symbolsParam.split(",").filter(Boolean);

  const stream = new ReadableStream({
    start(controller) {
      const clientId = randomUUID();
      sseManager.addClient(clientId, controller);
      if (symbols.length > 0) {
        sseManager.subscribe(clientId, symbols);
      }

      const encoder = new TextEncoder();
      controller.enqueue(
        encoder.encode(`data: ${JSON.stringify({ type: "connected", clientId })}\n\n`),
      );

      const heartbeat = setInterval(() => {
        try {
          controller.enqueue(encoder.encode(`: heartbeat\n\n`));
        } catch {
          clearInterval(heartbeat);
          sseManager.removeClient(clientId);
        }
      }, 30_000);

      req.signal.addEventListener("abort", () => {
        clearInterval(heartbeat);
        sseManager.removeClient(clientId);
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "Access-Control-Allow-Origin": process.env.NEXT_PUBLIC_APP_URL ?? "*",
    },
  });
}
