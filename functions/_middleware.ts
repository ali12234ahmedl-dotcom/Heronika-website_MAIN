import { createDb } from "./lib/db";
import * as schema from "../api-server/lib/db/src/schema";

interface Env {
  TURSO_DATABASE_URL?: string;
  TURSO_AUTH_TOKEN?: string;
}

const CRAWLER_USER_AGENTS = [
  "discordbot",
  "twitterbot",
  "facebookexternalhit",
  "telegrambot",
  "slackbot",
  "whatsapp",
  "linkedinbot",
  "embedly",
  "quora link preview",
  "showyoubot",
  "outbrain",
  "pinterest/0.",
  "developers.google.com/+/web/snippet",
  "slackbot-linkexpanding",
  "vkshare",
  "w3c_validator",
  "redditbot",
  "applebot",
  "skypeuripreview",
];

function isCrawler(userAgent: string | null): boolean {
  if (!userAgent) return false;
  const lower = userAgent.toLowerCase();
  return CRAWLER_USER_AGENTS.some((bot) => lower.includes(bot));
}

export const onRequest: PagesFunction<Env> = async (context) => {
  const { request, env, next } = context;
  const url = new URL(request.url);

  // 1. Direct Image Endpoint for Discord & Social Scrapers
  if (
    url.pathname === "/api/logo" ||
    url.pathname === "/api/logo.png" ||
    url.pathname === "/logo.png" ||
    url.pathname === "/api/og-image.png"
  ) {
    try {
      if (env.TURSO_DATABASE_URL) {
        const { db } = createDb(env);
        const [settings] = await db.select().from(schema.siteSettingsTable).limit(1);
        const logoUrl = settings?.logoUrl || "";

        if (logoUrl.startsWith("data:")) {
          const match = logoUrl.match(/^data:([^;]+);base64,(.+)$/);
          if (match) {
            const mimeType = match[1];
            const base64Data = match[2];
            const binaryString = atob(base64Data);
            const len = binaryString.length;
            const bytes = new Uint8Array(len);
            for (let i = 0; i < len; i++) {
              bytes[i] = binaryString.charCodeAt(i);
            }
            return new Response(bytes, {
              status: 200,
              headers: {
                "Content-Type": mimeType,
                "Cache-Control": "public, max-age=60, s-maxage=60",
                "Access-Control-Allow-Origin": "*",
              },
            });
          }
        }

        if (logoUrl.startsWith("http://") || logoUrl.startsWith("https://")) {
          const res = await fetch(logoUrl);
          if (res.ok) {
            const buf = await res.arrayBuffer();
            return new Response(buf, {
              status: 200,
              headers: {
                "Content-Type": res.headers.get("Content-Type") || "image/png",
                "Cache-Control": "public, max-age=300",
                "Access-Control-Allow-Origin": "*",
              },
            });
          }
        }
      }
    } catch {}

    // Fallback: fetch local static /images/heronika-logo.png
    try {
      const fallbackRes = await fetch(`${url.origin}/images/heronika-logo.png`);
      if (fallbackRes.ok) {
        const buf = await fallbackRes.arrayBuffer();
        return new Response(buf, {
          status: 200,
          headers: {
            "Content-Type": "image/png",
            "Cache-Control": "public, max-age=300",
            "Access-Control-Allow-Origin": "*",
          },
        });
      }
    } catch {}
    return new Response(null, { status: 404 });
  }

  // Skip API routes and static asset requests (js, css, images, fonts, etc.)
  if (
    url.pathname.startsWith("/api") ||
    url.pathname.match(/\.(js|css|png|jpg|jpeg|webp|svg|ico|gif|woff|woff2|ttf|json|map)$/i)
  ) {
    return next();
  }

  const response = await next();
  const userAgent = request.headers.get("user-agent");

  // If request is from Discord or other social crawler bot, or normal HTML page request:
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("text/html")) {
    return response;
  }

  try {
    if (!env.TURSO_DATABASE_URL) {
      return response;
    }

    const { db } = createDb(env);
    const [settings] = await db.select().from(schema.siteSettingsTable).limit(1);

    if (!settings) {
      return response;
    }

    const serverName = settings.serverName || "HERONIKA NETWORK";
    const apiLogoUrl = `${url.origin}/api/logo.png`;
    const description = "Premium Minecraft server with custom gamemodes, competitive tiers, and an epic community.";

    // Rewrite Open Graph & Twitter meta tags in HTML
    return new HTMLRewriter()
      .on("title", {
        element(e) {
          e.setInnerContent(`${serverName} — Premium Minecraft Server`);
        },
      })
      .on('meta[property="og:title"]', {
        element(e) {
          e.setAttribute("content", serverName);
        },
      })
      .on('meta[property="og:site_name"]', {
        element(e) {
          e.setAttribute("content", serverName);
        },
      })
      .on('meta[property="og:image"]', {
        element(e) {
          e.setAttribute("content", apiLogoUrl);
        },
      })
      .on('meta[property="og:image:secure_url"]', {
        element(e) {
          e.setAttribute("content", apiLogoUrl);
        },
      })
      .on('meta[property="og:description"]', {
        element(e) {
          e.setAttribute("content", description);
        },
      })
      .on('meta[name="twitter:title"]', {
        element(e) {
          e.setAttribute("content", serverName);
        },
      })
      .on('meta[name="twitter:image"]', {
        element(e) {
          e.setAttribute("content", apiLogoUrl);
        },
      })
      .on('meta[name="twitter:description"]', {
        element(e) {
          e.setAttribute("content", description);
        },
      })
      .transform(response);
  } catch (err) {
    // If DB is unavailable, safely fallback to regular response
    return response;
  }
};
