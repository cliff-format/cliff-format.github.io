import assert from "node:assert/strict";
import test from "node:test";
import { changes, fingerprint, notify } from "./indexnow.mjs";

test("compare content and metadata without build-specific assets", () => {
  const page = '<head><title>CLIFF</title><meta name="description" content="Intro">' +
    '<script src="/_astro/app.js"></script></head><body><main><a href="/docs/">Guide</a>' +
    '<script>const version = 123</script></main></body>';
  const hash = fingerprint(page);
  assert.equal(hash, fingerprint(page.replace("app.js", "app2.js").replace("123", "456")));
  for (const value of ["Guide", "/docs/", "Intro", "CLIFF"]) {
    assert.notEqual(hash, fingerprint(page.replace(value, value + "2")));
  }
});

test("bootstrap with homepages, then include additions, edits and removals", () => {
  const before = { "/": "a", "/en/": "b", "/docs/": "c", "/blog/": "d" };
  const after = { "/": "a", "/en/": "e", "/docs/": "c", "/ja/": "f" };
  assert.deepEqual(changes(null, before), ["/", "/en/"]);
  assert.deepEqual(changes(before, before), []);
  assert.deepEqual(changes(before, after), ["/en/", "/ja/", "/blog/"]);
});

test("batch same-site URLs and reject errors without making network calls", async () => {
  const batches = [];
  const send = async (url, options) => {
    assert.equal(url, "https://api.indexnow.org/indexnow");
    const { host, urlList } = JSON.parse(options.body);
    assert.equal(host, "cliff-format.github.io");
    assert.ok(urlList.every(item => item.startsWith("https://" + host + "/")));
    batches.push(urlList.length);
    return { status: batches.length === 1 ? 200 : 202 };
  };
  await notify([], "test", send);
  await notify(Array.from({ length: 10001 }, (_, i) => "/docs/" + i + "/"), "test", send);
  assert.deepEqual(batches, [10000, 1]);
  await assert.rejects(notify(["//other.org/"], "test", send));
  await assert.rejects(notify(["/"], "test", async () => ({ status: 429 })), /rejected/);
});
