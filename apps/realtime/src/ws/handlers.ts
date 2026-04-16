import type { ServerWebSocket } from "bun";
import { wsManager, type WSClientData } from "./manager.js";
import { sseManager } from "../sse/manager.js";

interface WSMessage {
  type: string;
  payload?: unknown;
}

export function handleWSOpen(ws: ServerWebSocket<WSClientData>): void {
  wsManager.addClient(ws);
  ws.send(JSON.stringify({ type: "connected", clientId: ws.data.id }));
}

export function handleWSMessage(ws: ServerWebSocket<WSClientData>, message: string | Buffer): void {
  try {
    const data = JSON.parse(typeof message === "string" ? message : message.toString()) as WSMessage;

    switch (data.type) {
      case "authenticate": {
        const { userId } = data.payload as { userId: string };
        ws.data.userId = userId;
        ws.send(JSON.stringify({ type: "authenticated" }));
        break;
      }
      case "subscribe": {
        const { symbols } = data.payload as { symbols: string[] };
        for (const s of symbols) ws.data.symbols.add(s);
        sseManager.subscribe(ws.data.id, symbols);
        break;
      }
      case "unsubscribe": {
        const { symbols } = data.payload as { symbols: string[] };
        for (const s of symbols) ws.data.symbols.delete(s);
        sseManager.unsubscribe(ws.data.id, symbols);
        break;
      }
      case "ping":
        ws.send(JSON.stringify({ type: "pong", timestamp: Date.now() }));
        break;
    }
  } catch {
    ws.send(JSON.stringify({ type: "error", message: "Invalid message format" }));
  }
}

export function handleWSClose(ws: ServerWebSocket<WSClientData>): void {
  wsManager.removeClient(ws.data.id);
  sseManager.removeClient(ws.data.id);
}
