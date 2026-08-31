import "dotenv/config";
import app from "./app";
import { initDb } from "./initDb";
import { initDiscordBot } from "./lib/discordBot.js";

const rawPort = process.env["PORT"];
const jwtSecret = process.env["JWT_SECRET"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

if (!jwtSecret) {
  throw new Error(
    "JWT_SECRET environment variable is required but was not provided. Set a strong random secret.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

initDb()
  .then(() => {
    initDiscordBot();
    app.listen(port, () => {
      console.log(`Server listening on port ${port}`);
    });
  })
  .catch((err) => {
    console.error("Failed to initialize database:", err);
    process.exit(1);
  });
