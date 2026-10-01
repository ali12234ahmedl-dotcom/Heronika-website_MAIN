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
    const serverLogo = settings.logoUrl || "/images/heronika-logo.png";
    const absoluteLogoUrl = serverLogo.startsWith("http")
      ? serverLogo
      : `${url.origin}${serverLogo.startsWith("/") ? "" : "/"}${serverLogo}`;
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
          e.setAttribute("content", absoluteLogoUrl);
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
          e.setAttribute("content", absoluteLogoUrl);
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
