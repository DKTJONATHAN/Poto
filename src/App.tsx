import { useEffect, useMemo, useState } from "react";
import { AuthPage, EditProfileModal, type PotoUser } from "./Auth";
import {
  Home, Search, Bell, Mail, UserRound, MoreHorizontal, Settings,
  MapPin, MessageCircle, Plus, X, Send, Globe2
} from "lucide-react";

type Scope = "For you" | "Near You" | "World";
type Post = {
  id: string | number; name: string; username: string; country: string;
  initials: string; color: string; time: string; body: string;
  replies: number; image?: string; createdAt?: string;
};

const initialPosts: Post[] = [
  { id: 1, name: "Amara N.", username: "amaran", country: "Kenya", initials: "AN", color: "#f5d8d4", time: "8m", body: "Maybe the best thing about starting over is that you get to decide what deserves your energy this time.", replies: 4 },
  { id: 2, name: "Brian Otieno", username: "brianot", country: "Kenya", initials: "BO", color: "#e9e2d8", time: "21m", body: "Nairobi has a way of making an ordinary Tuesday feel like three different stories happening at once.", replies: 2 },
  { id: 3, name: "Zawadi M.", username: "zawadim", country: "Tanzania", initials: "ZM", color: "#e7def1", time: "34m", body: "What is one small thing that made your day better today?", replies: 8 },
  { id: 4, name: "Daniel K.", username: "danielk", country: "Uganda", initials: "DK", color: "#dce5f2", time: "1h", body: "A good conversation can change the direction of an entire week. We need more of those.", replies: 3 },
  { id: 5, name: "Leila Hassan", username: "leilah", country: "South Africa", initials: "LH", color: "#f1e4cf", time: "2h", body: "Learning to be comfortable with not having an opinion on everything. Peaceful, actually.", replies: 6 },
];
const scopes: Scope[] = ["For you", "Near You", "World"];
const avatarColors = ["#f5d8d4", "#e9e2d8", "#e7def1", "#dce5f2", "#f1e4cf"];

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
  const [posts, setPosts] = useState(initialPosts);
  const [composerOpen, setComposerOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [activePage, setActivePage] = useState<"home" | "search" | "notifications" | "messages" | "profile" | "account">("home");
  const [theme, setTheme] = useState<"light" | "dark">(() => window.localStorage.getItem("poto-theme") === "dark" ? "dark" : "light");
  useEffect(() => { document.documentElement.dataset.theme = theme; window.localStorage.setItem("poto-theme", theme); }, [theme]);
  const openProfile = () => { if (!user) { setAuthOpen(true); return; } setActivePage("profile"); };
  const [search, setSearch] = useState("");
  const [replyTo, setReplyTo] = useState<Post | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replies, setReplies] = useState<any[]>([]);
  const [repliesLoading, setRepliesLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const requireAccount = () => { if (!user) { setAuthOpen(true); return false; } return true; };

  useEffect(() => {
    let active = true;
    fetch(`${""}/api/posts?limit=30`, { credentials: "include" })
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (active && data?.posts) setPosts(data.posts.map((p: any, i: number) => ({
          id: p.id, name: p.display_name, username: p.username, country: p.country,
          initials: p.display_name.split(/\s+/).slice(0, 2).map((v: string) => v[0]).join("").toUpperCase(),
          color: avatarColors[i % avatarColors.length], time: relativeTime(p.created_at), createdAt: p.created_at, body: p.body, replies: Number(p.reply_count || 0)
        })));
      })
      .catch(() => {})
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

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
      setPosts(current => [{ id: data.id, name: user.display_name, username: user.username, country: user.country, initials: user.display_name.split(/\s+/).slice(0,2).map(v => v[0]).join("").toUpperCase(), color: avatarColors[0], time: "just now", createdAt: new Date().toISOString(), body, replies: 0 }, ...current]);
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
          {visiblePosts.map(post => <article className="post" key={post.id}>
            <Avatar initials={post.initials} color={post.color} />
            <div className="post-content">
              <div className="post-meta"><div className="post-author"><strong>{post.name}</strong><span>@{post.username}</span></div><time>{post.createdAt ? relativeTime(post.createdAt) : post.time}</time><button className="more-button" aria-label="More post options" onClick={() => flash("More post options will be available soon.")}><MoreHorizontal size={19} /></button></div>
              <p className="post-body">{post.body}</p>
              {post.image && <img className="post-image" src={post.image} alt="Post attachment" />}
              <div className="post-actions"><button onClick={() => openReplies(post)}><MessageCircle size={18} /><span>{post.replies}</span></button><button onClick={() => flash("Sharing will be available soon.")}><Send size={17} /><span>Share</span></button></div>
            </div>
          </article>)}
          {visiblePosts.length === 0 && <div className="empty-state"><Search /><h3>No conversations found</h3><p>Try another search or explore a different feed.</p></div>}
        </section>
      </>}

      {activePage === "search" && <section className="page-section"><div className="timeline-header"><h1>Explore</h1></div><div className="search-box"><Search size={19} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search Poto" autoFocus /></div><p className="section-label">LATEST CONVERSATIONS</p><div className="feed-list">{isLoading ? <FeedSkeleton /> : visiblePosts.map(post => <article className="post" key={post.id}><Avatar initials={post.initials} color={post.color} /><div className="post-content"><div className="post-meta"><div className="post-author"><strong>{post.name}</strong><span>@{post.username}</span></div><time>{post.createdAt ? relativeTime(post.createdAt) : post.time}</time></div><p className="post-body">{post.body}</p><div className="post-actions"><button onClick={() => { if (requireAccount()) setReplyTo(post); }}><MessageCircle size={18} /><span>{post.replies}</span></button></div></div></article>)}</div></section>}
      {activePage === "account" && <section className="account-settings"><div className="timeline-header"><h1>Account settings</h1><button onClick={() => user ? setActivePage("profile") : setActivePage("home")}>Back</button></div><div className="settings-group"><h2>Appearance</h2><p>Choose how Poto looks on this device.</p><div className="theme-options"><button className={theme === "light" ? "theme-option selected" : "theme-option"} onClick={() => setTheme("light")}><span className="theme-preview light-preview" />Light</button><button className={theme === "dark" ? "theme-option selected" : "theme-option"} onClick={() => setTheme("dark")}><span className="theme-preview dark-preview" />Dark</button></div></div><p className="settings-note">Your appearance preference is saved on this device.</p></section>}
      {activePage === "notifications" && <section className="empty-page"><Bell /><h1>Notifications</h1><p>When someone replies to your thoughts, you'll see it here.</p></section>}
      {activePage === "messages" && <section className="empty-page"><Mail /><h1>Messages</h1><p>Private messaging is coming later. For now, start a public conversation on the timeline.</p><button onClick={() => setActivePage("home")}>Back to Home</button></section>}
      {activePage === "profile" && user && <section className="profile-page"><div className="timeline-header"><h1>Profile</h1><div className="profile-header-actions"><button onClick={() => setActivePage("account")} aria-label="Account settings"><Settings size={16} /> Settings</button><button onClick={() => setEditOpen(true)} aria-label="Edit profile">Edit</button></div></div><div className="profile-cover"></div><div className="profile-info"><Avatar initials="Y" color={avatarColors[0]} /><h2>{user?.display_name || "Guest"}</h2><span>@{user?.username || "guest"}</span><p>{user?.bio || "Sign in to create your profile and join the conversation."}</p>{user && <small>{user.country}</small>}{!user && <small>Public profile preview</small>}</div><div className="profile-tabs">Posts</div><div className="feed-list">{posts.filter(p => user && p.username === user.username).map(post => <article className="post" key={post.id}><Avatar initials={post.initials} color={post.color} /><div className="post-content"><div className="post-meta"><div className="post-author"><strong>{user.display_name}</strong><span>@{user.username}</span></div><time>{post.createdAt ? relativeTime(post.createdAt) : post.time}</time></div><p className="post-body">{post.body}</p></div></article>)}</div></section>}
    </main>

    <aside className="right-rail">
      <label className="right-search"><Search size={18} /><input value={search} onChange={e => { setSearch(e.target.value); setActivePage("search"); }} placeholder="Search Poto" /></label>
      <section className="side-card location-card"><h2><MapPin size={17} /> Your feed</h2><p>Kenya first, then East Africa, then voices from around the world.</p><button onClick={() => { setActivePage("home"); setScope("Near You"); }}>Explore nearby conversations <span>→</span></button></section>
      <section className="side-card"><h2>What is Poto?</h2><p>A place to share thoughts and have real conversations. No likes, follower counts or popularity contests.</p><div className="side-rule" /><p className="side-small">Just say it.</p></section>
      <footer className="right-footer">About · Community principles · Privacy<br />Terms · © 2026 Poto</footer>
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
    {replyTo && <div className="modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setReplyTo(null); }}><section className="composer-modal replies-modal"><div className="modal-head"><strong>Conversation</strong><button onClick={() => setReplyTo(null)} aria-label="Close"><X /></button></div><div className="reply-context"><strong>{replyTo.name} · @{replyTo.username}</strong><p>{replyTo.body}</p></div><div className="replies-list">{repliesLoading ? <p className="replies-empty">Loading replies…</p> : replies.length ? replies.map(reply => <article className="reply-item" key={reply.id}><div className="reply-item-heading"><strong>{reply.display_name}</strong><span>@{reply.username}</span><time>{relativeTime(reply.created_at)}</time></div><p>{reply.body}</p></article>) : <p className="replies-empty">No replies yet. Start the conversation.</p>}</div><div className="reply-compose"><textarea value={replyText} onChange={e => setReplyText(e.target.value)} maxLength={500} placeholder={user ? "Write a reply…" : "Sign in to join the conversation"} onFocus={() => { if (!user) setAuthOpen(true); }} /><div className="composer-foot"><span>{replyText.length}/500</span><button className="publish-button" disabled={!replyText.trim() || !user} onClick={sendReply}>Reply</button></div></div></section></div>}
    {notice && <div className="toast">{notice}</div>}
    <button className="mobile-fab" onClick={() => { if (requireAccount()) setComposerOpen(true); }} aria-label="Compose post"><Plus /></button>
  </div>;
}
export default App;