import { pool } from "./api-server/lib/db/src/index.js";

async function check() {
  const client = await pool.connect();
  try {
    const { rows } = await client.query("SELECT * FROM site_settings");
    console.log("ROWS:", rows);
  } catch (e) {
    console.error(e);
  } finally {
    client.release();
    pool.end();
  }
}
check();
