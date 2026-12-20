import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { LEAVE_CHANGED_EVENT } from '../../shared/leaveEvents.js';
import { todayInIndia } from '../../shared/leave.js';
import { api } from './api.js';

export function useLiveDashboard(path) {
  const [dashboard, setDashboard] = useState(null);
  const [loadError, setLoadError] = useState('');
  const latestLoad = useRef(0);
  const [today, setToday] = useState(todayInIndia);

  // Date-based actions can expire even when nobody changes a request.
  useEffect(() => {
    const midnight = Date.parse(today + 'T00:00:00+05:30') + 86_400_000;
    const updateDate = () => setToday(todayInIndia());
    const timer = setTimeout(updateDate, midnight - Date.now() + 100);
    window.addEventListener('focus', updateDate);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('focus', updateDate);
    };
  }, [today]);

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

  return { dashboard, loadError, loadDashboard, today };
}
