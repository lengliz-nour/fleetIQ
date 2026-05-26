import { useEffect, useState, useRef } from 'react';
import { useSocket } from './useSocket';

export function useRealTimeData(eventHandlers = {}) {
  const { socket, isConnected } = useSocket();
  const [updateCount, setUpdateCount] = useState(0);
  const handlersRef = useRef(eventHandlers);

  useEffect(() => {
    handlersRef.current = eventHandlers;
  }, [eventHandlers]);

  useEffect(() => {
    if (!socket) return;

    const cleanupFns = [];

    Object.keys(handlersRef.current).forEach((eventName) => {
      const handler = (payload) => {
        setUpdateCount((c) => c + 1);
        if (handlersRef.current[eventName]) {
          handlersRef.current[eventName](payload);
        }
      };
      socket.on(eventName, handler);
      cleanupFns.push(() => socket.off(eventName, handler));
    });

    return () => {
      cleanupFns.forEach((fn) => fn());
    };
  }, [socket]);

  return { isConnected, updateCount };
}
