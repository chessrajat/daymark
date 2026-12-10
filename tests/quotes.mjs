import assert from "node:assert/strict";
import pg from "pg";
import sharp from "sharp";

const base = process.env.TEST_BASE_URL || "http://localhost:3000";
const login = await fetch(base + "/api/auth/login", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ username: process.env.AUTH_USERNAME, password: process.env.AUTH_PASSWORD }),
});
assert.equal(login.status, 200);
const cookie = login.headers.get("set-cookie").split(";")[0];
const request = (path, options = {}) =>
  fetch(base + path, { ...options, headers: { Cookie: cookie, ...options.headers } });

async function upload(name, width, height, status) {
  const image = await sharp({ create: { width, height, channels: 3, background: "#287558" } }).jpeg().toBuffer();
  const body = new FormData();
  body.set("name", name);
  body.set("image", new Blob([image], { type: "image/jpeg" }), "quote.jpg");
  const response = await request("/api/quotes", { method: "POST", body });
  assert.equal(response.status, status, await response.clone().text());
  return response.json();
}

// Run only on an isolated test database. Expiry is advanced directly to avoid waiting an hour.
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const expire = () => pool.query("UPDATE quote_rotation SET expires_at=now() - interval '1 second' WHERE singleton");
const current = async () => {
  const response = await request("/api/quotes/current");
  assert.equal(response.status, 200);
  return response.json();
};
const ids = [];
try {
  assert.equal((await fetch(base + "/api/quotes")).status, 401);
  const settings = await request("/settings/quotes");
  assert.equal(settings.status, 200);
  const settingsHtml = await settings.text();
  assert.match(settingsHtml, /aria-label="Settings sidebar"/);
  assert.match(settingsHtml, /Add quote image/);
  const workspace = await request("/");
  assert.equal(workspace.status, 200);
  const workspaceHtml = await workspace.text();
  assert.match(workspaceHtml, /aria-label="Settings"/);
  assert.match(workspaceHtml, /aria-label="App version"/);
  assert.doesNotMatch(workspaceHtml, /Personal mode|Signed in securely/);
  assert.equal(await current(), null);
  await upload("Not square", 80, 40, 400);
  const first = await upload("First quote", 80, 80, 201);
  ids.push(first.id);
  const second = await upload("Second quote", 80, 80, 201);
  ids.push(second.id);
  assert.deepEqual(await (await request("/api/quotes")).json(), [first, second]);
  const image = await request("/api/quotes/" + first.id);
  assert.equal(image.status, 200);
  assert.equal(image.headers.get("content-type"), "image/jpeg");
  assert.equal((await sharp(Buffer.from(await image.arrayBuffer())).metadata()).width, 80);
  const active = await current();
  assert.equal(active.id, first.id);
  assert.ok(active.remaining_ms > 3_590_000 && active.remaining_ms <= 3_600_000);
  assert.equal((await current()).id, first.id);
  await expire();
  const parallel = await Promise.all([current(), current(), current()]);
  assert.ok(parallel.every((quote) => quote.id === second.id));
  await expire();
  assert.equal((await current()).id, first.id);
  assert.equal((await request("/api/quotes?id=" + first.id, { method: "DELETE" })).status, 200);
  assert.equal((await current()).id, second.id);
  console.log("PASS: authenticated square uploads and image reads, hourly rotation, concurrent expiry, wraparound and removal.");
} finally {
  for (const id of ids) await request("/api/quotes?id=" + id, { method: "DELETE" });
  await pool.end();
}
