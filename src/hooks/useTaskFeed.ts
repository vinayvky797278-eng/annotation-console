'use client';

import { useEffect, useRef, useCallback } from 'react';
import type { WsEvent } from '@/types/task';
import { wsTaskUpdated, wsTaskAssigned, wsAnnotationCreated } from '@/store/tasksSlice';
import { useAppDispatch } from '@/store/hooks';

const WS_URL = 'ws://localhost:4000/ws';
const RECONNECT_DELAY_MS = 3000;

export function useTaskFeed(): void {
  const dispatch = useAppDispatch();
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const unmountedRef = useRef(false);

  const connect = useCallback(() => {
    if (unmountedRef.current) return;

    const ws = new WebSocket(WS_URL);
    wsRef.current = ws;

    ws.onmessage = (event: MessageEvent<string>) => {
      let msg: WsEvent;
      try {
        msg = JSON.parse(event.data) as WsEvent;
      } catch {
        console.warn('[ws] unparseable message:', event.data);
        return;
      }

      switch (msg.kind) {
        case 'task.updated':
          dispatch(wsTaskUpdated(msg.payload));
          break;
        case 'task.assigned':
          dispatch(
            wsTaskAssigned({
              id: msg.payload.id,
              assignee: msg.payload.assignee,
            }),
          );
          break;
        case 'annotation.created':
          dispatch(wsAnnotationCreated({ taskId: msg.payload.taskId }));
          break;
        default: {
          // Exhaustiveness: TypeScript will warn if we miss a case
          const _exhaustive: never = msg;
          console.warn('[ws] unknown event kind:', _exhaustive);
        }
      }
    };

    ws.onerror = () => {
      // onerror is always followed by onclose, so we handle reconnect there
    };

    ws.onclose = () => {
      if (unmountedRef.current) return;
      reconnectTimer.current = setTimeout(connect, RECONNECT_DELAY_MS);
    };
  }, [dispatch]);

  useEffect(() => {
    unmountedRef.current = false;
    connect();
    return () => {
      unmountedRef.current = true;
      clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, [connect]);
}
