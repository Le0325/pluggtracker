import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const SUPABASE_CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm';

export function isConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_URL.trim() && SUPABASE_ANON_KEY && SUPABASE_ANON_KEY.trim());
}

export function createCloudClient() {
  let sb = null;
  let user = null;
  let profile = null;
  let channel = null;
  let flying = false;
  let queued = null;

  async function init(onAuthChange, onRecovery) {
    if (!isConfigured()) return { configured: false, user: null };
    const mod = await import(SUPABASE_CDN);
    sb = mod.createClient(SUPABASE_URL.trim(), SUPABASE_ANON_KEY.trim(), {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    const { data, error } = await sb.auth.getSession();
    if (error) throw error;
    user = data.session ? data.session.user : null;
    if (user) profile = await ensureProfile();
    sb.auth.onAuthStateChange(async (event, session) => {
      const next = session ? session.user : null;
      const changed = (next ? next.id : null) !== (user ? user.id : null);
      user = next;
      profile = user ? await ensureProfile().catch(() => null) : null;
      if (event === 'PASSWORD_RECOVERY' && onRecovery) {
        onRecovery(user);
      }
      if (changed && onAuthChange) onAuthChange(user, profile);
    });
    return { configured: true, user, profile };
  }

  async function ensureProfile() {
    if (!sb || !user) return null;
    const { data, error } = await sb.from('profiles').select('id, display_name, share_courses').eq('id', user.id).maybeSingle();
    if (error) throw error;
    if (data) return data;
    const fallbackName = (user.user_metadata && user.user_metadata.display_name) || (user.email ? user.email.split('@')[0] : 'Student');
    const row = { id: user.id, display_name: String(fallbackName).slice(0, 40), share_courses: true };
    const { data: created, error: err2 } = await sb.from('profiles').upsert(row).select('id, display_name, share_courses').single();
    if (err2) throw err2;
    return created;
  }

  async function signIn(email, password) {
    if (!sb) throw new Error('Supabase är inte konfigurerat.');
    const { data, error } = await sb.auth.signInWithPassword({ email, password });
    if (error) throw error;
    user = data.user;
    profile = await ensureProfile();
    return { user, profile };
  }

  async function signUp(email, password, displayName) {
    if (!sb) throw new Error('Supabase är inte konfigurerat.');
    const cleanName = String(displayName || '').trim().slice(0, 40) || email.split('@')[0];
    const { data, error } = await sb.auth.signUp({
      email,
      password,
      options: { data: { display_name: cleanName } }
    });
    if (error) throw error;
    if (data.session && data.user) {
      user = data.user;
      profile = await ensureProfile();
      if (profile.display_name !== cleanName) {
        profile = await updateProfile({ display_name: cleanName });
      }
      return { user, profile, needsEmailConfirm: false };
    }
    return { user: data.user, profile: null, needsEmailConfirm: true };
  }

  async function signOut() {
    unsubscribe();
    if (sb) await sb.auth.signOut();
    user = null;
    profile = null;
  }

  async function resetPassword(email) {
    if (!sb) throw new Error('Supabase är inte konfigurerat.');
    const redirectTo = location.origin + location.pathname;
    const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) throw error;
  }

  async function updatePassword(newPassword) {
    if (!sb) throw new Error('Supabase är inte konfigurerat.');
    const { error } = await sb.auth.updateUser({ password: newPassword });
    if (error) throw error;
  }

  async function updateProfile(patch) {
    if (!sb || !user) return null;
    const payload = { id: user.id, updated_at: new Date().toISOString() };
    if (typeof patch.display_name === 'string') payload.display_name = patch.display_name.trim().slice(0, 40) || 'Student';
    if (typeof patch.share_courses === 'boolean') payload.share_courses = patch.share_courses;
    const { data, error } = await sb.from('profiles').upsert(payload).select('id, display_name, share_courses').single();
    if (error) throw error;
    profile = data;
    return profile;
  }

  async function loadUserData() {
    if (!sb || !user) return { state: null, weeks: [] };
    const [stRes, wkRes] = await Promise.all([
      sb.from('tracker_state').select('state').eq('user_id', user.id).maybeSingle(),
      sb.from('tracker_weeks').select('week_id, data').eq('user_id', user.id).order('ended_at', { ascending: true })
    ]);
    if (stRes.error) throw stRes.error;
    if (wkRes.error) throw wkRes.error;
    return {
      state: stRes.data ? stRes.data.state : null,
      weeks: (wkRes.data || []).map(r => ({ id: r.week_id, data: r.data }))
    };
  }

  async function flushSave(onError) {
    if (flying || !queued || !sb || !user) return;
    flying = true;
    const job = queued;
    queued = null;
    try {
      const nowIso = new Date().toISOString();
      const tasks = [
        sb.from('tracker_state').upsert({ user_id: user.id, state: job.state, updated_at: nowIso })
      ];
      if (job.summary) {
        tasks.push(
          sb.from('tracker_summary').upsert(Object.assign({ user_id: user.id, updated_at: nowIso }, job.summary))
        );
      }
      const results = await Promise.all(tasks);
      for (const r of results) if (r.error) throw r.error;
    } catch (err) {
      if (onError) onError(err);
    } finally {
      flying = false;
      if (queued) flushSave(onError);
    }
  }

  function saveState(state, summary, onError) {
    if (!sb || !user) return;
    queued = { state, summary };
    flushSave(onError);
  }

  async function saveSummary(summary) {
    if (!sb || !user || !summary) return;
    const { error } = await sb.from('tracker_summary').upsert(
      Object.assign({ user_id: user.id, updated_at: new Date().toISOString() }, summary)
    );
    if (error) throw error;
  }

  async function saveWeek(weekId, body) {
    if (!sb || !user) return;
    const { error } = await sb.from('tracker_weeks').upsert({
      user_id: user.id,
      week_id: weekId,
      ended_at: Math.round(body.end || Date.now()),
      data: body,
      updated_at: new Date().toISOString()
    });
    if (error) throw error;
  }

  async function deleteWeek(weekId) {
    if (!sb || !user) return;
    const { error } = await sb.from('tracker_weeks').delete().eq('user_id', user.id).eq('week_id', weekId);
    if (error) throw error;
  }

  async function loadGroups() {
    if (!sb || !user) return [];
    const { data: groups, error: gErr } = await sb.from('study_groups').select('id, name, invite_code, created_at').order('created_at', { ascending: true });
    if (gErr) throw gErr;
    if (!groups || !groups.length) return [];

    const gids = groups.map(g => g.id);
    const { data: mems, error: mErr } = await sb.from('group_members').select('group_id, user_id, joined_at').in('group_id', gids);
    if (mErr) throw mErr;

    const uids = [...new Set((mems || []).map(m => m.user_id))];
    const [pRes, sRes] = await Promise.all([
      uids.length ? sb.from('profiles').select('id, display_name, share_courses').in('id', uids) : { data: [], error: null },
      uids.length ? sb.from('tracker_summary').select('*').in('user_id', uids) : { data: [], error: null }
    ]);
    if (pRes.error) throw pRes.error;
    if (sRes.error) throw sRes.error;

    const pMap = new Map((pRes.data || []).map(p => [p.id, p]));
    const sMap = new Map((sRes.data || []).map(s => [s.user_id, s]));

    return groups.map(g => {
      const members = (mems || [])
        .filter(m => m.group_id === g.id)
        .map(m => {
          const p = pMap.get(m.user_id);
          const s = sMap.get(m.user_id) || null;
          return {
            userId: m.user_id,
            isMe: m.user_id === user.id,
            name: p ? p.display_name : 'Student',
            shareCourses: p ? p.share_courses !== false : true,
            summary: s
          };
        });
      return { id: g.id, name: g.name, inviteCode: g.invite_code, members };
    });
  }

  async function createGroup(name) {
    if (!sb || !user) throw new Error('Logga in för att skapa en grupp.');
    const { data, error } = await sb.rpc('create_study_group', { p_name: name });
    if (error) throw error;
    return Array.isArray(data) ? data[0] : data;
  }

  async function joinGroup(code) {
    if (!sb || !user) throw new Error('Logga in för att gå med i en grupp.');
    const { data, error } = await sb.rpc('join_group_by_code', { p_code: code });
    if (error) throw error;
    return Array.isArray(data) ? data[0] : data;
  }

  async function leaveGroup(groupId) {
    if (!sb || !user) throw new Error('Inte inloggad.');
    const { error } = await sb.rpc('leave_study_group', { p_group_id: groupId });
    if (error) throw error;
  }

  function subscribe({ onRemoteState, onWeeksChange, onGroupChange }) {
    unsubscribe();
    if (!sb || !user) return;
    channel = sb.channel('pluggtracker-' + user.id)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tracker_state', filter: 'user_id=eq.' + user.id }, payload => {
        if (payload.new && payload.new.state && onRemoteState) onRemoteState(payload.new.state);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tracker_weeks', filter: 'user_id=eq.' + user.id }, () => {
        if (onWeeksChange) onWeeksChange();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tracker_summary' }, () => {
        if (onGroupChange) onGroupChange();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'group_members' }, () => {
        if (onGroupChange) onGroupChange();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => {
        if (onGroupChange) onGroupChange();
      })
      .subscribe();
  }

  function unsubscribe() {
    if (channel && sb) {
      sb.removeChannel(channel);
      channel = null;
    }
  }

  return {
    init,
    getUser: () => user,
    getProfile: () => profile,
    isBusy: () => flying || Boolean(queued),
    signIn,
    signUp,
    signOut,
    resetPassword,
    updatePassword,
    updateProfile,
    loadUserData,
    saveState,
    saveSummary,
    saveWeek,
    deleteWeek,
    loadGroups,
    createGroup,
    joinGroup,
    leaveGroup,
    subscribe,
    unsubscribe
  };
}
