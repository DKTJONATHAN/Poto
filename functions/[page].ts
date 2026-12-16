interface PageEnv {}
interface PageContext {
  request: Request;
  env: PageEnv;
  params: { page: string };
  next(): Promise<Response>;
}
const pages: Record<string, { title: string; description: string }> = {
  about: { title: "About Poto — Just say it.", description: "Learn about Poto, a simple text-first social space for thoughts and real conversations." },
  terms: { title: "Terms of Service — Poto", description: "Read the Terms of Service for using Poto." },
  privacy: { title: "Privacy Policy — Poto", description: "Learn how Poto handles account information, public posts and privacy." },
  cookies: { title: "Cookie Policy — Poto", description: "Learn how Poto uses essential cookies and browser storage." },
  support: { title: "Support — Poto", description: "Contact Poto support by WhatsApp or email." },
  community: { title: "Community Guidelines — Poto", description: "The community guidelines for respectful, safe and thoughtful conversations on Poto." }
};
const esc = (value: string) => value.replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char] || char));
export async function onRequest(context: PageContext): Promise<Response> {
  const response = await context.next();
  const page = pages[context.params.page];
  if (!page || !(response.headers.get("content-type") || "").includes("text/html")) return response;
  const canonical = `https://potoapp.pages.dev/${context.params.page}`;
  const tags = [
    `<title>${esc(page.title)}</title>`,
    `<meta name="description" content="${esc(page.description)}">`,
    `<link rel="canonical" href="${canonical}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="Poto">`,
    `<meta property="og:title" content="${esc(page.title)}">`,
    `<meta property="og:description" content="${esc(page.description)}">`,
    `<meta property="og:url" content="${canonical}">`,
    `<meta property="og:image" content="https://potoapp.pages.dev/logo.jpg">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${esc(page.title)}">`,
    `<meta name="twitter:description" content="${esc(page.description)}">`,
    `<meta name="twitter:image" content="https://potoapp.pages.dev/logo.jpg">`
  ].join("\n    ");
  const html = await response.text();
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  headers.delete("etag");
  headers.delete("content-encoding");
  return new Response(html.replace("</head>", `    ${tags}\n  </head>`), { status: response.status, statusText: response.statusText, headers });
}
