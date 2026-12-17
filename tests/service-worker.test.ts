import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

test("Daymark only caches the public offline page and falls back for failed document navigation", async () => {
  type WorkerEvent = {
    request?: { method: string; mode: string; url: string };
    waitUntil?: (promise: Promise<unknown>) => void;
    respondWith?: (promise: Promise<Response>) => void;
  };
  const handlers = new Map<string, (event: WorkerEvent) => void>();
  const cached: string[] = [];
  const offline = new Response("Offline");
  const online = new Response("Workspace");
  let connected = true;
  const origin = "https://daymark.example";
  runInNewContext(readFileSync("public/sw.js", "utf8"), {
    URL,
    Response,
    Request: class { constructor(public url: string) {} },
    self: {
      location: { origin },
      addEventListener: (event: string, handler: (event: WorkerEvent) => void) => handlers.set(event, handler),
      skipWaiting: async () => {},
    },
    caches: {
      open: async () => ({
        add: async (request: { url: string }) => cached.push(request.url),
        match: async (path: string) => path === "/pwa/offline.html" ? offline : undefined,
      }),
    },
    fetch: async () => {
      if (!connected) throw Error("Disconnected");
      return online;
    },
  });

  let ready: Promise<unknown> | undefined;
  handlers.get("install")!({ waitUntil: (promise) => { ready = promise; } });
  await ready;
  assert.deepEqual(cached, ["/pwa/offline.html"]);

  function request(path: string, mode: string, method = "GET") {
    let response: Promise<Response> | undefined;
    handlers.get("fetch")!({
      request: { url: origin + path, mode, method },
      respondWith: (promise) => { response = promise; },
    });
    return response;
  }
  assert.equal(await request("/my-day", "navigate"), online);
  connected = false;
  assert.equal(await request("/notes", "navigate"), offline);
  assert.equal(request("/api/workspace", "cors"), undefined);
  assert.equal(request("/api/attachments/example", "navigate"), undefined);
  assert.equal(request("/notes", "navigate", "POST"), undefined);
  assert.deepEqual(cached, ["/pwa/offline.html"]);
});
