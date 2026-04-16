import type { ServerWebSocket } from "bun";

export interface WSClientData {
  id: string;
  userId: string | null;
  symbols: Set<string>;
}

class WSManager {
  private clients = new Map<string, ServerWebSocket<WSClientData>>();

  addClient(ws: ServerWebSocket<WSClientData>): void {
    this.clients.set(ws.data.id, ws);
  }

  removeClient(id: string): void {
    this.clients.delete(id);
  }

  sendToUser(userId: string, data: unknown): void {
    const message = JSON.stringify(data);
    for (const [, ws] of this.clients) {
      if (ws.data.userId === userId) {
        ws.send(message);
      }
    }
  }

  sendToClient(clientId: string, data: unknown): void {
    const ws = this.clients.get(clientId);
    if (ws) ws.send(JSON.stringify(data));
  }

  broadcastToAll(data: unknown): void {
    const message = JSON.stringify(data);
    for (const [, ws] of this.clients) {
      ws.send(message);
    }
  }

  getClientCount(): number {
    return this.clients.size;
  }
}

export const wsManager = new WSManager();
