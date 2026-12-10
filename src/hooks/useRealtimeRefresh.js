import { useEffect } from 'react';
import { subscribeToOperationalUpdates } from '../services/notificationService';

export function useRealtimeRefresh(onRefresh) {
  useEffect(() => {
    const unsubscribe = subscribeToOperationalUpdates(() => {
      onRefresh();
    });
    return unsubscribe;
  }, [onRefresh]);
}
