import { Router } from "express";

const router = Router();

const CURATED_GIFS = [
  { id: "mc-diamond", name: "Minecraft Diamond", url: "https://media.giphy.com/media/13HgwGsXF0aiGY/giphy.gif", tags: ["minecraft", "diamond", "game", "gaming"] },
  { id: "mc-parrot", name: "Party Parrot", url: "https://media.giphy.com/media/5wWf7H0qoWaNnkZBucU/giphy.gif", tags: ["parrot", "dance", "party", "minecraft", "hype"] },
  { id: "hype-dance", name: "Hype Dance", url: "https://media.giphy.com/media/blSTtZehjAZ8I/giphy.gif", tags: ["dance", "hype", "happy", "celebrate"] },
  { id: "gg-victory", name: "GG Victory", url: "https://media.giphy.com/media/artj92V8o75VPL7AeQ/giphy.gif", tags: ["gg", "victory", "win", "gaming"] },
  { id: "mind-blown", name: "Mind Blown", url: "https://media.giphy.com/media/26ufdipQqU2lhNA4g/giphy.gif", tags: ["mind blown", "shocked", "wow", "meme"] },
  { id: "lets-go", name: "Let's Go", url: "https://media.giphy.com/media/NEvPzZ8bd1V4Y/giphy.gif", tags: ["nod", "yes", "lets go", "agree", "meme"] },
  { id: "laugh-crying", name: "Laugh Crying", url: "https://media.giphy.com/media/10JhviFuU2gWD6/giphy.gif", tags: ["laugh", "lol", "funny", "meme", "reactions"] },
  { id: "popcorn", name: "Eating Popcorn", url: "https://media.giphy.com/media/gl0mkIZOW6Nwc/giphy.gif", tags: ["popcorn", "drama", "watching", "reactions"] },
  { id: "clap", name: "Applause", url: "https://media.giphy.com/media/7rj2ZgttvgomY/giphy.gif", tags: ["clap", "applause", "bravo", "reactions"] },
  { id: "cat-jam", name: "Cat Jamming", url: "https://media.giphy.com/media/jpbnoe3UIa8TU8LM13/giphy.gif", tags: ["cat", "jam", "music", "dance", "meme"] },
  { id: "creeper-boom", name: "Creeper Explosion", url: "https://media.giphy.com/media/OJac5MRF6xsp2/giphy.gif", tags: ["minecraft", "creeper", "boom", "gaming"] },
  { id: "anime-wow", name: "Anime Wow", url: "https://media.giphy.com/media/c5skRQb3BXp8Y/giphy.gif", tags: ["anime", "wow", "cute", "reactions"] },
];

router.get("/", async (req, res) => {
  try {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "trending";
    const limit = Math.min(Number(req.query.limit) || 24, 50);

    try {
      const tenorUrl = `https://g.tenor.com/v1/search?q=${encodeURIComponent(q)}&key=LIVDSRZULELA&limit=${limit}&media_filter=minimal`;
      const response = await fetch(tenorUrl);
      if (response.ok) {
        const data: any = await response.json();
        if (Array.isArray(data.results) && data.results.length > 0) {
          const gifs = data.results.map((item: any) => ({
            id: item.id,
            name: item.title || item.content_description || q,
            url: item.media?.[0]?.gif?.url || item.media?.[0]?.mediumgif?.url || item.url,
            previewUrl: item.media?.[0]?.tinygif?.url || item.media?.[0]?.gif?.url,
          })).filter((g: any) => Boolean(g.url));

          if (gifs.length > 0) {
            res.json(gifs);
            return;
          }
        }
      }
    } catch {}

    const queryLower = q.toLowerCase();
    const fallback = CURATED_GIFS.filter(g =>
      !queryLower || queryLower === "trending" || g.tags.some(t => t.includes(queryLower)) || g.name.toLowerCase().includes(queryLower)
    );
    res.json(fallback.slice(0, limit));
  } catch (err) {
    console.error("Failed to fetch GIFs:", err);
    res.json(CURATED_GIFS);
  }
});

export default router;
