import { initDb } from "./src/initDb.js";
initDb().then(() => {
    console.log("Database initialized successfully!");
    process.exit(0);
}).catch((e) => {
    console.error("Database initialization failed:", e);
    process.exit(1);
});
