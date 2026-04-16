"use client";
import { useEffect, useRef, useCallback } from "react";
import { useNotificationStore } from "@/stores/notification-store";

interface WSMessage {
  type: string;
  payload?: unknown;
}

export function useWebSocket(userId: string | null) {
  const wsRef = useRef<WebSocket | null>(null);
  const addNotification = useNotificationStore((s) => s.addNotification);

  const connect = useCallback(() => {
    const url = `${process.env.NEXT_PUBLIC_REALTIME_URL?.replace("http", "ws")}/ws`;
    const ws = new WebSocket(url);

    ws.onopen = () => {
      if (userId) {
        ws.send(JSON.stringify({ type: "authenticate", payload: { userId } }));
      }
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as WSMessage;
        if (data.type === "notification" && data.payload) {
          addNotification(data.payload as Parameters<typeof addNotification>[0]);
        }
      } catch {
        /* ignore */
      }
    };

    ws.onclose = () => {
      setTimeout(connect, 3000);
    };

    wsRef.current = ws;
  }, [userId, addNotification]);

  useEffect(() => {
    connect();
    return () => {
      wsRef.current?.close();
    };
  }, [connect]);

  const send = useCallback((data: WSMessage) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(data));
    }
  }, []);

  return { send };
}
