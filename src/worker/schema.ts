// The Worker creates its own tables on first use, so there is no migration step to run.

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS teams (
    team TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    mascot TEXT NOT NULL UNIQUE,
    submitted_at INTEGER
  )`,
  // value is JSON: a string, a number, {"lat":..,"lng":..}, or a string array (list questions)
  `CREATE TABLE IF NOT EXISTS answers (
    team TEXT NOT NULL,
    question_id TEXT NOT NULL,
    value TEXT NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (team, question_id)
  )`,
  `CREATE TABLE IF NOT EXISTS verdicts (
    team TEXT NOT NULL,
    question_id TEXT NOT NULL,
    points REAL NOT NULL,
    PRIMARY KEY (team, question_id)
  )`,
  // keys: phase, reveal_pos
  `CREATE TABLE IF NOT EXISTS state (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  )`,
];

let ready: Promise<unknown> | null = null;

export function ensureSchema(db: D1Database) {
  ready ??= db.batch(SCHEMA.map((sql) => db.prepare(sql))).catch((e) => {
    ready = null;
    throw e;
  });
  return ready;
}
