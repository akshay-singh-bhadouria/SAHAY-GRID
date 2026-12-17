import { DatabaseSync } from "node:sqlite";
import { transaction } from "./storage.mjs";
const db = new DatabaseSync(process.env.SAHAY_DB || "operations.sqlite", {
  open: true,
});
const name = process.argv[2];
transaction(db, () => {
  if (
    !db
      .prepare(
        "UPDATE users SET role='Coordinator' WHERE name=? AND role='Citizen'",
      )
      .run(name).changes
  )
    throw Error("Register a local citizen handle first.");
  db.prepare("DELETE FROM sessions WHERE username=?").run(name);
});
console.log("Coordinator enabled. Sign in again.");
