"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { ChatEvent } from "@/types/session";

// React hook that opens a WebSocket to socketUrl, parses incoming messages as ChatEvent JSON, and exposes { isConnected, sendJson } with auto-cleanup on unmount.
export function useSessionSocket(socketUrl: string, onEvent: (event: ChatEvent) => void) {
  const socketRef = useRef<WebSocket | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    const socket = new WebSocket(socketUrl);

    socket.onopen = () => setIsConnected(true);
    socket.onmessage = (event) => {
      onEvent(JSON.parse(event.data) as ChatEvent);
    };
    socket.onclose = () => setIsConnected(false);
    socket.onerror = () => setIsConnected(false);

    socketRef.current = socket;

    return () => {
      socket.close();
      socketRef.current = null;
      setIsConnected(false);
    };
  }, [onEvent, socketUrl]);

  const sendJson = useCallback((payload: Record<string, unknown>) => {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      return false;
    }
    socket.send(JSON.stringify(payload));
    return true;
  }, []);

  return { isConnected, sendJson };
}
