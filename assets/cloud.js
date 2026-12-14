(function () {
  'use strict';

  const SESSION_KEY = 'lubi.cloud.session.v1';
  const CONFIG_KEY = 'lubi.cloud.config.v1';
  const LAST_SYNC_KEY = 'lubi.cloud.lastSync.v1';
  const OAUTH_ERROR_KEY = 'lubi.cloud.oauthError.v1';
  const SYNC_MODE_KEY = 'lubi.cloud.syncMode.v1';

  const HARDCODED = window.LUBI_SUPABASE || {};
  let config = null;
  let session = null;
  let refreshPromise = null;
  let listeners = [];

  const SETUP_SQL = [
    "-- LUBI's Flashcards - Supabase setup",
    '-- Run this once in Supabase -> SQL Editor. Safe to re-run.',
    '',
    'create extension if not exists pgcrypto with schema extensions;',
    '',
    '-- ============ Regular e-mail accounts ============',
    'create table if not exists public.lessons (',
    '  user_id uuid not null references auth.users (id) on delete cascade,',
    '  deck_id text not null,',
    '  payload jsonb not null default \'{}\'::jsonb,',
    '  updated_at timestamptz not null default now(),',
    '  deleted boolean not null default false,',
    '  primary key (user_id, deck_id)',
    ');',
    '',
    'alter table public.lessons enable row level security;',
    '',
    'drop policy if exists "lessons_own_rows" on public.lessons;',
    'create policy "lessons_own_rows" on public.lessons',
    '  for all to authenticated',
    '  using (auth.uid() = user_id)',
    '  with check (auth.uid() = user_id);',
    '',
    'grant select, insert, update, delete on public.lessons to authenticated;',
    '',
    '-- ============ Temporary accounts (username + password) ============',
    '-- No e-mail required. Accounts without use for 24 hours are deleted.',
    'create table if not exists public.temp_accounts (',
    '  id uuid primary key default gen_random_uuid(),',
    '  username text not null,',
    '  username_key text not null unique,',
    '  password_hash text not null,',
    '  token text not null unique,',
    '  created_at timestamptz not null default now(),',
    '  last_seen_at timestamptz not null default now()',
    ');',
    '',
    'create table if not exists public.temp_lessons (',
    '  account_id uuid not null references public.temp_accounts (id) on delete cascade,',
    '  deck_id text not null,',
    '  payload jsonb not null default \'{}\'::jsonb,',
    '  updated_at timestamptz not null default now(),',
    '  deleted boolean not null default false,',
    '  primary key (account_id, deck_id)',
    ');',
    '',
    'alter table public.temp_accounts enable row level security;',
    'alter table public.temp_lessons enable row level security;',
    'revoke all on public.temp_accounts from anon, authenticated;',
    'revoke all on public.temp_lessons from anon, authenticated;',
    '',
    'create or replace function public.lubi_temp_cleanup()',
    'returns void language sql security definer',
    'set search_path = public, extensions as $$',
    '  delete from public.temp_accounts where last_seen_at < now() - interval \'24 hours\';',
    '$$;',
    '',
    'create or replace function public.lubi_temp_register(p_username text, p_password text)',
    'returns jsonb language plpgsql security definer',
    'set search_path = public, extensions as $$',
    'declare',
    '  v_name text := btrim(coalesce(p_username, \'\'));',
    '  v_key text;',
    '  v_token text;',
    '  v_id uuid;',
    'begin',
    '  perform public.lubi_temp_cleanup();',
    '  v_key := lower(v_name);',
    '  if v_name !~ \'^[A-Za-z0-9_.-]{3,24}$\' then',
    '    return jsonb_build_object(\'error\', \'USERNAME_INVALID\');',
    '  end if;',
    '  if length(coalesce(p_password, \'\')) < 6 then',
    '    return jsonb_build_object(\'error\', \'PASSWORD_SHORT\');',
    '  end if;',
    '  if exists (select 1 from public.temp_accounts where username_key = v_key) then',
    '    return jsonb_build_object(\'error\', \'USERNAME_TAKEN\');',
    '  end if;',
    '  v_token := encode(gen_random_bytes(32), \'hex\');',
    '  insert into public.temp_accounts (username, username_key, password_hash, token)',
    '    values (v_name, v_key, crypt(p_password, gen_salt(\'bf\')), v_token)',
    '    returning id into v_id;',
    '  return jsonb_build_object(\'token\', v_token, \'username\', v_name, \'account_id\', v_id,',
    '    \'expires_at\', now() + interval \'24 hours\');',
    'end; $$;',
    '',
    'create or replace function public.lubi_temp_login(p_username text, p_password text)',
    'returns jsonb language plpgsql security definer',
    'set search_path = public, extensions as $$',
    'declare',
    '  v_key text := lower(btrim(coalesce(p_username, \'\')));',
    '  v_id uuid;',
    '  v_name text;',
    '  v_token text;',
    '  v_hash text;',
    'begin',
    '  perform public.lubi_temp_cleanup();',
    '  select id, username, token, password_hash into v_id, v_name, v_token, v_hash',
    '    from public.temp_accounts where username_key = v_key;',
    '  if v_id is null or crypt(coalesce(p_password, \'\'), v_hash) <> v_hash then',
    '    return jsonb_build_object(\'error\', \'INVALID_CREDENTIALS\');',
    '  end if;',
    '  update public.temp_accounts set last_seen_at = now() where id = v_id;',
    '  return jsonb_build_object(\'token\', v_token, \'username\', v_name, \'account_id\', v_id,',
    '    \'expires_at\', now() + interval \'24 hours\');',
    'end; $$;',
    '',
    'create or replace function public.lubi_temp_fetch(p_token text)',
    'returns jsonb language plpgsql security definer',
    'set search_path = public, extensions as $$',
    'declare v_id uuid;',
    'begin',
    '  perform public.lubi_temp_cleanup();',
    '  select id into v_id from public.temp_accounts where token = p_token;',
    '  if v_id is null then return jsonb_build_object(\'error\', \'SESSION_EXPIRED\'); end if;',
    '  update public.temp_accounts set last_seen_at = now() where id = v_id;',
    '  return jsonb_build_object(',
    '    \'rows\', coalesce((select jsonb_agg(jsonb_build_object(',
    '      \'deck_id\', deck_id, \'payload\', payload, \'updated_at\', updated_at, \'deleted\', deleted',
    '    )) from public.temp_lessons where account_id = v_id), \'[]\'::jsonb),',
    '    \'expires_at\', now() + interval \'24 hours\');',
    'end; $$;',
    '',
    'create or replace function public.lubi_temp_upsert(p_token text, p_rows jsonb)',
    'returns jsonb language plpgsql security definer',
    'set search_path = public, extensions as $$',
    'declare v_id uuid; v_row jsonb;',
    'begin',
    '  perform public.lubi_temp_cleanup();',
    '  select id into v_id from public.temp_accounts where token = p_token;',
    '  if v_id is null then return jsonb_build_object(\'error\', \'SESSION_EXPIRED\'); end if;',
    '  if p_rows is null or jsonb_typeof(p_rows) <> \'array\' then',
    '    return jsonb_build_object(\'error\', \'BAD_INPUT\');',
    '  end if;',
    '  for v_row in select value from jsonb_array_elements(p_rows) loop',
    '    insert into public.temp_lessons (account_id, deck_id, payload, updated_at, deleted)',
    '    values (v_id, coalesce(v_row->>\'deck_id\', \'\'), coalesce(v_row->\'payload\', \'{}\'::jsonb),',
    '      coalesce((v_row->>\'updated_at\')::timestamptz, now()),',
    '      coalesce((v_row->>\'deleted\')::boolean, false))',
    '    on conflict (account_id, deck_id) do update',
    '      set payload = excluded.payload, updated_at = excluded.updated_at, deleted = excluded.deleted',
    '      where excluded.updated_at >= public.temp_lessons.updated_at;',
    '  end loop;',
    '  update public.temp_accounts set last_seen_at = now() where id = v_id;',
    '  return jsonb_build_object(\'ok\', true, \'expires_at\', now() + interval \'24 hours\');',
    'end; $$;',
    '',
    'grant execute on function public.lubi_temp_register(text, text) to anon, authenticated;',
    'grant execute on function public.lubi_temp_login(text, text) to anon, authenticated;',
    'grant execute on function public.lubi_temp_fetch(text) to anon, authenticated;',
    'grant execute on function public.lubi_temp_upsert(text, jsonb) to anon, authenticated;'
  ].join('\n');

  function cloudError(code, message, status) {
    const err = new Error(message || code);
    err.code = code;
    err.status = status || 0;
    return err;
  }

  function normalizeConfig(raw) {
    const source = raw || {};
    let url = String(source.url || '').trim();
    url = url.replace(/\/+$/, '');
    url = url.replace(/\/rest\/v1$/i, '').replace(/\/+$/, '');
    return {
      url: url,
      anonKey: String(source.anonKey || source.key || '').trim()
    };
  }

  function isValidConfig(value) {
    if (!value || !value.url || !value.anonKey) return false;
    return new RegExp('^https?://[^/\\s]+', 'i').test(value.url);
  }

  function shippedConfig() {
    const value = normalizeConfig(HARDCODED);
    return isValidConfig(value) ? value : null;
  }

  function hasShippedConfig() {
    return !!shippedConfig();
  }

  function loadConfig() {
    let stored = null;
    try {
      const raw = localStorage.getItem(CONFIG_KEY);
      if (raw) stored = JSON.parse(raw);
    } catch (_) {}
    // A project shipped with the app always wins, so every user shares it.
    const fixed = shippedConfig();
    const chosen = fixed || (isValidConfig(stored) ? stored : HARDCODED);
    config = normalizeConfig(chosen);
    return config;
  }

  function getConfig() {
    return config || loadConfig();
  }

  function saveConfig(value) {
    const next = normalizeConfig(value);
    if (!isValidConfig(next)) throw cloudError('CONFIG_INVALID', 'config invalid');
    config = next;
    try { localStorage.setItem(CONFIG_KEY, JSON.stringify(next)); } catch (_) {}
    notify();
    return next;
  }

  function clearConfig() {
    config = normalizeConfig(HARDCODED);
    try { localStorage.removeItem(CONFIG_KEY); } catch (_) {}
    notify();
  }

  function isConfigured() {
    return isValidConfig(getConfig());
  }

  function loadSession() {
    if (session) {
      if (session.kind === 'temp' && session.expires_at && session.expires_at < Date.now()) {
        session = null;
        try { localStorage.removeItem(SESSION_KEY); } catch (_) {}
        return null;
      }
      return session;
    }
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed) return null;
      if (parsed.kind === 'temp') {
        if (!parsed.token) return null;
        // A temporary account that was not used for 24 hours is gone.
        if (parsed.expires_at && parsed.expires_at < Date.now()) {
          try { localStorage.removeItem(SESSION_KEY); } catch (_) {}
          return null;
        }
        session = parsed;
        return session;
      }
      if (!parsed.access_token) return null;
      session = parsed;
      return session;
    } catch (_) {
      return null;
    }
  }

  function isTempSession(value) {
    const current = value || loadSession();
    return !!(current && current.kind === 'temp' && current.token);
  }

  function isTemp() {
    return isTempSession();
  }

  function getTempExpiresAt() {
    const current = loadSession();
    return current && current.kind === 'temp' ? Number(current.expires_at || 0) : 0;
  }

  function setTempExpiry(value) {
    const current = loadSession();
    if (!current || current.kind !== 'temp') return;
    const stamp = value ? new Date(value).getTime() : 0;
    if (stamp > 0) {
      current.expires_at = stamp;
      persistSession(current);
    }
  }

  function persistSession(value) {
    session = value || null;
    try {
      if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else localStorage.removeItem(SESSION_KEY);
    } catch (_) {}
    notify();
  }

  function clearSession() {
    persistSession(null);
  }

  function normalizeSyncMode(value) {
    return value === 'local' ? 'local' : 'cloud';
  }

  // 'cloud' = lessons are synced with the account.
  // 'local' = sign-in only (e.g. a temporary account for a friend's quiz);
  //           lessons stay on this device and are never pushed or pulled.
  function getSyncMode() {
    if (session && session.sync_mode) return normalizeSyncMode(session.sync_mode);
    try {
      return normalizeSyncMode(localStorage.getItem(SYNC_MODE_KEY));
    } catch (_) {
      return 'cloud';
    }
  }

  function setSyncMode(mode) {
    const next = normalizeSyncMode(mode);
    try { localStorage.setItem(SYNC_MODE_KEY, next); } catch (_) {}
    if (session) {
      session.sync_mode = next;
      try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch (_) {}
    }
    notify();
    return next;
  }

  function isSyncEnabled() {
    return getSyncMode() === 'cloud';
  }

  function getSession() {
    return loadSession();
  }

  function hasSession() {
    return !!loadSession();
  }

  function getUser() {
    const current = loadSession();
    return current && current.user ? current.user : null;
  }

  function getLastSync() {
    try {
      const value = Number(localStorage.getItem(LAST_SYNC_KEY) || 0);
      return value > 0 ? value : 0;
    } catch (_) {
      return 0;
    }
  }

  function setLastSync(value) {
    try { localStorage.setItem(LAST_SYNC_KEY, String(value || Date.now())); } catch (_) {}
  }

  function notify() {
    listeners.forEach(function (fn) {
      try { fn(); } catch (_) {}
    });
  }

  function onChange(fn) {
    if (typeof fn !== 'function') return function () {};
    listeners.push(fn);
    return function () {
      listeners = listeners.filter(function (item) { return item !== fn; });
    };
  }

  function authMessage(data, fallback) {
    if (!data) return fallback;
    if (typeof data === 'string') return data;
    return data.msg || data.message || data.error_description || data.error || fallback;
  }

  function mapAuthError(status, message) {
    const text = String(message || '').toLowerCase();
    if (/invalid login credentials|invalid credentials/.test(text)) return 'INVALID_CREDENTIALS';
    if (/email not confirmed/.test(text)) return 'EMAIL_NOT_CONFIRMED';
    if (/user already registered|already been registered/.test(text)) return 'ALREADY_REGISTERED';
    if (/password should be at least|password.*6 characters/.test(text)) return 'PASSWORD_SHORT';
    if (/invalid email|unable to validate email/.test(text)) return 'INVALID_EMAIL';
    if (/rate limit|too many requests/.test(text) || status === 429) return 'RATE_LIMIT';
    if (status === 401) return 'SESSION_EXPIRED';
    return 'AUTH_FAILED';
  }

  async function request(path, options) {
    const opts = options || {};
    const cfg = getConfig();
    if (!isValidConfig(cfg)) throw cloudError('NOT_CONFIGURED', 'Supabase is not configured');
    const headers = Object.assign({ apikey: cfg.anonKey }, opts.headers || {});
    if (opts.body != null) headers['Content-Type'] = 'application/json';
    if (opts.token) headers.Authorization = 'Bearer ' + opts.token;
    else if (/^eyJ/.test(cfg.anonKey)) headers.Authorization = 'Bearer ' + cfg.anonKey;
    let response;
    try {
      response = await fetch(cfg.url + path, {
        method: opts.method || 'GET',
        headers: headers,
        body: opts.body != null ? opts.body : undefined
      });
    } catch (err) {
      throw cloudError('NETWORK', 'network error');
    }
    const text = await response.text();
    let data = null;
    if (text) {
      try { data = JSON.parse(text); } catch (_) { data = text; }
    }
    if (!response.ok) {
      const message = authMessage(data, 'HTTP ' + response.status);
      throw cloudError(mapAuthError(response.status, message), message, response.status);
    }
    return data;
  }

  function makeSession(data) {
    if (!data || !data.access_token) return null;
    const expiresAt = data.expires_at
      ? Number(data.expires_at) * 1000
      : Date.now() + Math.max(60, Number(data.expires_in || 3600)) * 1000;
    const current = loadSession();
    return {
      access_token: data.access_token,
      refresh_token: data.refresh_token || (current && current.refresh_token) || '',
      expires_at: expiresAt,
      token_type: data.token_type || 'bearer',
      user: data.user || (current && current.user) || null
    };
  }

  async function refreshSession() {
    if (refreshPromise) return refreshPromise;
    const current = loadSession();
    if (!current || !current.refresh_token) {
      clearSession();
      throw cloudError('SESSION_REQUIRED', 'no session');
    }
    refreshPromise = request('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      body: JSON.stringify({ refresh_token: current.refresh_token })
    }).then(function (data) {
      const next = makeSession(data);
      if (!next) throw cloudError('SESSION_REQUIRED', 'no session');
      persistSession(next);
      return next;
    }).catch(function (err) {
      clearSession();
      throw err;
    }).finally(function () {
      refreshPromise = null;
    });
    return refreshPromise;
  }

  async function ensureSession() {
    let current = loadSession();
    if (!current) return null;
    if (isTempSession(current)) {
      if (current.expires_at && current.expires_at < Date.now()) {
        clearSession();
        return null;
      }
      return current;
    }
    if (current.expires_at && current.expires_at < Date.now() + 60000) {
      current = await refreshSession();
    }
    return current;
  }

  async function fetchUser() {
    const current = await ensureSession();
    if (!current) throw cloudError('SESSION_REQUIRED', 'no session');
    if (isTempSession(current)) return current.user || null;
    const data = await request('/auth/v1/user', { token: current.access_token });
    current.user = data;
    persistSession(current);
    return data;
  }

  function persistTempSession(data) {
    if (!data || !data.token) throw cloudError('AUTH_FAILED', 'no temp token');
    const username = String(data.username || '').trim();
    const next = {
      kind: 'temp',
      token: data.token,
      username: username,
      expires_at: data.expires_at ? new Date(data.expires_at).getTime() : Date.now() + 24 * 60 * 60 * 1000,
      user: {
        id: 'temp:' + (data.account_id || username),
        username: username,
        email: username,
        temp: true
      }
    };
    persistSession(next);
    return { needsConfirmation: false, user: next.user };
  }

  async function tempCall(fn, body) {
    const data = await request('/rest/v1/rpc/' + fn, {
      method: 'POST',
      body: JSON.stringify(body || {})
    });
    if (data && data.error) {
      throw cloudError(String(data.error), String(data.error));
    }
    return data;
  }

  async function signInTemp(username, password) {
    const data = await tempCall('lubi_temp_login', {
      p_username: String(username || '').trim(),
      p_password: String(password || '')
    });
    return persistTempSession(data);
  }

  async function signUpTemp(username, password) {
    const data = await tempCall('lubi_temp_register', {
      p_username: String(username || '').trim(),
      p_password: String(password || '')
    });
    return persistTempSession(data);
  }

  async function signIn(email, password) {
    const data = await request('/auth/v1/token?grant_type=password', {
      method: 'POST',
      body: JSON.stringify({ email: String(email || '').trim(), password: String(password || '') })
    });
    const next = makeSession(data);
    if (!next) throw cloudError('AUTH_FAILED', 'no session');
    persistSession(next);
    if (!next.user) {
      try { await fetchUser(); } catch (_) {}
    }
    return { needsConfirmation: false, user: getUser() };
  }

  async function signUp(email, password) {
    const data = await request('/auth/v1/signup', {
      method: 'POST',
      body: JSON.stringify({ email: String(email || '').trim(), password: String(password || '') })
    });
    const next = makeSession(data);
    if (!next) {
      return { needsConfirmation: true, user: data && data.user ? data.user : null };
    }
    persistSession(next);
    if (!next.user) {
      try { await fetchUser(); } catch (_) {}
    }
    return { needsConfirmation: false, user: getUser() };
  }

  function oauthRedirectUrl() {
    return window.location.origin + window.location.pathname;
  }

  function getProviders() {
    const list = (window.LUBI_SUPABASE && window.LUBI_SUPABASE.providers) || [];
    return Array.isArray(list) ? list.filter(function (item) {
      return item === 'google' || item === 'discord';
    }) : [];
  }

  let enabledProviders = null;

  async function loadProviders() {
    const wanted = getProviders();
    if (!wanted.length) {
      enabledProviders = [];
      return enabledProviders;
    }
    if (enabledProviders) return enabledProviders;
    try {
      const data = await request('/auth/v1/settings');
      const external = (data && data.external) || {};
      enabledProviders = wanted.filter(function (name) { return external[name] === true; });
    } catch (_) {
      enabledProviders = [];
    }
    return enabledProviders;
  }

  function getEnabledProviders() {
    return enabledProviders || [];
  }

  function startOAuth(provider, redirectTo) {
    const cfg = getConfig();
    if (!isValidConfig(cfg)) throw cloudError('NOT_CONFIGURED', 'Supabase is not configured');
    const target = redirectTo || oauthRedirectUrl();
    const url = cfg.url + '/auth/v1/authorize?provider=' + encodeURIComponent(provider) +
      '&redirect_to=' + encodeURIComponent(target);
    window.location.assign(url);
  }

  function parseHashParams(hash) {
    const out = {};
    String(hash || '').replace(/^#/, '').split('&').forEach(function (pair) {
      if (!pair) return;
      const index = pair.indexOf('=');
      const key = decodeURIComponent(index >= 0 ? pair.slice(0, index) : pair);
      const value = index >= 0 ? decodeURIComponent(pair.slice(index + 1).replace(/\+/g, ' ')) : '';
      out[key] = value;
    });
    return out;
  }

  async function handleOAuthCallback() {
    if (!window.location || !window.location.hash) return null;
    const params = parseHashParams(window.location.hash);
    if (!params.access_token && !params.error && !params.error_description) return null;
    try {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch (_) {}
    if (params.error || params.error_description) {
      try { sessionStorage.setItem(OAUTH_ERROR_KEY, params.error_description || params.error || 'oauth'); } catch (_) {}
      return null;
    }
    const next = makeSession({
      access_token: params.access_token,
      refresh_token: params.refresh_token,
      expires_in: params.expires_in,
      expires_at: params.expires_at,
      token_type: params.token_type,
      user: null
    });
    if (!next) return null;
    persistSession(next);
    try { await fetchUser(); } catch (_) {}
    return getUser();
  }

  function consumeOAuthError() {
    try {
      const value = sessionStorage.getItem(OAUTH_ERROR_KEY);
      if (value) sessionStorage.removeItem(OAUTH_ERROR_KEY);
      return value || '';
    } catch (_) {
      return '';
    }
  }

  async function signOut() {
    const current = loadSession();
    if (isTempSession(current)) {
      clearSession();
      return;
    }
    if (current && current.access_token) {
      try {
        await request('/auth/v1/logout', {
          method: 'POST',
          token: current.access_token,
          body: '{}'
        });
      } catch (_) {}
    }
    clearSession();
  }

  async function authorizedRequest(path, options) {
    let current = await ensureSession();
    if (!current) throw cloudError('SESSION_REQUIRED', 'no session');
    try {
      return await request(path, Object.assign({}, options || {}, { token: current.access_token }));
    } catch (err) {
      if (err.status !== 401 || !current.refresh_token) throw err;
      current = await refreshSession();
      return request(path, Object.assign({}, options || {}, { token: current.access_token }));
    }
  }

  async function fetchLessons() {
    const current = await ensureSession();
    if (isTempSession(current)) {
      const data = await tempCall('lubi_temp_fetch', { p_token: current.token });
      setTempExpiry(data && data.expires_at);
      return Array.isArray(data && data.rows) ? data.rows : [];
    }
    return authorizedRequest('/rest/v1/lessons?select=deck_id,payload,updated_at,deleted&order=updated_at.asc');
  }

  async function upsertLessons(rows) {
    if (!Array.isArray(rows) || !rows.length) return;
    const current = await ensureSession();
    if (isTempSession(current)) {
      for (let i = 0; i < rows.length; i += 80) {
        const data = await tempCall('lubi_temp_upsert', {
          p_token: current.token,
          p_rows: rows.slice(i, i + 80)
        });
        setTempExpiry(data && data.expires_at);
      }
      return;
    }
    for (let i = 0; i < rows.length; i += 80) {
      const chunk = rows.slice(i, i + 80);
      await authorizedRequest('/rest/v1/lessons?on_conflict=user_id,deck_id', {
        method: 'POST',
        headers: {
          Prefer: 'resolution=merge-duplicates,return=minimal'
        },
        body: JSON.stringify(chunk)
      });
    }
  }

  loadConfig();
  loadSession();
  handleOAuthCallback().then(function (user) {
    if (user) notify();
  });

  window.LUBI_CLOUD = {
    getConfig: getConfig,
    isConfigured: isConfigured,
    hasShippedConfig: hasShippedConfig,
    saveConfig: saveConfig,
    clearConfig: clearConfig,
    getSession: getSession,
    hasSession: hasSession,
    getUser: getUser,
    getSyncMode: getSyncMode,
    setSyncMode: setSyncMode,
    isSyncEnabled: isSyncEnabled,
    getLastSync: getLastSync,
    setLastSync: setLastSync,
    signIn: signIn,
    signUp: signUp,
    signInTemp: signInTemp,
    signUpTemp: signUpTemp,
    isTemp: isTemp,
    getTempExpiresAt: getTempExpiresAt,
    signOut: signOut,
    startOAuth: startOAuth,
    getProviders: getProviders,
    loadProviders: loadProviders,
    getEnabledProviders: getEnabledProviders,
    consumeOAuthError: consumeOAuthError,
    fetchUser: fetchUser,
    fetchLessons: fetchLessons,
    upsertLessons: upsertLessons,
    onChange: onChange,
    setupSql: SETUP_SQL,
    errorCode: function (err) { return err && err.code ? err.code : 'AUTH_FAILED'; },
    errorMessage: function (err) { return err && err.message ? err.message : ''; }
  };
})();
