// Google ile giriş (OAuth 2.0, yetkilendirme kodu + PKCE) ve oturumlar.
// Oturum anahtarı HttpOnly çerezde durur; D1’de yalnızca SHA-256 özeti tutulur.
import type { Env } from './index';

const SID = 'kb_sid', FLOW = 'kb_oauth';
const SESSION_S = 30 * 24 * 3600; // 30 gün

export interface User { id: number; name: string | null; mu: number; sigma: number; games: number; wins: number }

const b64url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const rand = (n = 32) => b64url(crypto.getRandomValues(new Uint8Array(n)));
const sha = async (s: string) => b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))));

export function cookies(req: Request) {
  const o: Record<string, string> = {};
  for (const part of (req.headers.get('Cookie') ?? '').split(';')) { const i = part.indexOf('='); if (i > 0) o[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim()); }
  return o;
}
/** Yerel geliştirmede (http://localhost) Secure çerez tarayıcıda tutulmaz. */
const cookie = (url: URL, k: string, v: string, maxAge: number) =>
  `${k}=${encodeURIComponent(v)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${url.protocol === 'https:' ? '; Secure' : ''}`;

/** İstek aynı siteden mi (çapraz siteden WebSocket ve POST’a karşı). Origin yoksa (tarayıcı dışı) kabul edilir: çerez de olmaz. */
export const sameOrigin = (req: Request, url: URL) => { const o = req.headers.get('Origin'); return !o || o === url.origin; };

/** Çerezdeki oturumun kullanıcısı (yoksa null). */
export async function currentUser(req: Request, env: Env): Promise<User | null> {
  const sid = cookies(req)[SID]; if (!sid) return null;
  const now = Math.floor(Date.now() / 1000);
  return await env.DB.prepare('SELECT u.id, u.name, u.mu, u.sigma, u.games, u.wins FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = ? AND s.expires > ?')
    .bind(await sha(sid), now).first<User>();
}

async function newSession(env: Env, url: URL, uid: number, to: string) {
  const sid = rand(), now = Math.floor(Date.now() / 1000);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO sessions (id, user_id, expires) VALUES (?, ?, ?)').bind(await sha(sid), uid, now + SESSION_S),
    env.DB.prepare('UPDATE users SET seen = ? WHERE id = ?').bind(now, uid),
    env.DB.prepare('DELETE FROM sessions WHERE expires < ?').bind(now),
  ]);
  const h = new Headers({ Location: to });
  h.append('Set-Cookie', cookie(url, SID, sid, SESSION_S));
  h.append('Set-Cookie', cookie(url, FLOW, '', 0));
  return new Response(null, { status: 302, headers: h });
}

/** Google kimliği → kullanıcı (yoksa açar). */
async function upsert(env: Env, sub: string) {
  const now = Math.floor(Date.now() / 1000);
  await env.DB.prepare('INSERT INTO users (google_sub, created, seen) VALUES (?, ?, ?) ON CONFLICT (google_sub) DO NOTHING').bind(sub, now, now).run();
  return (await env.DB.prepare('SELECT id FROM users WHERE google_sub = ?').bind(sub).first<{ id: number }>())!.id;
}

/** Girişten sonra dönülecek yol: yalnızca aynı sitede bir yol (açık yönlendirme olmasın). */
const safePath = (s: string | null) => s && s.startsWith('/') && !s.startsWith('//') && !s.includes('\\') ? s : '/';

/** /api/auth/* uçları. Yanıt yoksa null. */
export async function auth(req: Request, env: Env, url: URL): Promise<Response | null> {
  const p = url.pathname;
  if (p === '/api/auth/google') {
    if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return new Response('Google girişi yapılandırılmamış (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET).', { status: 503 });
    const state = rand(16), verifier = rand(48), challenge = b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
    const q = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID, redirect_uri: `${url.origin}/api/auth/callback`, response_type: 'code', scope: 'openid',
      state, code_challenge: challenge, code_challenge_method: 'S256', prompt: 'select_account',
    });
    const h = new Headers({ Location: `https://accounts.google.com/o/oauth2/v2/auth?${q}` });
    h.append('Set-Cookie', cookie(url, FLOW, JSON.stringify({ state, verifier, to: safePath(url.searchParams.get('to')) }), 600));
    return new Response(null, { status: 302, headers: h });
  }
  if (p === '/api/auth/callback') {
    let flow: { state: string; verifier: string; to: string };
    try { flow = JSON.parse(cookies(req)[FLOW] ?? ''); } catch { return new Response('Giriş süresi doldu, yeniden deneyin.', { status: 400 }); }
    const code = url.searchParams.get('code');
    if (!code || url.searchParams.get('state') !== flow.state) return new Response('Geçersiz giriş isteği.', { status: 400 });
    const r = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID!, client_secret: env.GOOGLE_CLIENT_SECRET!, redirect_uri: `${url.origin}/api/auth/callback`, grant_type: 'authorization_code', code_verifier: flow.verifier }),
    });
    if (!r.ok) return new Response('Google girişi başarısız.', { status: 502 });
    // Kimlik jetonu doğrudan Google’ın jeton ucundan (TLS ile, istemci sırrıyla) geldi: imzayı ayrıca doğrulamak gerekmez.
    // Yine de alıcı, yayıncı ve süre denetlenir.
    const { id_token } = await r.json<{ id_token?: string }>();
    let claims: { sub?: string; aud?: string; iss?: string; exp?: number };
    try { claims = JSON.parse(atob(id_token!.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))); } catch { return new Response('Google yanıtı okunamadı.', { status: 502 }); }
    if (!claims.sub || claims.aud !== env.GOOGLE_CLIENT_ID || !['accounts.google.com', 'https://accounts.google.com'].includes(claims.iss ?? '') || (claims.exp ?? 0) * 1000 < Date.now())
      return new Response('Google kimliği geçersiz.', { status: 400 });
    return newSession(env, url, await upsert(env, claims.sub), flow.to);
  }
  // Yalnızca yerel geliştirme ve uçtan uca test için: Google olmadan giriş. .dev.vars’ta DEV_LOGIN=1 ve adres localhost olmalı.
  if (p === '/api/auth/dev') {
    if (env.DEV_LOGIN !== '1' || !['localhost', '127.0.0.1'].includes(url.hostname)) return new Response('Bulunamadı', { status: 404 });
    const who = url.searchParams.get('as') ?? 'dev';
    return newSession(env, url, await upsert(env, 'dev:' + who), safePath(url.searchParams.get('to')));
  }
  if (p === '/api/auth/logout' && req.method === 'POST') {
    if (!sameOrigin(req, url)) return new Response('Yasak', { status: 403 });
    const sid = cookies(req)[SID]; if (sid) await env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(await sha(sid)).run();
    return new Response(null, { status: 204, headers: { 'Set-Cookie': cookie(url, SID, '', 0) } });
  }
  return null;
}
