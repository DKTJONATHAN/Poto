
interface D1Result<T = Record<string, unknown>> { results: T[]; success: boolean; meta: Record<string, unknown>; }
interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  run<T = Record<string, unknown>>(): Promise<D1Result<T>>;
}
interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
}
interface R2Object { key: string; }
interface R2Objects { objects: R2Object[]; truncated: boolean; cursor?: string; }
interface R2Bucket {
  list(options?: { prefix?: string; limit?: number; cursor?: string }): Promise<R2Objects>;
  delete(keys: string | string[]): Promise<void>;
}
interface ScheduledController { cron: string; scheduledTime: number; }
interface ExecutionContext { waitUntil(promise: Promise<unknown>): void; passThroughOnException(): void; }

interface RateLimitBinding {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}
interface Env {
  DB: D1Database;
  MEDIA?: R2Bucket;
  POTO_API_LIMITER?: RateLimitBinding;
  POTO_SEARCH_LIMITER?: RateLimitBinding;
  APP_ORIGIN: string;
}

const json = (data: unknown, status = 200, headers: HeadersInit = {}) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers } });
const fail = (message: string, status = 400, extra: Record<string, unknown> = {}) => json({ error: message, ...extra }, status);
const now = () => new Date().toISOString();
const id = () => crypto.randomUUID();
const encoder = new TextEncoder();
const bytesToHex = (bytes: Uint8Array) => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
const hexToBytes = (hex: string) => new Uint8Array(hex.match(/.{2}/g)?.map(v => parseInt(v, 16)) ?? []);
const randomHex = (length = 16) => bytesToHex(crypto.getRandomValues(new Uint8Array(length)));
const hashToken = async (token: string) => bytesToHex(new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(token))));

async function hashPassword(password: string, saltHex: string) {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: hexToBytes(saltHex), iterations: 100000 }, key, 256);
  return bytesToHex(new Uint8Array(bits));
}
function constantTimeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
function cookie(request: Request, name: string) {
  return request.headers.get("Cookie")?.split(";").map(v => v.trim()).find(v => v.startsWith(name + "="))?.slice(name.length + 1);
}
function sessionCookie(token: string, maxAge: number) {
  return `poto_session=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
}
async function rateLimit(env: Env, key: string, limit: number, windowSeconds: number) {
  const start = Math.floor(Date.now() / (windowSeconds * 1000)) * windowSeconds;
  const bucket = `${key}:${windowSeconds}:${start}`;
  const row = await env.DB.prepare(`INSERT INTO ip_rate_limits(bucket_key,window_start,hits) VALUES(?,?,1)
    ON CONFLICT(bucket_key) DO UPDATE SET hits=hits+1 RETURNING hits`).bind(bucket, start).first<{hits:number}>();
  if ((row?.hits ?? limit + 1) > limit) return false;
  return true;
}
async function currentUser(request: Request, env: Env) {
  const token = cookie(request, "poto_session");
  if (!token) return null;
  const tokenHash = await hashToken(decodeURIComponent(token));
  return env.DB.prepare(`SELECT u.id,u.username,u.email,u.display_name,u.country,u.bio,u.created_at
    FROM sessions s JOIN users u ON u.id=s.user_id
    WHERE s.token_hash=? AND s.expires_at>? AND u.status='active'`).bind(tokenHash, now()).first<any>();
}
async function bodyJson(request: Request) {
  try { return await request.json() as Record<string, unknown>; } catch { return null; }
}
function validText(value: unknown, max = 500): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= max;
}
function dayKey() { return new Date().toISOString().slice(0, 10); }

async function enforceUserAction(env: Env, userId: string, action: "post" | "reply") {
  const day = dayKey();
  const timestamp = Math.floor(Date.now() / 1000);
  const isPost = action === "post";
  const countColumn = isPost ? "posts_count" : "replies_count";
  const timeColumn = isPost ? "last_post_at" : "last_reply_at";
  const dailyMax = isPost ? 10 : 30;
  const cooldown = isPost ? 30 : 5;
  const sql = `INSERT INTO user_daily_limits(user_id,day_key,${countColumn},${timeColumn}) VALUES(?,?,1,?)
    ON CONFLICT(user_id,day_key) DO UPDATE SET
      ${countColumn}=${countColumn}+1,${timeColumn}=excluded.${timeColumn}
    WHERE ${countColumn} < ? AND (${timeColumn}=0 OR excluded.${timeColumn}-${timeColumn} >= ?)
    RETURNING ${countColumn} AS used`;
  const result = await env.DB.prepare(sql).bind(userId, day, timestamp, dailyMax, cooldown).first<{used:number}>();
  if (!result) {
    const row = await env.DB.prepare(`SELECT ${countColumn} AS used,${timeColumn} AS last FROM user_daily_limits WHERE user_id=? AND day_key=?`).bind(userId, day).first<{used:number;last:number}>();
    if ((row?.used ?? 0) >= dailyMax) return { ok: false, message: `Daily ${action} limit reached.`, retryAfter: 86400 };
    return { ok: false, message: "Please wait before trying again.", retryAfter: Math.max(1, cooldown - (timestamp - (row?.last ?? timestamp))) };
  }
  return { ok: true };
}

async function hasNotificationsTable(env: Env) {
  const row = await env.DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='notifications'").first<{name:string}>();
  return Boolean(row);
}
async function notifyMentions(env: Env, text: string, actorId: string, postId: string, kind: "post" | "reply") {
  if (!await hasNotificationsTable(env)) return;
  const handles = [...text.matchAll(/(^|[^a-zA-Z0-9_])@([a-zA-Z0-9_]{3,24})\b/g)].map(match => match[2].toLowerCase());
  if (!handles.length) return;
  const unique = [...new Set(handles)];
  const placeholders = unique.map(() => "?").join(",");
  const mentioned = await env.DB.prepare(`SELECT id FROM users WHERE username COLLATE NOCASE IN (${placeholders}) AND status='active'`).bind(...unique).all<{id:string}>();
  const statements = mentioned.results.filter(person => person.id !== actorId).map(person =>
    env.DB.prepare("INSERT INTO notifications(id,recipient_id,actor_id,post_id,kind,created_at) VALUES(?,?,?,?,?,?)")
      .bind(id(), person.id, actorId, postId, kind === "post" ? "mention_post" : "mention_reply", now())
  );
  if (statements.length) await env.DB.batch(statements);
}

async function hasCommentsLockedColumn(env: Env) {
  const columns = await env.DB.prepare("PRAGMA table_info(posts)").all<{name:string}>();
  return columns.results.some(column => column.name === "comments_locked");
}

async function handle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, "") || "/";
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "access-control-allow-origin": env.APP_ORIGIN, "access-control-allow-credentials": "true", "access-control-allow-methods": "GET,POST,PATCH,DELETE,OPTIONS", "access-control-allow-headers": "Content-Type", "vary": "Origin" } });
  const origin = request.headers.get("Origin");
  if (origin && origin !== env.APP_ORIGIN) return fail("Origin not allowed.", 403);
  if (path === "/api/health" && request.method === "GET") {
    try {
      await env.DB.prepare("SELECT 1 AS connected").first();
      await env.DB.prepare("SELECT bucket_key,window_start,hits FROM ip_rate_limits LIMIT 0").all();
      await env.DB.prepare("SELECT id,username,email,display_name,country,password_hash,password_salt,bio,status FROM users LIMIT 0").all();
      return json({ ok: true, service: "poto-api", database: "connected", registration_ready: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("Poto health schema check failed:", message);
      return json({ ok: false, service: "poto-api", database: "connected", registration_ready: false }, 503);
    }
  }

  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  if (env.POTO_API_LIMITER) {
    const allowed = await env.POTO_API_LIMITER.limit({ key: ip });
    if (!allowed.success) return fail("Poto is receiving too many requests from this network. Please wait a moment and try again.", 429, { retryAfter: 10 });
  }
  if (path === "/api/auth/register" && request.method === "POST") {
    try {
      if (!await rateLimit(env, `register:${ip}`, 10, 3600)) return fail("Too many registration attempts from this network. Please try again later.", 429);
    } catch (error) {
      console.error("Poto registration rate-limit check failed:", error instanceof Error ? error.message : String(error));
      return fail("Registration service could not verify the request. Please try again shortly.", 503);
    }
    const data = await bodyJson(request);
    if (!data || !validText(data.username, 24) || !/^[a-zA-Z0-9_]{3,24}$/.test(data.username.trim()) ||
        !validText(data.email, 254) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim()) ||
        !validText(data.displayName, 60) || !validText(data.country, 80) ||
        typeof data.password !== "string" || data.password.length < 8 || data.password.length > 128) {
      return fail("Check your details. Passwords must be 8–128 characters.");
    }
    const userId = id(), salt = randomHex(16);
    let passwordHash: string;
    try {
      passwordHash = await hashPassword(data.password, salt);
    } catch (error) {
      console.error("Poto password hashing failed:", error instanceof Error ? error.message : String(error));
      return fail("Password processing failed. Please try again.", 503);
    }
    try {
      await env.DB.prepare("INSERT INTO users(id,username,email,display_name,country,password_hash,password_salt) VALUES(?,?,?,?,?,?,?)")
        .bind(userId, data.username.trim().toLowerCase(), data.email.trim().toLowerCase(), data.displayName.trim(), data.country.trim(), passwordHash, salt).run();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error("Poto registration database error:", message);
      if (/unique constraint|users\.username|users\.email/i.test(message)) {
        return fail("That username or email is already registered.", 409);
      }
      return fail("Account creation is temporarily unavailable. Please try again later.", 500);
    }
    return json({ ok: true, message: "Account created. Sign in to continue." }, 201);
  }

  if (path === "/api/auth/login" && request.method === "POST") {
    if (!await rateLimit(env, `login:${ip}`, 5, 900)) return fail("Too many login attempts. Try again in 15 minutes.", 429);
    const data = await bodyJson(request);
    if (!data || !validText(data.identifier, 254) || typeof data.password !== "string") return fail("Enter your username or email and password.");
    const user = await env.DB.prepare("SELECT id,password_hash,password_salt,status FROM users WHERE (username=? COLLATE NOCASE OR email=? COLLATE NOCASE) LIMIT 1")
      .bind(data.identifier.trim(), data.identifier.trim()).first<any>();
    if (!user || user.status !== "active") return fail("Incorrect login details.", 401);
    const candidate = await hashPassword(data.password, user.password_salt);
    if (!constantTimeEqual(candidate, user.password_hash)) return fail("Incorrect login details.", 401);
    const token = randomHex(32), tokenHash = await hashToken(token);
    const expires = new Date(Date.now() + 30 * 86400000).toISOString();
    await env.DB.prepare("INSERT INTO sessions(id,user_id,token_hash,expires_at) VALUES(?,?,?,?)").bind(id(), user!.id, tokenHash, expires).run();
    return json({ ok: true }, 200, { "set-cookie": sessionCookie(token, 30 * 86400) });
  }

  if (path === "/api/auth/logout" && request.method === "POST") {
    const token = cookie(request, "poto_session");
    if (token) await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await hashToken(decodeURIComponent(token))).run();
    return json({ ok: true }, 200, { "set-cookie": sessionCookie("", 0) });
  }

  const user = await currentUser(request, env);
  if (path === "/api/me" && request.method === "GET") return user ? json({ user }) : fail("Sign in required.", 401);
  if (!user && request.method !== "GET") return fail("Sign in required.", 401);

  const profileMatch = path.match(/^\/api\/profiles\/([a-zA-Z0-9_]{3,24})$/);
  if (profileMatch && request.method === "GET") {
    const profile = await env.DB.prepare("SELECT id,username,display_name,country,bio,created_at FROM users WHERE username=? COLLATE NOCASE AND status='active'").bind(profileMatch[1]).first<any>();
    if (!profile) return fail("Profile not found.",404);
    const lockColumn = await hasCommentsLockedColumn(env) ? "p.comments_locked" : "0";
    const rows = await env.DB.prepare(`SELECT p.id,p.body,p.created_at,${lockColumn} AS comments_locked,u.username,u.display_name,u.country,
      (SELECT COUNT(*) FROM replies r WHERE r.post_id=p.id) AS reply_count
      FROM posts p JOIN users u ON u.id=p.user_id WHERE p.user_id=? ORDER BY p.created_at DESC LIMIT 100`).bind(profile.id).all();
    return json({profile,posts:rows.results});
  }

  if (path === "/api/notifications" && request.method === "GET") {
    if (!user) return fail("Sign in required.",401);
    if (!await hasNotificationsTable(env)) return json({notifications:[]});
    const rows = await env.DB.prepare(`SELECT n.id,n.kind,n.created_at,n.post_id,a.username AS actor_username,a.display_name AS actor_name
      FROM notifications n JOIN users a ON a.id=n.actor_id
      WHERE n.recipient_id=? ORDER BY n.created_at DESC LIMIT 50`).bind(user.id).all();
    return json({notifications:rows.results});
  }

  if (path === "/api/posts" && request.method === "GET") {
    const limit = Math.min(30, Math.max(1, Number(url.searchParams.get("limit") ?? 20) || 20));
    const before = url.searchParams.get("before");
    const beforeId = url.searchParams.get("beforeId");
    const hasCursor = Boolean(before && beforeId);
    const lockColumn = await hasCommentsLockedColumn(env) ? "p.comments_locked" : "0";
    const rows = await env.DB.prepare(`SELECT p.id,p.body,p.media_key,p.created_at,${lockColumn} AS comments_locked,u.username,u.display_name,u.country,(SELECT COUNT(*) FROM replies r WHERE r.post_id=p.id) AS reply_count
      FROM posts p JOIN users u ON u.id=p.user_id
      ${hasCursor ? "WHERE p.created_at < ? OR (p.created_at = ? AND p.id < ?)" : ""}
      ORDER BY p.created_at DESC,p.id DESC LIMIT ?`).bind(...(hasCursor ? [before, before, beforeId, limit] : [limit])).all();
    return json({ posts: rows.results });
  }

  if (path === "/api/me" && request.method === "PATCH") {
    if (!user) return fail("Sign in required.",401);
    const data=await bodyJson(request);
    if (!data || !validText(data.displayName,60) || !validText(data.username,24) || !/^[a-zA-Z0-9_]{3,24}$/.test(String(data.username).trim()) || !validText(data.country,80) || typeof data.bio!=="string" || data.bio.length>160) return fail("Check your profile details. Bio can be up to 160 characters.");
    try { await env.DB.prepare("UPDATE users SET display_name=?,username=?,country=?,bio=? WHERE id=?").bind(String(data.displayName).trim(),String(data.username).trim().toLowerCase(),String(data.country).trim(),data.bio.trim(),user!.id).run(); } catch { return fail("That username is already in use.",409); }
    return json({user:await currentUser(request,env)});
  }

  const postMatch = path.match(/^\/api\/posts\/([a-f0-9-]+)$/i);
  if (postMatch && request.method === "GET") {
    const lockColumn = await hasCommentsLockedColumn(env) ? "p.comments_locked" : "0";
    const post = await env.DB.prepare(`SELECT p.id,p.body,p.created_at,${lockColumn} AS comments_locked,u.username,u.display_name,u.country,
      (SELECT COUNT(*) FROM replies r WHERE r.post_id=p.id) AS reply_count
      FROM posts p JOIN users u ON u.id=p.user_id WHERE p.id=?`).bind(postMatch[1]).first();
    return post ? json({ post }) : fail("Post not found.", 404);
  }
  if (postMatch && request.method === "PATCH") {
    if (!await hasCommentsLockedColumn(env)) return fail("Comment controls need the latest Poto database migration.", 503);
    const data = await bodyJson(request);
    if (!data || typeof data.commentsLocked !== "boolean") return fail("Choose whether comments should be locked.");
    const post = await env.DB.prepare("SELECT id,user_id FROM posts WHERE id=?").bind(postMatch[1]).first<{id:string;user_id:string}>();
    if (!post) return fail("Post not found.", 404);
    if (post.user_id !== user!.id) return fail("Only the post author can change comment settings.", 403);
    await env.DB.prepare("UPDATE posts SET comments_locked=? WHERE id=? AND user_id=?").bind(data.commentsLocked ? 1 : 0, postMatch[1], user!.id).run();
    return json({ ok: true, comments_locked: data.commentsLocked ? 1 : 0 });
  }

  if (postMatch && request.method === "DELETE") {
    const post = await env.DB.prepare("SELECT id,user_id,media_key FROM posts WHERE id=?").bind(postMatch[1]).first<{id:string;user_id:string;media_key:string|null}>();
    if (!post) return fail("Post not found.", 404);
    if (post.user_id !== user!.id) return fail("You can only delete your own posts.", 403);
    await env.DB.prepare("DELETE FROM posts WHERE id=? AND user_id=?").bind(postMatch[1], user!.id).run();
    if (post.media_key && env.MEDIA) {
      try { await env.MEDIA.delete(post.media_key); }
      catch (error) { console.error("Poto post media cleanup failed:", error instanceof Error ? error.message : String(error)); }
    }
    return json({ ok: true, deleted: postMatch[1] });
  }

  if (path === "/api/posts" && request.method === "POST") {
    if (!user) return fail("Sign in required.", 401);
    const data = await bodyJson(request);
    if (!data || !validText(data.body, 500)) return fail("A post must contain 1–500 characters.");
    const allowed = await enforceUserAction(env, user!.id, "post");
    if (!allowed.ok) return fail(allowed.message ?? "Action temporarily unavailable.", 429, { retryAfter: allowed.retryAfter });
    const postId = id();
    await env.DB.batch([
      env.DB.prepare("INSERT INTO posts(id,user_id,body) VALUES(?,?,?)").bind(postId, user!.id, data.body.trim()),
      env.DB.prepare("UPDATE users SET last_post_at=? WHERE id=?").bind(now(), user!.id)
    ]);
    await notifyMentions(env, data.body.trim(), user!.id, postId, "post");
    return json({ ok: true, id: postId }, 201);
  }

  const replyMatch = path.match(/^\/api\/posts\/([a-f0-9-]+)\/replies$/i);
  if (replyMatch && request.method === "GET") {
    const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") ?? 30) || 30));
    const rows = await env.DB.prepare("SELECT r.id,r.body,r.created_at,u.username,u.display_name FROM replies r JOIN users u ON u.id=r.user_id WHERE r.post_id=? ORDER BY r.created_at ASC LIMIT ?")
      .bind(replyMatch[1], limit).all();
    return json({ replies: rows.results });
  }
  if (replyMatch && request.method === "POST") {
    if (!user) return fail("Sign in required.", 401);
    const data = await bodyJson(request);
    if (!data || !validText(data.body, 500)) return fail("A reply must contain 1–500 characters.");
    const lockColumn = await hasCommentsLockedColumn(env) ? "comments_locked" : "0";
    const exists = await env.DB.prepare(`SELECT id,${lockColumn} AS comments_locked FROM posts WHERE id=?`).bind(replyMatch[1]).first<{id:string;comments_locked:number}>();
    if (!exists) return fail("Post not found.", 404);
    if (exists.comments_locked) return fail("The author has locked replies on this post.", 403, { comments_locked: true });
    const allowed = await enforceUserAction(env, user!.id, "reply");
    if (!allowed.ok) return fail(allowed.message ?? "Action temporarily unavailable.", 429, { retryAfter: allowed.retryAfter });
    const replyId = id();
    await env.DB.batch([
      env.DB.prepare("INSERT INTO replies(id,post_id,user_id,body) VALUES(?,?,?,?)").bind(replyId, replyMatch[1], user!.id, data.body.trim()),
      env.DB.prepare("UPDATE user_daily_limits SET last_reply_at=? WHERE user_id=? AND day_key=?").bind(Math.floor(Date.now() / 1000), user!.id, dayKey())
    ]);
    const postOwner = await env.DB.prepare("SELECT user_id FROM posts WHERE id=?").bind(replyMatch[1]).first<{user_id:string}>();
    if (postOwner && postOwner.user_id !== user!.id && await hasNotificationsTable(env)) {
      await env.DB.prepare("INSERT INTO notifications(id,recipient_id,actor_id,post_id,kind,created_at) VALUES(?,?,?,?,?,?)")
        .bind(id(), postOwner.user_id, user!.id, replyMatch[1], "reply", now()).run();
    }
    await notifyMentions(env, data.body.trim(), user!.id, replyMatch[1], "reply");
    return json({ ok: true, id: replyId }, 201);
  }

  if (path === "/api/search" && request.method === "GET") {
    if (env.POTO_SEARCH_LIMITER) {
      const allowed = await env.POTO_SEARCH_LIMITER.limit({ key: user?.id ?? ip });
      if (!allowed.success) return fail("Search limit reached. Please wait a moment before searching again.", 429, { retryAfter: 60 });
    }
    const q = (url.searchParams.get("q") ?? "").trim().slice(0, 80);
    if (!q) return json({ accounts: [], posts: [] });
    const handleQuery = q.replace(/^@/, "").toLowerCase();
    const accounts = await env.DB.prepare(`SELECT id,username,display_name,country,bio FROM users
      WHERE username LIKE ? COLLATE NOCASE OR display_name LIKE ? COLLATE NOCASE
      ORDER BY CASE WHEN username = ? COLLATE NOCASE THEN 0 WHEN username LIKE ? COLLATE NOCASE THEN 1 ELSE 2 END, username COLLATE NOCASE
      LIMIT 20`).bind(`%${handleQuery}%`, `%${q}%`, handleQuery, `${handleQuery}%`).all();
    const lockColumn = await hasCommentsLockedColumn(env) ? "p.comments_locked" : "0";
    const rows = await env.DB.prepare(`SELECT p.id,p.body,p.created_at,${lockColumn} AS comments_locked,u.username,u.display_name,u.country,
      (SELECT COUNT(*) FROM replies r WHERE r.post_id=p.id) AS reply_count
      FROM posts p JOIN users u ON u.id=p.user_id
      WHERE p.body LIKE ? COLLATE NOCASE ORDER BY p.created_at DESC LIMIT 100`)
      .bind(`%${q}%`).all();
    return json({ accounts: accounts.results, posts: rows.results });
  }
  return fail("Not found.", 404);
}

export default {
  async fetch(request: Request, env: Env) {
    const response = await handle(request, env).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      console.error("Poto API request failed:", new URL(request.url).pathname, message);
      return fail("Something went wrong. Please try again.", 500);
    });
    const headers = new Headers(response.headers);
    const origin = request.headers.get("Origin");
    if (origin === env.APP_ORIGIN) {
      headers.set("access-control-allow-origin", env.APP_ORIGIN);
      headers.set("access-control-allow-credentials", "true");
      headers.set("vary", "Origin");
    }
    headers.set("x-content-type-options", "nosniff");
    headers.set("referrer-policy", "no-referrer");
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
  },
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil((async () => {
      const cutoff = new Date(Date.now() - 30 * 86400000).toISOString();
      const expired = await env.DB.prepare("SELECT id FROM users WHERE last_post_at <= ? LIMIT 100").bind(cutoff).all<{id:string}>();
      for (const row of expired.results) {
        if (env.MEDIA) {
          let cursor: string | undefined;
          do {
            const objects = await env.MEDIA.list({ prefix: `users/${row.id}/`, limit: 1000, cursor });
            if (objects.objects.length) await env.MEDIA.delete(objects.objects.map(o => o.key));
            cursor = objects.truncated ? objects.cursor : undefined;
          } while (cursor);
        }
        await env.DB.prepare("DELETE FROM users WHERE id=?").bind(row.id).run();
      }
      await env.DB.prepare("DELETE FROM sessions WHERE expires_at <= ?").bind(now()).run();
      await env.DB.prepare("DELETE FROM ip_rate_limits WHERE window_start < ?").bind(Math.floor(Date.now()/1000)-86400).run();
    })());
  }
};
