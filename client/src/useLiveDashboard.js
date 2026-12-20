import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { LEAVE_CHANGED_EVENT } from '../../shared/leaveEvents.js';
import { api } from './api.js';

export function useLiveDashboard(path) {
  const [dashboard, setDashboard] = useState(null);
  const [loadError, setLoadError] = useState('');
  const latestLoad = useRef(0);

  const loadDashboard = useCallback(async () => {
    const loadId = ++latestLoad.current;
    try {
      const data = await api(path);
      if (loadId === latestLoad.current) {
        setDashboard(data);
        setLoadError('');
      }
    } catch (error) {
      if (loadId === latestLoad.current) setLoadError(error.message);
    }
  }, [path]);

  useEffect(() => {
    const socket = io({ autoConnect: false });
    socket.on(LEAVE_CHANGED_EVENT, loadDashboard);
    socket.on('connect', loadDashboard);
    socket.connect();
    loadDashboard();

    return () => {
      latestLoad.current += 1;
      socket.off(LEAVE_CHANGED_EVENT, loadDashboard);
      socket.off('connect', loadDashboard);
      socket.disconnect();
    };
  }, [loadDashboard]);

  return { dashboard, loadError, loadDashboard };
}
