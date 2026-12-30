const { execSync, spawn } = require("child_process");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const readline = require("readline");

const CONFIG_FILE = path.join(__dirname, ".nexcore-config.json");

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((res) => rl.question(q, res));

function run(cmd, cwd) {
  try {
    execSync(cmd, { cwd, stdio: "inherit" });
  } catch {
    console.error(`\n❌ Command failed: ${cmd}`);
    process.exit(1);
  }
}

function writeEnv(filePath, vars) {
  const content = Object.entries(vars).map(([k, v]) => `${k}=${v}`).join("\n");
  fs.writeFileSync(filePath, content);
}

function loadConfig() {
  if (fs.existsSync(CONFIG_FILE)) {
    try {
      return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf-8"));
    } catch {
      return null;
    }
  }
  return null;
}

function saveConfig(config) {
  fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2));
}

function startServer(config) {
  console.log("\n── Starting server ───────────────────────────────────────────\n");
  console.log(`  URL:  http://localhost:${config.port}`);
  console.log(`  ADMIN: http://localhost:${config.port}/admin  (use ADMIN_BOOTSTRAP_PASSWORD)\n`);

  const child = spawn("npm", ["run", "dev"], {
    cwd: path.join(__dirname, "api-server"),
    stdio: "inherit",
    env: {
      ...process.env,
      DATABASE_URL: config.dbUrl,
      JWT_SECRET: config.secret,
      PORT: config.port,
    },
    shell: true,
  });

  child.on("exit", (code) => {
    process.exit(code ?? 0);
  });

  process.on("SIGTERM", () => child.kill("SIGTERM"));
  process.on("SIGINT",  () => child.kill("SIGINT"));
}

async function main() {
  console.log("\n============================================================");
  console.log("  NEXCORE PREMIUM — Automated Setup");
  console.log("============================================================\n");

  const nodeVersion = parseInt(process.versions.node.split(".")[0]);
  if (nodeVersion < 18) {
    console.error("❌ Node.js v18 or higher is required.");
    process.exit(1);
  }
  console.log(`✓ Node.js v${process.versions.node} detected\n`);

  let config = loadConfig();

  if (config) {
    console.log("── Saved Config Found ───────────────────────────────────────\n");
    console.log(`  DATABASE_URL : ${config.dbUrl}`);
    console.log(`  PORT         : ${config.port}`);
    console.log(`  JWT_SECRET   : (saved)\n`);
    const reuse = await ask("  Use saved config? (press Enter for yes, type 'reset' to re-enter)\n  → ");
    if (reuse.trim().toLowerCase() === "reset") {
      config = null;
      console.log();
    } else {
      rl.close();
    }
  }

  if (!config) {
    console.log("── Database & Server Config ─────────────────────────────────\n");
    const dbUrl = await ask("  PostgreSQL DATABASE_URL\n  (e.g. postgresql://user:pass@localhost:5432/nexcore)\n  → ");
    const jwtSecret = await ask("\n  JWT Secret (press Enter for a random one)\n  → ");
    const secret = jwtSecret.trim() || crypto.randomBytes(32).toString("hex");
    const port = await ask("\n  Server port (press Enter for 3000)\n  → ") || "3000";

    rl.close();

    config = { dbUrl, secret, port };
    saveConfig(config);
    console.log("\n  ✓ Config saved to .nexcore-config.json (won't ask again)\n");
  }

  console.log("── Writing config files ─────────────────────────────────────\n");
  writeEnv(path.join(__dirname, "api-server", ".env"), {
    DATABASE_URL: config.dbUrl,
    JWT_SECRET: config.secret,
    PORT: config.port,
  });
  console.log("  ✓ api-server/.env created");

  console.log("\n── Installing backend dependencies ──────────────────────────\n");
  run("npm install", path.join(__dirname, "api-server"));
  console.log("  ✓ Backend dependencies installed");

  console.log("\n── Installing frontend dependencies ─────────────────────────\n");
  run("npm install", path.join(__dirname, "NexCore-MC"));
  console.log("  ✓ Frontend dependencies installed");

  console.log("\n── Building frontend ─────────────────────────────────────────\n");
  run("npm run build", path.join(__dirname, "NexCore-MC"));
  console.log("  ✓ Frontend built");

  console.log("\n============================================================");
  console.log("  ✅ Setup complete! Launching server...");
  console.log("============================================================");

  startServer(config);
}

main().catch(console.error);
