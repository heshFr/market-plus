export interface SSEClient {
  id: string;
  controller: ReadableStreamDefaultController;
  symbols: Set<string>;
}

class SSEManager {
  private clients = new Map<string, SSEClient>();
  private symbolSubscribers = new Map<string, Set<string>>();

  addClient(id: string, controller: ReadableStreamDefaultController): SSEClient {
    const client: SSEClient = { id, controller, symbols: new Set() };
    this.clients.set(id, client);
    return client;
  }

  removeClient(id: string): void {
    const client = this.clients.get(id);
    if (!client) return;
    for (const symbol of client.symbols) {
      this.symbolSubscribers.get(symbol)?.delete(id);
    }
    this.clients.delete(id);
  }

  subscribe(clientId: string, symbols: string[]): void {
    const client = this.clients.get(clientId);
    if (!client) return;
    for (const symbol of symbols) {
      client.symbols.add(symbol);
      if (!this.symbolSubscribers.has(symbol)) {
        this.symbolSubscribers.set(symbol, new Set());
      }
      this.symbolSubscribers.get(symbol)!.add(clientId);
    }
  }

  unsubscribe(clientId: string, symbols: string[]): void {
    const client = this.clients.get(clientId);
    if (!client) return;
    for (const symbol of symbols) {
      client.symbols.delete(symbol);
      this.symbolSubscribers.get(symbol)?.delete(clientId);
    }
  }

  broadcast(symbol: string, data: unknown): void {
    const subscribers = this.symbolSubscribers.get(symbol);
    if (!subscribers || subscribers.size === 0) return;
    const message = `data: ${JSON.stringify({ symbol, ...(data as object) })}\n\n`;
    const encoder = new TextEncoder();
    const encoded = encoder.encode(message);
    for (const clientId of subscribers) {
      const client = this.clients.get(clientId);
      if (client) {
        try {
          client.controller.enqueue(encoded);
        } catch {
          this.removeClient(clientId);
        }
      }
    }
  }

  broadcastAll(data: unknown): void {
    const message = `data: ${JSON.stringify(data)}\n\n`;
    const encoder = new TextEncoder();
    const encoded = encoder.encode(message);
    for (const [id, client] of this.clients) {
      try {
        client.controller.enqueue(encoded);
      } catch {
        this.removeClient(id);
      }
    }
  }

  getClientCount(): number {
    return this.clients.size;
  }

  getSubscribedSymbols(): string[] {
    return Array.from(this.symbolSubscribers.keys()).filter(
      (symbol) => (this.symbolSubscribers.get(symbol)?.size ?? 0) > 0,
    );
  }
}

export const sseManager = new SSEManager();
