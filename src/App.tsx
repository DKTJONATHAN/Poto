import { useMemo, useState } from "react";
import {
  ArrowUpRight, ChevronDown, Globe2, Home,
  ImagePlus, MessageCircle, MoreHorizontal, Plus, Search, Send, X,
} from "lucide-react";

type Scope = "For you" | "Near You" | "World";
type Post = {
  id: number;
  name: string;
  username: string;
  country: string;
  initials: string;
  color: string;
  time: string;
  body: string;
  replies: number;
  image?: string;
};

const initialPosts: Post[] = [
  {
    id: 1, name: "Amara N.", username: "amaran", country: "Kenya",
    initials: "AN", color: "#d9e8dc", time: "8 min",
    body: "Maybe the best thing about starting over is that you get to decide what deserves your energy this time.",
    replies: 4,
  },
  {
    id: 2, name: "Brian Otieno", username: "brianot", country: "Kenya",
    initials: "BO", color: "#f0dfce", time: "21 min",
    body: "Nairobi has a way of making an ordinary Tuesday feel like three different stories happening at once.",
    replies: 2,
  },
  {
    id: 3, name: "Zawadi M.", username: "zawadim", country: "Tanzania",
    initials: "ZM", color: "#e7def1", time: "34 min",
    body: "What is one small thing that made your day better today?",
    replies: 8,
  },
  {
    id: 4, name: "Daniel K.", username: "danielk", country: "Uganda",
    initials: "DK", color: "#dce5f2", time: "1 hr",
    body: "A good conversation can change the direction of an entire week. We need more of those.",
    replies: 3,
  },
  {
    id: 5, name: "Leila Hassan", username: "leilah", country: "South Africa",
    initials: "LH", color: "#f1e4cf", time: "2 hr",
    body: "Learning to be comfortable with not having an opinion on everything. Peaceful, actually.",
    replies: 6,
  },
];

const scopes: Scope[] = ["For you", "Near You", "World"];
const colors = ["#ffe1dd", "#f0e9e2", "#e8e6e2", "#f5d4d0", "#e5e2dc", "#f7e7e4"];

function Avatar({ post, size = "normal" }: { post: Pick<Post, "initials" | "color">; size?: "normal" | "large" }) {
  return <div className={`avatar ${size}`} style={{ background: post.color }}>{post.initials}</div>;
}

function App() {
  const [scope, setScope] = useState<Scope>("For you");
  const [posts, setPosts] = useState(initialPosts);
  const [composerOpen, setComposerOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [activePage, setActivePage] = useState<"home" | "search" | "messages" | "profile">("home");
  const [search, setSearch] = useState("");
  const [replyTo, setReplyTo] = useState<Post | null>(null);
  const [replyText, setReplyText] = useState("");
  const [notice, setNotice] = useState("");

  const visiblePosts = useMemo(() => {
    let result = [...posts];
    if (scope === "Near You") result = result.filter((post) => ["Kenya", "Uganda", "Tanzania", "Rwanda", "Burundi", "South Sudan"].includes(post.country));
    if (scope === "World") result = result.filter((post) => post.country !== "Kenya" && post.country !== "Uganda" && post.country !== "Tanzania");
    if (search.trim()) {
      const q = search.toLowerCase();
      result = result.filter((post) => `${post.name} ${post.username} ${post.country} ${post.body}`.toLowerCase().includes(q));
    }
    return result;
  }, [posts, scope, search]);

  function publish() {
    const body = draft.trim();
    if (!body) return;
    const post: Post = {
      id: Date.now(), name: "You", username: "you", country: "Kenya",
      initials: "Y", color: colors[0], time: "now", body, replies: 0,
    };
    setPosts((current) => [post, ...current]);
    setDraft("");
    setComposerOpen(false);
    setActivePage("home");
    setScope("For you");
    setNotice("Your thought is out there.");
    window.setTimeout(() => setNotice(""), 2600);
  }

  function sendReply() {
    if (!replyText.trim() || !replyTo) return;
    setPosts((current) => current.map((post) => post.id === replyTo.id ? { ...post, replies: post.replies + 1 } : post));
    setReplyText("");
    setReplyTo(null);
    setNotice("Reply added.");
    window.setTimeout(() => setNotice(""), 2200);
  }

  return (
    <div className="app-shell">
      <aside className="left-rail">
        <button className="wordmark" onClick={() => { setActivePage("home"); setScope("For you"); }} aria-label="Poto home"><img src="/logo.jpg" alt="" className="brand-mark" /><span className="brand-name">poto</span></button>
        <nav className="primary-nav" aria-label="Main navigation">
          <button className={activePage === "home" ? "nav-item active" : "nav-item"} onClick={() => setActivePage("home")}><Home size={21} /> <span>Home</span></button>
          <button className={activePage === "search" ? "nav-item active" : "nav-item"} onClick={() => setActivePage("search")}><Search size={21} /> <span>Search</span></button>
          <button className={activePage === "messages" ? "nav-item active" : "nav-item"} onClick={() => setActivePage("messages")}><MessageCircle size={21} /> <span>Conversations</span></button>
          <button className={activePage === "profile" ? "nav-item active" : "nav-item"} onClick={() => setActivePage("profile")}><div className="mini-avatar">Y</div><span>Profile</span></button>
        </nav>
        <button className="compose-button" onClick={() => setComposerOpen(true)}><Plus size={19} /> Say something</button>
        <div className="rail-note">A little less noise.<br />A little more conversation.</div>
      </aside>

      <main className="main-column">
        <header className="topbar">
          <button className="mobile-brand" onClick={() => { setActivePage("home"); setScope("For you"); }} aria-label="Poto home"><img src="/logo.jpg" alt="" className="brand-mark" /><span className="brand-name">poto</span></button>
          <div className="topbar-location"><span className="online-dot" /> Kenya <ChevronDown size={14} /></div>
          <div className="topbar-spacer" />
          <button className="text-avatar" onClick={() => setActivePage("profile")}>Y</button>
        </header>

        {activePage === "home" && <>
          <section className="feed-heading">
            <div><p className="eyebrow">THE CONVERSATION</p><h1>Your world, in words.</h1></div>
            <p className="heading-note">No scores. No noise.<br />Just people talking.</p>
          </section>
          <div className="scope-tabs" role="tablist" aria-label="Feed scope">
            {scopes.map((item) => <button key={item} role="tab" aria-selected={scope === item} className={scope === item ? "scope-tab selected" : "scope-tab"} onClick={() => setScope(item)}>{item}</button>)}
          </div>
          <div className="scope-caption"><Globe2 size={14} /> {scope === "For you" ? "Kenya first · then East Africa · then the world" : scope === "Near You" ? "Conversations across East Africa" : "Perspectives from everywhere"}</div>
          <button className="quick-compose" onClick={() => setComposerOpen(true)}>
            <Avatar post={{ initials: "Y", color: colors[0] }} />
            <span>What's on your mind?</span>
            <span className="quick-action"><ImagePlus size={17} /></span>
          </button>
          <section className="feed-list" aria-label="Posts">
            {visiblePosts.map((post, index) => {
              const previous = visiblePosts[index - 1];
              const showRegion = scope === "For you" && (!previous || previous.country !== post.country);
              return <div key={post.id}>
                {showRegion && <div className="region-label"><span />{post.country}<span /></div>}
                <article className="post">
                  <Avatar post={post} />
                  <div className="post-content">
                    <div className="post-meta"><strong>{post.name}</strong><span>@{post.username}</span><i>·</i><time>{post.time}</time><button className="more-button" aria-label="More post options"><MoreHorizontal size={19} /></button></div>
                    <p className="post-body">{post.body}</p>
                    {post.image && <img className="post-image" src={post.image} alt="Post attachment" />}
                    <div className="post-actions">
                      <button onClick={() => setReplyTo(post)}><MessageCircle size={17} /><span>{post.replies} {post.replies === 1 ? "reply" : "replies"}</span></button>
                      <button className="quiet-action" onClick={() => setNotice("Sharing will be available when accounts are connected.")}><ArrowUpRight size={17} /><span>Share</span></button>
                    </div>
                  </div>
                </article>
              </div>;
            })}
            {visiblePosts.length === 0 && <div className="empty-state"><div className="empty-icon"><Search /></div><h3>Nothing here yet.</h3><p>Try another search or explore a wider part of the world.</p></div>}
          </section>
        </>}

        {activePage === "search" && <section className="page-section"><p className="eyebrow">DISCOVER</p><h1>Find a conversation.</h1><div className="search-box"><Search size={19} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search people, places or thoughts" autoFocus /></div><p className="muted-hint">Search the conversations currently in this preview.</p><div className="feed-list">{visiblePosts.map((post) => <article className="post" key={post.id}><Avatar post={post} /><div className="post-content"><div className="post-meta"><strong>{post.name}</strong><span>@{post.username}</span><i>·</i><span>{post.country}</span></div><p className="post-body">{post.body}</p><div className="post-actions"><button onClick={() => setReplyTo(post)}><MessageCircle size={17} /><span>{post.replies} replies</span></button></div></div></article>)}</div></section>}

        {activePage === "messages" && <section className="page-section empty-page"><div className="empty-icon"><MessageCircle /></div><p className="eyebrow">CONVERSATIONS</p><h1>Good talks start here.</h1><p>When people reply to your thoughts, your conversations will find a home here.</p><button className="outline-button" onClick={() => setActivePage("home")}>Explore the feed</button></section>}

        {activePage === "profile" && <section className="page-section profile-page"><p className="eyebrow">YOUR SPACE</p><div className="profile-cover" /><Avatar post={{ initials: "Y", color: colors[0] }} size="large" /><h1>You</h1><p className="profile-handle">@you</p><p className="profile-bio">Here to think out loud and hear what others have to say.</p><div className="profile-country">Kenya <span>·</span> Joined today</div><div className="profile-post-heading">Your thoughts</div><div className="feed-list">{posts.filter((post) => post.username === "you").map((post) => <article className="post" key={post.id}><Avatar post={post} /><div className="post-content"><div className="post-meta"><strong>You</strong><span>@you</span><i>·</i><time>{post.time}</time></div><p className="post-body">{post.body}</p></div></article>)}</div></section>}
      </main>

      <aside className="right-rail">
        <div className="right-card intro-card"><p className="eyebrow">WELCOME TO POTO</p><h2>Say what you mean.<br /><em>Hear what matters.</em></h2><p>A social space built around thoughts and real conversations, not popularity contests.</p></div>
        <div className="right-card"><p className="eyebrow">OUR PROMISE</p><div className="promise-row"><span>01</span><div><strong>Chronological</strong><p>New thoughts, in the order they happen.</p></div></div><div className="promise-row"><span>02</span><div><strong>No popularity scores</strong><p>No likes, follower counts or trending charts.</p></div></div><div className="promise-row"><span>03</span><div><strong>People over metrics</strong><p>Replies are the point. Conversation is the reward.</p></div></div></div>
        <div className="right-footer">About · Community principles · Privacy<br /><span>© 2026 Poto</span></div>
      </aside>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        <button className={activePage === "home" ? "mobile-nav-active" : ""} onClick={() => setActivePage("home")} aria-label="Home"><Home /></button>
        <button className={activePage === "search" ? "mobile-nav-active" : ""} onClick={() => setActivePage("search")} aria-label="Search"><Search /></button>
        <button className="mobile-compose" onClick={() => setComposerOpen(true)} aria-label="Compose"><Plus /></button>
        <button className={activePage === "messages" ? "mobile-nav-active" : ""} onClick={() => setActivePage("messages")} aria-label="Conversations"><MessageCircle /></button>
        <button className={activePage === "profile" ? "mobile-nav-active" : ""} onClick={() => setActivePage("profile")} aria-label="Profile"><div className="mini-avatar">Y</div></button>
      </nav>

      {composerOpen && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setComposerOpen(false); }}><section className="composer-modal"><div className="modal-head"><strong>Put it into words.</strong><button onClick={() => setComposerOpen(false)} aria-label="Close"><X /></button></div><div className="composer-body"><Avatar post={{ initials: "Y", color: colors[0] }} /><textarea value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={500} placeholder="What's on your mind?" autoFocus /></div><div className="composer-foot"><span>{draft.length}/500</span><button className="publish-button" disabled={!draft.trim()} onClick={publish}>Publish <ArrowUpRight size={16} /></button></div></section></div>}

      {replyTo && <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setReplyTo(null); }}><section className="composer-modal"><div className="modal-head"><strong>Join the conversation.</strong><button onClick={() => setReplyTo(null)} aria-label="Close"><X /></button></div><div className="reply-context"><strong>{replyTo.name}</strong><p>{replyTo.body}</p></div><div className="composer-body"><Avatar post={{ initials: "Y", color: colors[0] }} /><textarea value={replyText} onChange={(event) => setReplyText(event.target.value)} maxLength={500} placeholder="Write a thoughtful reply…" autoFocus /></div><div className="composer-foot"><span>{replyText.length}/500</span><button className="publish-button" disabled={!replyText.trim()} onClick={sendReply}>Reply <Send size={15} /></button></div></section></div>}

      {notice && <div className="toast">{notice}</div>}
    </div>
  );
}

export default App;