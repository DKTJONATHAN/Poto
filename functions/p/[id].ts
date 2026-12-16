interface PagesEnv {
  DB: {
    prepare(query: string): {
      bind(...values: unknown[]): { first<T = Record<string, unknown>>(): Promise<T | null> };
    };
  };
}
interface PagesContext {
  request: Request;
  env: PagesEnv;
  params: { id: string };
  next(): Promise<Response>;
}
type SharedPost = {
  id: string;
  body: string;
  username: string;
  display_name: string;
  created_at: string;
};
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char] || char));

export async function onRequest(context: PagesContext): Promise<Response> {
  const response = await context.next();
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("text/html")) return response;

  let post: SharedPost | null = null;
  try {
    post = await context.env.DB.prepare(
      "SELECT p.id,p.body,p.created_at,u.username,u.display_name FROM posts p JOIN users u ON u.id=p.user_id WHERE p.id=?"
    ).bind(context.params.id).first<SharedPost>();
  } catch {
    // Keep the standard site preview if the database is temporarily unavailable.
  }
  if (!post) return response;

  const title = `${post.display_name} on Poto`;
  const description = post.body.replace(/\s+/g, " ").slice(0, 240);
  const canonical = `https://potoapp.pages.dev/p/${encodeURIComponent(post.id)}`;
  const image = "https://potoapp.pages.dev/logo.jpg";
  const tags = [
    `<title>${escapeHtml(title)} — Just say it. | Poto</title>`,
    `<meta name="description" content="${escapeHtml(description)}">`,
    `<link rel="canonical" href="${canonical}">`,
    `<meta property="og:type" content="article">`,
    `<meta property="og:site_name" content="Poto">`,
    `<meta property="og:title" content="${escapeHtml(title)}">`,
    `<meta property="og:description" content="${escapeHtml(description)}">`,
    `<meta property="og:url" content="${canonical}">`,
    `<meta property="og:image" content="${image}">`,
    `<meta property="og:image:alt" content="Poto logo">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${escapeHtml(title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(description)}">`,
    `<meta name="twitter:image" content="${image}">`
  ].join("\n    ");
  const html = await response.text();
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  headers.delete("etag");
  headers.delete("content-encoding");
  return new Response(html.replace("</head>", `    ${tags}\n  </head>`), { status: response.status, statusText: response.statusText, headers });
}
