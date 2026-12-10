import { supabase, isSupabaseConfigured } from './supabase';
import { subscribeDemoUpdates } from './demoStore';

export function subscribeToOperationalUpdates(onChange) {
  if (isSupabaseConfigured && supabase) {
    const channel = supabase
      .channel('pushkaralu-live-ops')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'incidents' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'assignments' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'incident_updates' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'emergency_escalations' }, onChange)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }

  return subscribeDemoUpdates(onChange);
}
