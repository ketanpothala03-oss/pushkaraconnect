import { supabase, isSupabaseConfigured } from './supabase';

export const VALID_STAFF_ROLES = ['admin', 'operator', 'worker', 'volunteer'];

export function getDefaultRouteForRole(role) {
  if (role === 'admin') return '/admin';
  if (role === 'operator') return '/operations';
  if (role === 'worker' || role === 'volunteer') return '/worker';
  return '/';
}

export async function fetchVerifiedStaffProfile(user) {
  if (!isSupabaseConfigured || !supabase || !user?.id) {
    return null;
  }

  const { data: profile, error: profileErr } = await supabase
    .from('user_profiles')
    .select('id, full_name, role, department_id, is_active')
    .eq('id', user.id)
    .maybeSingle();

  if (profileErr) {
    throw new Error('Unable to verify staff profile from database.');
  }

  if (!profile) {
    throw new Error('No staff profile exists for this account. Contact an administrator.');
  }

  if (profile.is_active !== true) {
    throw new Error('This staff account is inactive. Contact an administrator.');
  }

  if (!VALID_STAFF_ROLES.includes(profile.role)) {
    throw new Error('Staff account does not have a valid role.');
  }

  let worker = null;
  if (profile.role === 'worker' || profile.role === 'volunteer') {
    const { data: workerRow, error: workerErr } = await supabase
      .from('workers')
      .select('*, departments(*), ghats(ghat_code, name), zones(zone_code, name)')
      .eq('auth_user_id', user.id)
      .maybeSingle();

    if (workerErr || !workerRow) {
      throw new Error('No field worker record is linked to this account. Contact an administrator.');
    }

    worker = {
      ...workerRow,
      department: workerRow.departments || null,
      ghat: workerRow.ghats || null,
      zone: workerRow.zones || null,
    };
  }

  return {
    id: profile.id,
    email: user.email || '',
    fullName: profile.full_name,
    role: profile.role,
    departmentId: profile.department_id,
    isActive: profile.is_active,
    worker,
  };
}

export async function signInStaff(email, password) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase environment variables are not configured.');
  }

  const cleanEmail = String(email || '').trim();
  if (!cleanEmail || !password) {
    throw new Error('Email and password are required.');
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password,
  });

  if (error) {
    throw new Error(error.message || 'Invalid email or password.');
  }

  try {
    const staffProfile = await fetchVerifiedStaffProfile(data.user);
    return { user: data.user, session: data.session, staffProfile };
  } catch (verificationError) {
    await supabase.auth.signOut().catch(() => {});
    throw verificationError;
  }
}

export async function signOutStaff() {
  if (!isSupabaseConfigured || !supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}
