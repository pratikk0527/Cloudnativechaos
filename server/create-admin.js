import { createAdmin } from "./auth.js";
import { openDatabase } from "./db.js";

const username = process.env.ADMIN_USERNAME;
const password = process.env.ADMIN_PASSWORD;

if (!username || !password) {
  console.error("Set ADMIN_USERNAME and ADMIN_PASSWORD for this one-time bootstrap command.");
  process.exitCode = 1;
} else {
  const db = openDatabase();
  try {
    const id = await createAdmin(db, username, password);
    console.log(`Created administrator account ${id}.`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Could not create the administrator.");
    process.exitCode = 1;
  } finally {
    db.close();
  }
}
