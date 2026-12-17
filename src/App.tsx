import { useEffect, useMemo, useState } from "react";
import { AuthPage, EditProfileModal, type PotoUser } from "./Auth";
import {
  Home, Search, Bell, Mail, UserRound, MoreHorizontal, Settings, Lock, Unlock, Trash2,
  MapPin, MessageCircle, Plus, X, Send, Globe2, ExternalLink, Cookie, LifeBuoy
} from "lucide-react";

type Scope = "For you" | "Near You" | "World";
type Post = {
  id: string | number; name: string; username: string; country: string;
  initials: string; color: string; time: string; body: string;
  replies: number; image?: string; createdAt?: string; commentsLocked?: boolean;
};

const scopes: Scope[] = ["For you", "Near You", "World"];
const avatarColors = ["#f5d8d4", "#e9e2d8", "#e7def1", "#dce5f2", "#f1e4cf"];
const pageFromPath = () => {
  const path = window.location.pathname.replace(/\/$/, "") || "/";
  if (path === "/about") return "about";
  if (path === "/terms") return "terms";
  if (path === "/privacy") return "privacy";
  if (path === "/cookies") return "cookies";
  if (path === "/support") return "support";
  if (path === "/community") return "community";
  if (path.startsWith("/u/") && /^[a-zA-Z0-9_]{3,24}$/.test(path.slice(3))) return "profile";
  return "home";
};


function relativeTime(value?: string) {
  if (!value) return "just now";
  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "just now";
  const seconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (seconds < 10) return "just now";
  if (seconds < 60) return `${seconds} secs ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks} wk${weeks === 1 ? "" : "s"} ago`;
  return new Date(timestamp).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function VerifiedBadge() {
  return <svg className="verified-badge" viewBox="0 0 24 24" role="img" aria-label="Verified Poto account">
    <path fill="currentColor" d="M12 1.25 14.2 2.6l2.58-.08 1.35 2.2 2.2 1.35-.08 2.58L21.6 11l-1.35 2.2.08 2.58-2.2 1.35-1.35 2.2-2.58-.08L12 20.6l-2.2-1.35-2.58.08-1.35-2.2-2.2-1.35.08-2.58L2.4 11l1.35-2.2-.08-2.58 2.2-1.35 1.35-2.2 2.58.08z" />
    <path d="m7.7 11.9 2.65 2.65 5.95-5.95" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}

function Avatar({ initials, color }: { initials: string; color: string }) {
  return <div className="avatar" style={{ background: color }}>{initials}</div>;
}

function PostSkeleton() {
  return <article className="post skeleton-post" aria-hidden="true">
    <div className="skeleton-avatar skeleton-shimmer" />
    <div className="post-content">
      <div className="skeleton-meta"><span className="skeleton-shimmer skeleton-name" /><span className="skeleton-shimmer skeleton-handle" /><span className="skeleton-shimmer skeleton-time" /></div>
      <div className="skeleton-line skeleton-shimmer" />
      <div className="skeleton-line skeleton-line-short skeleton-shimmer" />
      <div className="skeleton-actions"><span className="skeleton-shimmer" /><span className="skeleton-shimmer" /></div>
    </div>
  </article>;
}

function FeedSkeleton() {
  return <div className="feed-skeleton" role="status" aria-label="Loading posts">
    {Array.from({ length: 4 }, (_, i) => <PostSkeleton key={i} />)}
    <span className="sr-only">Loading posts…</span>
  </div>;
}

function App() {
  const [isLoading, setIsLoading] = useState(true);

  const [user, setUser] = useState<PotoUser | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  useEffect(() => { fetch(`${""}/api/me`, { credentials: "include" }).then(r => r.ok ? r.json() : null).then(d => { if (d?.user) setUser(d.user); }).catch(() => {}); }, []);
  const [scope, setScope] = useState<Scope>("For you");
  const [posts, setPosts] = useState<Post[]>([]);
  const [feedError, setFeedError] = useState("");
  const [composerOpen, setComposerOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [activePage, setActivePage] = useState<"home" | "search" | "notifications" | "messages" | "profile" | "account" | "about" | "terms" | "privacy" | "cookies" | "support" | "community">(pageFromPath);
  const [theme, setTheme] = useState<"light" | "dark">(() => window.localStorage.getItem("poto-theme") === "dark" ? "dark" : "light");
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [isPotoInstalled, setIsPotoInstalled] = useState(false);
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true;
    setIsPotoInstalled(standalone);
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as any);
    };
    const onInstalled = () => { setIsPotoInstalled(true); setInstallPrompt(null); };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  async function installPoto() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice?.outcome === "accepted") setInstallPrompt(null);
  }
  useEffect(() => { document.documentElement.dataset.theme = theme; window.localStorage.setItem("poto-theme", theme); }, [theme]);
  useEffect(() => {
    const paths: Record<string, string> = { home: "/", about: "/about", terms: "/terms", privacy: "/privacy", cookies: "/cookies", support: "/support", community: "/community" };
    if (window.location.pathname.startsWith("/p/") || activePage === "profile") return;
    const nextPath = paths[activePage] || "/";
    if (window.location.pathname !== nextPath) window.history.pushState({}, "", nextPath);
    const titles: Record<string, string> = { home: "Poto — Just say it.", about: "About Poto — Just say it.", terms: "Terms of Service — Poto", privacy: "Privacy Policy — Poto", cookies: "Cookie Policy — Poto", support: "Support — Poto", community: "Community Guidelines — Poto" };
    const descriptions: Record<string, string> = { home: "Poto is a place for thoughts and real conversations. Read openly, share what you think and join the conversation.", about: "Learn about Poto, a simple text-first social space for thoughts and real conversations.", terms: "Read the Terms of Service for using Poto.", privacy: "Learn how Poto collects, uses and protects account information and public content.", cookies: "Learn how Poto uses essential cookies and browser storage.", support: "Contact Poto support by WhatsApp or email.", community: "The community guidelines for respectful, safe and thoughtful conversations on Poto." };
    document.title = titles[activePage] || titles.home;
    document.querySelector('meta[name="description"]')?.setAttribute("content", descriptions[activePage] || descriptions.home);
    document.querySelector('link[rel="canonical"]')?.setAttribute("href", `https://potoapp.pages.dev${nextPath}`);
    document.querySelector('meta[property="og:url"]')?.setAttribute("content", `https://potoapp.pages.dev${nextPath}`);
    document.querySelector('meta[property="og:title"]')?.setAttribute("content", titles[activePage] || titles.home);
    document.querySelector('meta[property="og:description"]')?.setAttribute("content", descriptions[activePage] || descriptions.home);
  }, [activePage]);
  const [profileView, setProfileView] = useState<any>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  async function openUserProfile(username: string) {
    const handle = username.replace(/^@/, "").trim();
    if (!handle) return;
    setProfileView(null); setReplyTo(null); setProfileLoading(true); setActivePage("profile");
    window.history.pushState({}, "", "/u/" + encodeURIComponent(handle));
    try {
      const response = await fetch("/api/profiles/" + encodeURIComponent(handle), { credentials: "include" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not load this profile.");
      setProfileView({ profile: data.profile, posts: (data.posts || []).map((p: any, i: number) => ({ id:p.id,name:p.display_name,username:p.username,country:p.country,initials:(p.display_name || p.username).split(/\s+/).slice(0,2).map((v:string)=>v[0]).join("").toUpperCase(),color:avatarColors[i % avatarColors.length],time:relativeTime(p.created_at),createdAt:p.created_at,body:p.body,replies:Number(p.reply_count || 0),commentsLocked:Boolean(p.comments_locked) })) });
    } catch (error) { setProfileView({ error: error instanceof Error ? error.message : "Could not load this profile." }); }
    finally { setProfileLoading(false); }
  }
  const openProfile = () => { if (!user) { setAuthOpen(true); return; } openUserProfile(user.username); };
  useEffect(() => { const match = window.location.pathname.match(/^\/u\/([a-zA-Z0-9_]{3,24})\/?$/); if (match) void openUserProfile(decodeURIComponent(match[1])); }, []);
  useEffect(() => {
    if (activePage !== "notifications" || !user) { if (!user) setNotifications([]); return; }
    fetch("/api/notifications", { credentials: "include" }).then(async response => { const data=await response.json().catch(()=>({})); if(!response.ok) throw new Error(data.error || "Could not load notifications."); return data; }).then(data => setNotifications(Array.isArray(data.notifications) ? data.notifications : [])).catch(error => flash(error instanceof Error ? error.message : "Could not load notifications."));
  }, [activePage, user]);
  const [search, setSearch] = useState("");
  const [searchAccounts, setSearchAccounts] = useState<any[]>([]);
  const [searchPosts, setSearchPosts] = useState<Post[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [replyTo, setReplyTo] = useState<Post | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replies, setReplies] = useState<any[]>([]);
  const [repliesLoading, setRepliesLoading] = useState(false);
  const [cookieChoice, setCookieChoice] = useState<string>(() => window.localStorage.getItem("poto-cookie-choice") || "");
  const [notice, setNotice] = useState("");
  const requireAccount = () => { if (!user) { setAuthOpen(true); return false; } return true; };

  useEffect(() => {
    let active = true;
    fetch(`${""}/api/posts?limit=30`, { credentials: "include" })
      .then(async response => {
        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.error || `Could not load posts (HTTP ${response.status}).`);
        }
        return response.json();
      })
      .then(data => {
        if (active && Array.isArray(data?.posts)) {
          setFeedError("");
          setPosts(data.posts.map((p: any, i: number) => ({
          id: p.id, name: p.display_name, username: p.username, country: p.country,
          initials: p.display_name.split(/\s+/).slice(0, 2).map((v: string) => v[0]).join("").toUpperCase(),
          color: avatarColors[i % avatarColors.length], time: relativeTime(p.created_at), createdAt: p.created_at, body: p.body, replies: Number(p.reply_count || 0), commentsLocked: Boolean(p.comments_locked)
          })));
        }
      })
      .catch(error => { if (active) setFeedError(error instanceof Error ? error.message : "Could not load posts."); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (activePage !== "search") return;
    const term = search.trim();
    if (!term) { setSearchAccounts([]); setSearchPosts([]); setSearchError(""); setSearchLoading(false); return; }
    let active = true;
    const controller = new AbortController();
    setSearchLoading(true);
    setSearchError("");
    const timeout = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { credentials: "include", signal: controller.signal });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || "Search could not be completed.");
        if (!active) return;
        setSearchAccounts(Array.isArray(data.accounts) ? data.accounts : []);
        setSearchPosts((Array.isArray(data.posts) ? data.posts : []).map((p: any, i: number) => ({
          id: p.id, name: p.display_name, username: p.username, country: p.country,
          initials: (p.display_name || p.username).split(/\s+/).slice(0, 2).map((v: string) => v[0]).join("").toUpperCase(),
          color: avatarColors[i % avatarColors.length], time: relativeTime(p.created_at), createdAt: p.created_at,
          body: p.body, replies: Number(p.reply_count || 0), commentsLocked: Boolean(p.comments_locked)
        })));
      } catch (error) {
        if (active && !(error instanceof Error && error.name === "AbortError")) setSearchError(error instanceof Error ? error.message : "Search failed.");
      } finally { if (active) setSearchLoading(false); }
    }, 220);
    return () => { active = false; window.clearTimeout(timeout); controller.abort(); };
  }, [search, activePage]);

  const visiblePosts = useMemo(() => {
    let result = [...posts];
    if (scope === "Near You") result = result.filter(p => ["Kenya", "Uganda", "Tanzania", "Rwanda", "Burundi", "South Sudan"].includes(p.country));
    if (scope === "World") result = result.filter(p => !["Kenya", "Uganda", "Tanzania"].includes(p.country));
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter(p => `${p.name} ${p.username} ${p.country} ${p.body}`.toLowerCase().includes(q));
    }
    return result;
  }, [posts, scope, search]);

  function flash(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 2400);
  }
  async function publish() {
    if (!requireAccount()) return;
    const body = draft.trim();
    if (!body || !user) return;
    try {
      const response = await fetch(`${""}/api/posts`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ body }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not publish your post.");
      setPosts(current => [{ id: data.id, name: user.display_name, username: user.username, country: user.country, initials: user.display_name.split(/\s+/).slice(0,2).map(v => v[0]).join("").toUpperCase(), color: avatarColors[0], time: "just now", createdAt: new Date().toISOString(), body, replies: 0, commentsLocked: false }, ...current]);
      setDraft(""); setComposerOpen(false); setActivePage("home"); setScope("For you"); flash("Your thought is out there.");
    } catch (error) { flash(error instanceof Error ? error.message : "Could not publish your post."); }
  }
  async function openReplies(post: Post) {
    setReplyTo(post);
    setReplyText("");
    setReplies([]);
    setRepliesLoading(true);
    try {
      const response = await fetch(`/api/posts/${post.id}/replies?limit=100`, { credentials: "include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load replies.");
      setReplies(Array.isArray(data.replies) ? data.replies : []);
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not load replies.");
    } finally { setRepliesLoading(false); }
  }

  useEffect(() => {
    const match = window.location.pathname.match(/^\/p\/([a-f0-9-]+)\/?$/i);
    if (!match) return;
    fetch(`/api/posts/${match[1]}`, { credentials: "include" })
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        const p = data?.post;
        if (!p) return;
        const post: Post = { id: p.id, name: p.display_name, username: p.username, country: p.country, initials: p.display_name.split(/\s+/).slice(0,2).map((v: string) => v[0]).join("").toUpperCase(), color: avatarColors[0], time: relativeTime(p.created_at), createdAt: p.created_at, body: p.body, replies: Number(p.reply_count || 0), commentsLocked: Boolean(p.comments_locked) };
        setPosts(current => [post, ...current.filter(item => item.id !== post.id)]);
        openReplies(post);
      }).catch(() => {});
  }, []);

  async function openNotificationPost(postId: string) {
    try {
      const response = await fetch("/api/posts/" + postId, { credentials: "include" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.post) throw new Error(data.error || "This post is no longer available.");
      const p=data.post;
      const post: Post={id:p.id,name:p.display_name,username:p.username,country:p.country,initials:(p.display_name || p.username).split(/\s+/).slice(0,2).map((v:string)=>v[0]).join("").toUpperCase(),color:avatarColors[0],time:relativeTime(p.created_at),createdAt:p.created_at,body:p.body,replies:Number(p.reply_count || 0),commentsLocked:Boolean(p.comments_locked)};
      await openReplies(post);
    } catch(error) { flash(error instanceof Error ? error.message : "Could not open this post."); }
  }
  async function sendReply() {
    if (!requireAccount()) return;
    if (!replyText.trim() || !replyTo) return;
    try {
      const response = await fetch(`${""}/api/posts/${replyTo.id}/replies`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ body: replyText.trim() }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not publish your reply.");
      setPosts(current => current.map(post => post.id === replyTo.id ? { ...post, replies: post.replies + 1 } : post));
      setReplyText("");
      const refreshed = await fetch(`/api/posts/${replyTo.id}/replies?limit=100`, { credentials: "include" });
      const refreshedData = await refreshed.json().catch(() => ({}));
      if (refreshed.ok && Array.isArray(refreshedData.replies)) setReplies(refreshedData.replies);
      flash("Reply added.");
    } catch (error) { flash(error instanceof Error ? error.message : "Could not reply."); }
  }


  async function deletePost(post: Post) {
    if (!user || post.username.toLowerCase() !== user.username.toLowerCase()) return;
    const confirmed = window.confirm("Delete this post? This also permanently deletes its replies. This cannot be undone.");
    if (!confirmed) return;
    try {
      const response = await fetch(`/api/posts/${post.id}`, { method: "DELETE", credentials: "include" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not delete this post.");
      setPosts(current => current.filter(item => item.id !== post.id));
      setSearchPosts(current => current.filter(item => item.id !== post.id));
      if (replyTo?.id === post.id) setReplyTo(null);
      flash("Post deleted.");
    } catch (error) {
      flash(error instanceof Error ? error.message : "Could not delete this post.");
    }
  }

  async function toggleComments(post: Post) {
    if (!user || post.username.toLowerCase() !== user.username.toLowerCase()) return;
    const next = !post.commentsLocked;
    try {
      const response = await fetch(`/api/posts/${post.id}`, { method: "PATCH", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify({ commentsLocked: next }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update comment settings.");
      setPosts(current => current.map(item => item.id === post.id ? { ...item, commentsLocked: next } : item));
      if (replyTo?.id === post.id) setReplyTo({ ...post, commentsLocked: next });
      flash(next ? "Replies locked. People can still read existing replies." : "Replies unlocked.");
    } catch (error) { flash(error instanceof Error ? error.message : "Could not update comment settings."); }
  }
  async function sharePost(post: Post) {
    const url = `${window.location.origin}/p/${post.id}`;
    const copyLink = async () => {
      try {
        if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(url);
        else {
          const field = document.createElement("textarea");
          field.value = url; field.setAttribute("readonly", "");
          field.style.position = "fixed"; field.style.opacity = "0";
          document.body.appendChild(field); field.select();
          const copied = document.execCommand("copy"); field.remove();
          if (!copied) throw new Error("Copy unavailable");
        }
        flash("Post link copied.");
      } catch { flash("Could not copy the link. Open the post and copy its address."); }
    };
    if (navigator.share) {
      try { await navigator.share({ title: `${post.name} on Poto`, text: post.body, url }); return; }
      catch (error) { if (error instanceof Error && error.name === "AbortError") return; }
    }
    await copyLink();
  }
  function chooseCookies(choice: "accepted" | "rejected") {
    window.localStorage.setItem("poto-cookie-choice", choice);
    setCookieChoice(choice);
  }

  const navItems = [
    { id: "home" as const, label: "Home", icon: Home },
    { id: "search" as const, label: "Explore", icon: Search },
    { id: "notifications" as const, label: "Notifications", icon: Bell },
    { id: "messages" as const, label: "Messages", icon: Mail },
    { id: "profile" as const, label: "Profile", icon: UserRound },
  ];

  return <div className="app-shell">
    <aside className="left-rail">
      <button className="brand" onClick={() => setActivePage("home")} aria-label="Poto home"><img src="/logo.jpg" alt="Poto" /><span>poto</span></button>
      <nav className="primary-nav" aria-label="Main navigation">
        {navItems.map(({ id, label, icon: Icon }) => <button key={id} className={activePage === id ? "nav-item active" : "nav-item"} onClick={() => id === "profile" ? openProfile() : setActivePage(id)}><Icon size={25} strokeWidth={activePage === id ? 2.5 : 1.8} /><span>{label}</span></button>)}
      </nav>
      <button className="compose-button" onClick={() => { if (requireAccount()) setComposerOpen(true); }}>Post</button>
      <button className="account-settings-shortcut" onClick={() => setActivePage("account")} aria-label="Account settings" title="Account settings"><Settings size={19} /><span>Settings</span></button><button className="account-chip" onClick={openProfile}><div className="mini-avatar">{user?.display_name?.[0] || "?"}</div><div><strong>{user?.display_name || "Guest"}</strong><span>@{user?.username || "guest"}</span></div><MoreHorizontal size={19} /></button>
    </aside>

    <main className="main-column">
      <header className="mobile-topbar">
        <button className="mobile-avatar" onClick={openProfile}>Y</button>
        <button className="mobile-brand" onClick={() => setActivePage("home")}><img src="/logo.jpg" alt="Poto" /></button>
        <button className="mobile-more" onClick={() => setActivePage("account")} aria-label="Account settings" title="Account settings"><Settings /></button>
      </header>

      {activePage === "home" && <>
        <div className="timeline-header"><h1>Home</h1><button aria-label="Timeline options" onClick={() => flash("You're viewing the latest conversations.")}><MoreHorizontal /></button></div>
        <div className="scope-tabs" role="tablist" aria-label="Timeline">
          {scopes.map(item => <button key={item} role="tab" aria-selected={scope === item} className={scope === item ? "scope-tab selected" : "scope-tab"} onClick={() => setScope(item)}>{item}</button>)}
        </div>
        <section className="compose-inline">
          <Avatar initials="Y" color={avatarColors[0]} />
          <div className="compose-inline-main">
            <button className="compose-prompt" onClick={() => { if (requireAccount()) setComposerOpen(true); }}>What is happening?</button>
            <div className="compose-inline-bottom"><span><Globe2 size={14} /> Everyone can read</span><button onClick={() => { if (requireAccount()) setComposerOpen(true); }}>Post</button></div>
          </div>
        </section>
        <section className="feed-list" aria-label="Posts">
          {isLoading ? <FeedSkeleton /> : feedError ? <div className="empty-state"><h3>Posts could not load</h3><p>{feedError}</p><button onClick={() => window.location.reload()}>Try again</button></div> : visiblePosts.map(post => <article className="post" key={post.id}>
            <Avatar initials={post.initials} color={post.color} />
            <div className="post-content">
              <div className="post-meta"><div className="post-author"><button className="post-author-name profile-link" onClick={() => openUserProfile(post.username)}><strong>{post.name}</strong>{post.username.toLowerCase() === "potoapp" && <VerifiedBadge />}</button><button className="profile-handle-link" onClick={() => openUserProfile(post.username)}>@{post.username}</button></div><time>{post.createdAt ? relativeTime(post.createdAt) : post.time}</time>{user?.username?.toLowerCase() === post.username.toLowerCase() && <button className="more-button" aria-label={post.commentsLocked ? "Unlock replies" : "Lock replies"} onClick={() => toggleComments(post)} title={post.commentsLocked ? "Unlock replies" : "Lock replies"}>{post.commentsLocked ? <Unlock size={17} /> : <Lock size={17} />}</button>}{user?.username?.toLowerCase() === post.username.toLowerCase() && <button className="more-button delete-post-button" aria-label="Delete post" title="Delete post" onClick={() => deletePost(post)}><Trash2 size={17} /></button>}</div>
              <p className="post-body">{post.body}</p>
              {post.image && <img className="post-image" src={post.image} alt="Post attachment" />}
              <div className="post-actions"><button onClick={() => openReplies(post)}><MessageCircle size={18} /><span>{post.replies}</span></button>{post.commentsLocked && <span className="locked-label"><Lock size={12}/> Locked</span>}<button onClick={() => sharePost(post)}><Send size={17} /><span>Share</span></button></div>
            </div>
          </article>)}
          {visiblePosts.length === 0 && <div className="empty-state"><Search /><h3>No conversations found</h3><p>Try another search or explore a different feed.</p></div>}
        </section>
      </>}

      {activePage === "search" && <section className="page-section"><div className="timeline-header"><h1>Explore</h1></div><div className="search-box"><Search size={19} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search words or @username" autoFocus /></div>{searchLoading && <p className="section-label">SEARCHING…</p>}{searchError && <div className="empty-state"><p>{searchError}</p></div>}{searchAccounts.length > 0 && <><p className="section-label">ACCOUNTS</p><div className="search-account-list">{searchAccounts.map(account => <article className="search-account" key={account.id} role="button" tabIndex={0} onClick={() => openUserProfile(account.username)} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") openUserProfile(account.username); }}><Avatar initials={(account.display_name || account.username).split(/\s+/).slice(0,2).map((v: string) => v[0]).join("").toUpperCase()} color={avatarColors[0]} /><div><strong className="search-account-name">{account.display_name}{account.username.toLowerCase() === "potoapp" && <VerifiedBadge />}</strong><span>@{account.username}</span><small>{account.bio || account.country}</small></div></article>)}</div></>}{searchPosts.length > 0 && <><p className="section-label">POSTS MATCHING “{search.trim()}”</p><div className="feed-list">{searchPosts.map(post => <article className="post" key={post.id}><Avatar initials={post.initials} color={post.color} /><div className="post-content"><div className="post-meta"><div className="post-author"><button className="post-author-name profile-link" onClick={() => openUserProfile(post.username)}><strong>{post.name}</strong>{post.username.toLowerCase() === "potoapp" && <VerifiedBadge />}</button><button className="profile-handle-link" onClick={() => openUserProfile(post.username)}>@{post.username}</button></div><time>{post.createdAt ? relativeTime(post.createdAt) : post.time}</time>{user?.username?.toLowerCase() === post.username.toLowerCase() && <button className="more-button delete-post-button" aria-label="Delete post" title="Delete post" onClick={() => deletePost(post)}><Trash2 size={17} /></button>}</div><p className="post-body">{post.body}</p><div className="post-actions"><button onClick={() => openReplies(post)}><MessageCircle size={18} /><span>{post.replies}</span></button>{post.commentsLocked && <span className="locked-label"><Lock size={12}/> Replies locked</span>}</div></div></article>)}</div></>}{!searchLoading && !searchError && search.trim() && searchAccounts.length === 0 && searchPosts.length === 0 && <div className="empty-state"><Search /><h3>No results found</h3><p>Try another word or username.</p></div>}{!search.trim() && <div className="empty-state"><Search /><h3>Find people and conversations</h3><p>Search by a handle, account name or words in a post.</p></div>}</section>}
      {activePage === "account" && <section className="account-settings"><div className="timeline-header"><h1>Account settings</h1><button onClick={() => user ? setActivePage("profile") : setActivePage("home")}>Back</button></div><div className="settings-group"><h2>Appearance</h2><p>Choose how Poto looks on this device.</p><div className="theme-options"><button className={theme === "light" ? "theme-option selected" : "theme-option"} onClick={() => setTheme("light")}><span className="theme-preview light-preview" />Light</button><button className={theme === "dark" ? "theme-option selected" : "theme-option"} onClick={() => setTheme("dark")}><span className="theme-preview dark-preview" />Dark</button></div></div><p className="settings-note">Your appearance preference is saved on this device.</p><div className="settings-group install-poto-settings"><h2>Install Poto</h2><p>Put Poto on your home screen for a cleaner, app-like experience.</p>{isPotoInstalled ? <p className="install-status">Poto is installed on this device.</p> : installPrompt ? <button className="install-poto-button" onClick={() => void installPoto()}>Install Poto</button> : <p className="install-help">On Android, open your browser menu and choose <strong>Install app</strong> or <strong>Add to Home screen</strong>. On iPhone or iPad, open Poto in Safari, tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>.</p>}</div><div className="settings-group"><h2>About Poto</h2><p>Learn more, get help or read our policies.</p><div className="settings-links"><button onClick={() => setActivePage("about")}>About Poto</button><button onClick={() => setActivePage("community")}>Community Guidelines</button><button onClick={() => setActivePage("support")}>Support</button><button onClick={() => setActivePage("terms")}>Terms of Service</button><button onClick={() => setActivePage("privacy")}>Privacy Policy</button><button onClick={() => setActivePage("cookies")}>Cookie Policy</button><button onClick={() => { setCookieChoice(""); setActivePage("home"); }}>Cookie settings</button></div></div></section>}
      {(["about","terms","privacy","cookies","support","community"] as const).includes(activePage as any) && <section className="info-page">
        <div className="timeline-header"><h1>{({about:"About Poto",terms:"Terms of Service",privacy:"Privacy Policy",cookies:"Cookie Policy",support:"Support",community:"Community Guidelines"})[activePage as "about"|"terms"|"privacy"|"cookies"|"support"|"community"]}</h1><button onClick={() => setActivePage("home")}>Home</button></div>
        {activePage === "about" && <div className="info-content"><img className="info-logo" src="/logo.jpg" alt="Poto logo"/><p className="info-kicker">A place for thoughts and real conversations</p><h2>Just say it.</h2><p>Poto is a simple, text-first social space built around one idea: people should be able to share what they think and have thoughtful conversations without chasing likes, follower counts or algorithmic popularity contests.</p><h3>Why Poto exists</h3><p>Social platforms can make ordinary conversation feel like a performance. Poto takes a quieter approach. Write a thought, read what other people are saying, and reply when you have something meaningful to add. The focus is on words and the people behind them.</p><h3>How it works</h3><ul><li><strong>Read openly.</strong> Public posts and their replies can be read without creating an account.</li><li><strong>Post with an account.</strong> Create an account to publish your own thoughts and join conversations.</li><li><strong>Choose your audience.</strong> Explore conversations from nearby communities and around the world.</li><li><strong>Control your conversations.</strong> Authors can lock or unlock replies on their own posts.</li><li><strong>Keep it human.</strong> Respectful disagreement is welcome; harassment, threats and abuse are not.</li></ul><h3>Our principles</h3><p>Clarity over clutter. Conversation over popularity. Privacy by design. A welcoming space for different backgrounds and perspectives.</p><h3>Who runs Poto?</h3><p>Poto is an independent project maintained by its creator. For questions, feedback, safety concerns or support, contact us through the Support page.</p><button className="info-primary" onClick={() => setActivePage("support")}>Contact support</button></div>}
        {activePage === "terms" && <div className="info-content"><p className="info-updated">Effective date: 17 December 2026</p><h2>Using Poto</h2><p>By accessing or using Poto, you agree to these Terms of Service. If you do not agree, do not use the service.</p><h3>Eligibility and accounts</h3><p>You must be able to enter into a binding agreement under the laws that apply to you. Provide accurate account information, keep your login credentials secure and do not impersonate another person. You are responsible for activity carried out through your account.</p><h3>Your content</h3><p>You retain ownership of the content you post. You give Poto a non-exclusive, worldwide, royalty-free licence to host, store, reproduce, display and distribute that content only as needed to operate, secure and improve the service. Public posts and replies are visible to the public and may be copied, indexed or shared by others.</p><h3>Acceptable use</h3><p>Do not use Poto to publish unlawful content, threats, targeted harassment, hate or incitement to violence; share another person's private information without permission; spam, manipulate or disrupt the service; attempt unauthorised access; distribute malware; or infringe intellectual-property or privacy rights.</p><h3>Moderation and availability</h3><p>We may remove content, restrict accounts or suspend access where reasonably necessary to protect users, comply with law or maintain the service. Authors may lock replies to their posts. We may change, suspend or discontinue features, and we do not guarantee uninterrupted availability or permanent storage.</p><h3>Third-party services and links</h3><p>Poto relies on infrastructure providers to host and operate the service. External websites and communication services are governed by their own terms and privacy practices.</p><h3>Disclaimers and liability</h3><p>Poto is provided on an “as available” basis to the extent permitted by law. Nothing in these terms excludes rights or liabilities that cannot lawfully be excluded. To the extent permitted by law, Poto is not responsible for user-generated content or indirect losses arising from use of the service.</p><h3>Changes and contact</h3><p>We may update these terms from time to time. The effective date above will change when we publish a revision. Questions can be sent to <a href="mailto:jonathanmwaniki07@gmail.com">jonathanmwaniki07@gmail.com</a>.</p></div>}
        {activePage === "privacy" && <div className="info-content"><p className="info-updated">Effective date: 17 December 2026</p><h2>Your privacy matters</h2><p>This policy explains how Poto handles personal information when you browse, create an account, publish content or contact support. Poto is designed so people can read public conversations without signing in.</p><h3>Information we collect</h3><ul><li><strong>Account details:</strong> username, email address, display name, country and password verifier data needed to create and secure your account.</li><li><strong>Profile and content:</strong> optional biography, public posts, replies and the dates they were created.</li><li><strong>Technical and security data:</strong> limited request and rate-limiting information used to prevent abuse, protect accounts and keep the service working.</li><li><strong>Support messages:</strong> information you choose to include when emailing or messaging us.</li></ul><h3>How we use information</h3><p>We use information to provide accounts, display public posts and replies, operate features, prevent spam and abuse, troubleshoot problems, respond to support requests and meet legal obligations.</p><h3>Public information</h3><p>Your username, display name, country, profile information, posts and replies may be visible to anyone. Public content can be copied, indexed by search engines or reshared by other people. Do not publish information you want to keep private.</p><h3>Service providers and sharing</h3><p>We use infrastructure providers, including Cloudflare, to host and deliver Poto and store operational data. Providers process information as needed to provide their services. We do not sell personal information. We may disclose information when required by law, to protect users or the service, or with your direction.</p><h3>Retention and security</h3><p>We retain account and content data while needed to operate Poto and meet legitimate legal or security needs. We use reasonable technical and organisational safeguards, but no online service can guarantee absolute security. Contact us if you believe your account has been compromised.</p><h3>Your choices and rights</h3><p>You can edit your display name, username, country and bio in your profile settings. Depending on applicable law, you may have rights to request access, correction, deletion, restriction or other handling of your personal data. Contact us to make a request. We may need to verify your identity before acting.</p><h3>Children</h3><p>Poto is not intended for children who are below the minimum age required to consent to online services in their jurisdiction. Do not create an account if you are not legally eligible to do so.</p><h3>International processing and changes</h3><p>Your information may be processed in countries where our infrastructure providers operate. We may update this policy and will revise the effective date when changes are published.</p><h3>Contact and complaints</h3><p>For privacy questions or requests, email <a href="mailto:jonathanmwaniki07@gmail.com">jonathanmwaniki07@gmail.com</a>. If you are in Kenya, you may also have the right to raise a complaint with the Office of the Data Protection Commissioner.</p></div>}
        {activePage === "cookies" && <div className="info-content"><p className="info-updated">Effective date: 17 December 2026</p><h2>Cookies and local storage</h2><p>Poto uses essential browser storage and cookies to make the service work, remember your preferences and protect account sessions.</p><h3>Essential technologies</h3><p>Authentication relies on a session cookie so you can stay signed in. Local storage remembers your light or dark appearance preference and your cookie-choice setting. These are necessary for the features you request.</p><h3>Optional analytics and advertising</h3><p>Poto does not currently use advertising cookies or third-party analytics cookies. If optional tracking is introduced, this policy and the cookie controls will be updated before those technologies are used.</p><h3>Your choice</h3><p>You can accept or reject optional cookies using the notice shown on your first visit. Essential session and preference storage may still be used because the service cannot operate without it. You can revisit your choice at any time using “Cookie settings” in the site footer.</p><button className="info-primary" onClick={() => { setCookieChoice(""); setActivePage("home"); }}>Review cookie choices</button></div>}
        {activePage === "community" && <div className="info-content"><p className="info-updated">Poto community standards</p><h2>Make room for good conversations</h2><p>Poto is built for open discussion. Different experiences and respectful disagreement make conversations useful. These guidelines help keep the space welcoming and safe.</p><h3>Be respectful</h3><p>Criticise ideas without attacking people. Do not harass, threaten, bully, stalk or target someone because of who they are or what they believe.</p><h3>No hate or incitement</h3><p>Do not promote hatred, dehumanisation, discrimination or violence against people or groups. Do not encourage self-harm or real-world violence.</p><h3>Protect privacy</h3><p>Do not publish private addresses, phone numbers, identity documents, financial details, private messages or other personal information without permission. Do not impersonate others.</p><h3>Keep it authentic</h3><p>Do not spam, flood conversations, manipulate engagement, run scams or mislead people about who you are. Do not use Poto to distribute malware or deceptive links.</p><h3>Share responsibly</h3><p>Only post content you have the right to share. Respect copyright, trademarks and other people's creative work. Add context when discussing sensitive or potentially harmful topics.</p><h3>Reporting and moderation</h3><p>If you see content that appears to break these guidelines, send the post link and a short explanation to <a href="mailto:jonathanmwaniki07@gmail.com">jonathanmwaniki07@gmail.com</a>. We may review reports, remove content or restrict accounts when reasonably necessary. Please do not use reports to silence respectful disagreement.</p><h3>Comment controls</h3><p>Authors may lock replies on their own posts. A locked conversation remains publicly readable, but new replies are disabled until the author unlocks it.</p><p>These guidelines may evolve as Poto grows. Serious or urgent safety concerns should be sent to support.</p></div>}
        {activePage === "support" && <div className="info-content"><p>Need help with your account, have feedback, or want to report content or a safety concern? Contact the Poto support team. Include your username and a clear description of the issue, but never send your password.</p><div className="support-actions"><a className="info-primary" href="https://wa.me/254103094894" target="_blank" rel="noreferrer"><LifeBuoy size={17}/> Chat on WhatsApp</a><a className="info-secondary" href="mailto:jonathanmwaniki07@gmail.com"><ExternalLink size={16}/> Email support</a></div><p className="support-contact"><strong>WhatsApp:</strong> +254 103 094 894<br/><strong>Email:</strong> jonathanmwaniki07@gmail.com</p><h3>Helpful details to include</h3><ul><li>Your Poto username, if you have an account.</li><li>The page or feature you were using.</li><li>What happened and what you expected to happen.</li><li>A screenshot, if it helps explain the problem. Hide private information first.</li></ul></div>}
      </section>}

      {activePage === "notifications" && <section className="page-section notifications-page"><div className="timeline-header"><h1>Notifications</h1></div>{!user ? <div className="empty-state"><Bell/><h3>Sign in to see notifications</h3><button onClick={() => setAuthOpen(true)}>Sign in</button></div> : notifications.length ? <div className="notification-list">{notifications.map(item => <button className="notification-item" key={item.id} onClick={() => openNotificationPost(item.post_id)}><span className="notification-icon"><Bell size={17}/></span><span><strong>{item.actor_name}</strong> {item.kind === "reply" ? "replied to your post" : item.kind === "mention_post" ? "tagged you in a post" : "mentioned you in a reply"}<small>@{item.actor_username} · {relativeTime(item.created_at)}</small><em>Open conversation →</em></span></button>)}</div> : <div className="empty-state"><Bell/><h3>No notifications yet</h3><p>Replies to your posts and mentions using @{user.username} will appear here.</p></div>}</section>}
      {activePage === "messages" && <section className="empty-page"><Mail /><h1>Messages</h1><p>Private messaging is coming later. For now, start a public conversation on the timeline.</p><button onClick={() => setActivePage("home")}>Back to Home</button></section>}
      {activePage === "profile" && <section className="profile-page"><div className="timeline-header"><h1>{profileView?.profile?.display_name || "Profile"}</h1><div className="profile-header-actions">{user && profileView?.profile?.username?.toLowerCase() === user.username.toLowerCase() && <><button onClick={() => setActivePage("account")} aria-label="Account settings"><Settings size={16}/> Settings</button><button className="edit-profile-button" onClick={() => setEditOpen(true)}>Edit profile</button></>}</div></div>{profileLoading ? <div className="empty-state">Loading profile…</div> : profileView?.error ? <div className="empty-state"><h3>Profile unavailable</h3><p>{profileView.error}</p><button onClick={() => setActivePage("search")}>Back to Explore</button></div> : profileView?.profile ? <><div className="profile-cover"></div><div className="profile-info"><Avatar initials={(profileView.profile.display_name || profileView.profile.username).split(/\s+/).slice(0,2).map((v:string)=>v[0]).join("").toUpperCase()} color={avatarColors[0]}/><h2>{profileView.profile.display_name}{profileView.profile.username.toLowerCase() === "potoapp" && <VerifiedBadge/>}</h2><span className="profile-handle">@{profileView.profile.username}</span><p className={profileView.profile.bio ? "profile-bio" : "profile-bio profile-bio-empty"}>{profileView.profile.bio || "No bio yet."}</p><small>{profileView.profile.country}</small></div><div className="profile-tabs">Posts</div><div className="feed-list">{profileView.posts.map((post:Post)=><article className="post" key={post.id}><Avatar initials={post.initials} color={post.color}/><div className="post-content"><div className="post-meta"><div className="post-author"><button className="post-author-name profile-link" onClick={() => openUserProfile(post.username)}><strong>{post.name}</strong>{post.username.toLowerCase() === "potoapp" && <VerifiedBadge/>}</button><button className="profile-handle-link" onClick={() => openUserProfile(post.username)}>@{post.username}</button></div><time>{post.createdAt ? relativeTime(post.createdAt) : post.time}</time>{user?.username?.toLowerCase() === post.username.toLowerCase() && <><button className="more-button" aria-label={post.commentsLocked ? "Unlock replies" : "Lock replies"} onClick={() => toggleComments(post)}>{post.commentsLocked ? <Unlock size={17}/> : <Lock size={17}/>}</button><button className="more-button delete-post-button" aria-label="Delete post" onClick={() => deletePost(post)}><Trash2 size={17}/></button></>}</div><p className="post-body">{post.body}</p><div className="post-actions"><button onClick={() => openReplies(post)}><MessageCircle size={18}/><span>{post.replies}</span></button>{post.commentsLocked && <span className="locked-label"><Lock size={12}/> Locked</span>}</div></div></article>)}{profileView.posts.length === 0 && <div className="empty-state"><h3>No posts yet</h3><p>When this person shares a thought, it will appear here.</p></div>}</div></> : <div className="empty-state"><h3>Choose a profile</h3><p>Search for a name or handle to see their posts.</p></div>}</section>}
    </main>

    <aside className="right-rail">
      <label className="right-search"><Search size={18} /><input value={search} onChange={e => { setSearch(e.target.value); setActivePage("search"); }} placeholder="Search Poto" /></label>
      <section className="side-card location-card"><h2><MapPin size={17} /> Your feed</h2><p>Kenya first, then East Africa, then voices from around the world.</p><button onClick={() => { setActivePage("home"); setScope("Near You"); }}>Explore nearby conversations <span>→</span></button></section>
      <section className="side-card"><h2>What is Poto?</h2><p>A place to share thoughts and have real conversations. No likes, follower counts or popularity contests.</p><div className="side-rule" /><p className="side-small">Just say it.</p></section>
      <footer className="right-footer"><button onClick={() => setActivePage("about")}>About</button> · <button onClick={() => setActivePage("support")}>Support</button> · <button onClick={() => setActivePage("community")}>Community</button><br/><button onClick={() => setActivePage("terms")}>Terms</button> · <button onClick={() => setActivePage("privacy")}>Privacy</button> · <button onClick={() => setActivePage("cookies")}>Cookies</button><br/>© 2026 Poto · <button onClick={() => setCookieChoice("")}>Cookie settings</button></footer>
    </aside>

    <nav className="mobile-nav" aria-label="Mobile navigation">
      <button className={activePage === "home" ? "mobile-nav-active" : ""} onClick={() => setActivePage("home")} aria-label="Home"><Home /></button>
      <button className={activePage === "search" ? "mobile-nav-active" : ""} onClick={() => setActivePage("search")} aria-label="Explore"><Search /></button>
      <button className={activePage === "notifications" ? "mobile-nav-active" : ""} onClick={() => setActivePage("notifications")} aria-label="Notifications"><Bell /></button>
      <button className={activePage === "messages" ? "mobile-nav-active" : ""} onClick={() => setActivePage("messages")} aria-label="Messages"><Mail /></button>
      <button className={activePage === "profile" ? "mobile-nav-active" : ""} onClick={openProfile} aria-label="Profile"><UserRound /></button>
    </nav>

    {authOpen && <AuthPage onClose={() => setAuthOpen(false)} onSuccess={u => { setUser(u); setAuthOpen(false); flash("Signed in successfully."); }} />}
    {editOpen && user && <EditProfileModal user={user} onClose={() => setEditOpen(false)} onSaved={u => { setUser(u); setEditOpen(false); flash("Profile updated."); }} />}
    {composerOpen && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setComposerOpen(false); }}><section className="composer-modal"><div className="modal-head"><strong>Write a post</strong><button onClick={() => setComposerOpen(false)} aria-label="Close"><X /></button></div><div className="composer-body"><Avatar initials="Y" color={avatarColors[0]} /><textarea value={draft} onChange={e => setDraft(e.target.value)} maxLength={500} placeholder="What is happening?" autoFocus /></div><div className="composer-foot"><span>{draft.length}/500</span><button className="publish-button" disabled={!draft.trim()} onClick={publish}>Post</button></div></section></div>}
    {replyTo && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setReplyTo(null); }}><section className="composer-modal replies-modal"><div className="modal-head"><strong>Conversation</strong><button onClick={() => setReplyTo(null)} aria-label="Close"><X /></button></div><div className="reply-context"><strong>{replyTo.name} · @{replyTo.username}</strong><p>{replyTo.body}</p></div><div className="replies-list">{repliesLoading ? <p className="replies-empty">Loading replies…</p> : replies.length ? replies.map(reply => <article className="reply-item" key={reply.id}><div className="reply-item-heading"><button className="reply-author-name profile-link" onClick={() => openUserProfile(reply.username)}><strong>{reply.display_name}</strong>{reply.username?.toLowerCase() === "potoapp" && <VerifiedBadge />}</button><button className="profile-handle-link" onClick={() => openUserProfile(reply.username)}>@{reply.username}</button><time>{relativeTime(reply.created_at)}</time></div><p>{reply.body}</p></article>) : <p className="replies-empty">No replies yet. Start the conversation.</p>}</div><div className="reply-compose">{replyTo.commentsLocked ? <p className="locked-notice"><Lock size={16}/> The author has locked replies on this post. You can still read the conversation.</p> : <><textarea value={replyText} onChange={e => setReplyText(e.target.value)} maxLength={500} placeholder={user ? "Write a reply…" : "Sign in to join the conversation"} onFocus={() => { if (!user) setAuthOpen(true); }} /><div className="composer-foot"><span>{replyText.length}/500</span><button className="publish-button" disabled={!replyText.trim() || !user} onClick={sendReply}>Reply</button></div></>}</div></section></div>}
    {!cookieChoice && <div className="cookie-banner" role="dialog" aria-label="Cookie preferences"><div><strong><Cookie size={17}/> Your privacy choices</strong><p>Poto uses essential cookies and local storage to keep the service working and remember preferences. We do not currently use advertising or optional analytics cookies.</p><button className="cookie-policy-link" onClick={() => setActivePage("cookies")}>Read our Cookie Policy</button></div><div className="cookie-actions"><button onClick={() => chooseCookies("rejected")}>Reject optional</button><button className="cookie-accept" onClick={() => chooseCookies("accepted")}>Accept</button></div></div>}
    {notice && <div className="toast">{notice}</div>}
    <button className="mobile-fab" onClick={() => { if (requireAccount()) setComposerOpen(true); }} aria-label="Compose post"><Plus /></button>
  </div>;
}
export default App;