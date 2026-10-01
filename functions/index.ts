import { createDb } from "./lib/db";
import * as schema from "../api-server/lib/db/src/schema";

interface Env {
  TURSO_DATABASE_URL?: string;
  TURSO_AUTH_TOKEN?: string;
  ASSETS: { fetch: typeof fetch };
}

export const onRequestGet = async (context: { request: Request; env: Env }) => {
  const { request, env } = context;
  const url = new URL(request.url);

  // Fetch the static index.html from Cloudflare Pages assets
  let response: Response;
  try {
    response = await env.ASSETS.fetch(request);
  } catch {
    return new Response("Not found", { status: 404 });
  }

  if (!response.ok) return response;

  try {
    if (env.TURSO_DATABASE_URL && env.TURSO_AUTH_TOKEN) {
      const { db } = createDb(env);
      const [row] = await db.select().from(schema.siteSettingsTable).limit(1);

      if (row) {
        const serverName = row.serverName || "HERONIKA NETWORK";
        const isJpg = (row.logoUrl || "").includes("jpeg") || (row.logoUrl || "").includes("jpg");
        const logoUrl = `${url.origin}/api/logo.${isJpg ? "jpg" : "png"}`;

        class MetaHandler {
          element(element: any) {
            const prop = element.getAttribute("property") || element.getAttribute("name");
            if (prop === "og:image" || prop === "og:image:secure_url" || prop === "twitter:image") {
              element.setAttribute("content", logoUrl);
            } else if (prop === "og:title" || prop === "twitter:title") {
              element.setAttribute("content", serverName);
            } else if (prop === "og:site_name") {
              element.setAttribute("content", serverName);
            }
          }
        }

        const rewriter = new (globalThis as any).HTMLRewriter()
          .on("meta[property='og:image']", new MetaHandler())
          .on("meta[property='og:image:secure_url']", new MetaHandler())
          .on("meta[property='og:title']", new MetaHandler())
          .on("meta[property='og:site_name']", new MetaHandler())
          .on("meta[name='twitter:image']", new MetaHandler())
          .on("meta[name='twitter:title']", new MetaHandler())
          .on("title", {
            element(element: any) {
              element.setInnerContent(`${serverName} — Premium Minecraft Server`);
            },
          });

        const transformed = rewriter.transform(response);
        const headers = new Headers(transformed.headers);
        headers.set("Cache-Control", "public, no-cache, no-transform, max-age=0, must-revalidate");
        return new Response(transformed.body, {
          status: transformed.status,
          headers,
        });
      }
    }
  } catch (err) {
    console.error("Failed to inject OG tags at edge:", err);
  }

  return response;
};
