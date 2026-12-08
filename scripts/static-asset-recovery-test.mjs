import assert from "node:assert/strict";
import { test } from "node:test";
import vm from "node:vm";
import { MISSING_STATIC_ASSET_BOOTSTRAP, STATIC_ASSET_RECOVERY_SCRIPT } from "../src/lib/static-asset-recovery.mjs";

// 配信するスクリプトそのものを実行し、DOM・通信・遷移だけをメモリ内で再現する。
function page(path, { storage = new Map(), inputs = [], status = 404 } = {}) {
  const requests = [], redirects = [];
  const window = new EventTarget(), document = new EventTarget();
  const location = Object.assign(new URL(path, "https://local.test"), {
    replace: url => redirects.push(new URL(url)),
  });
  function element(tagName) {
    return Object.assign(new EventTarget(), {
      tagName, style: {}, children: [],
      appendChild(child) { this.children.push(child); },
      setAttribute(name, value) { this[name] = value; },
      remove() { document.body.children = document.body.children.filter(el => el !== this); },
    });
  }
  Object.assign(document, {
    body: element("body"), readyState: "complete", createElement: element,
    getElementById: id => document.body.children.find(el => el.id === id),
    querySelector: () => null, querySelectorAll: () => inputs,
  });
  const context = vm.createContext({
    window, document, location, URL,
    sessionStorage: { getItem: key => storage.get(key) ?? null, setItem: (k, v) => storage.set(k, v) },
    fetch: async (url, options) => {
      requests.push({ url, options });
      if (status === null) throw new Error("offline");
      return { status };
    },
  });
  function run(script = STATIC_ASSET_RECOVERY_SCRIPT) { vm.runInContext(script, context); }
  async function emit(type, props) {
    const event = new Event(type);
    for (const [name, value] of Object.entries(props)) Object.defineProperty(event, name, { value });
    window.dispatchEvent(event);
    await new Promise(resolve => setImmediate(resolve));
  }
  return { document, requests, redirects, storage, run, emit };
}

test("JS and CSS failures prompt once, cap HEAD probes and keep the page URL private", async () => {
  for (const tagName of ["SCRIPT", "LINK"]) {
    const p = page("/?private=private-token");
    p.run();
    assert.equal(p.requests.length, 0);
    for (let i = 0; i < 6; i++) {
      const url = "/_next/static/chunk-" + i + (tagName === "SCRIPT" ? ".js" : ".css") + "?dpl=old";
      const target = tagName === "SCRIPT" ? { tagName, src: url } : { tagName, href: url, rel: "stylesheet" };
      await p.emit("error", { target });
    }
    assert.equal(p.requests.length, 3);
    assert.ok(p.requests.every(({ options }) => options.method === "HEAD"));
    const log = p.storage.get("wt_missing_static_assets_v1");
    assert.equal(JSON.parse(log).length, 3);
    assert.ok(JSON.parse(log).every(entry => entry.deployment === "old" && entry.status === 404));
    assert.ok(!log.includes("private-token"));
    assert.equal(p.document.body.children.length, 1);
    const [notice] = p.document.body.children;
    assert.equal(notice.id, "wt-asset-recovery");
    assert.equal(notice.role, "alert");
    notice.children.at(-1).dispatchEvent(new Event("click"));
    assert.equal(p.document.body.children.length, 0);
    assert.equal(p.redirects.length, 0);
  }
});

test("unrelated errors, external assets, HTTP 503 and offline probes leave the page alone", async () => {
  for (const status of [503, null]) {
    const p = page("/", { status });
    p.run();
    for (const target of [{ tagName: "IMG", src: "/image.png" }, { tagName: "SCRIPT", src: "/api/example" },
      { tagName: "SCRIPT", src: "https://other.test/_next/static/ad.js" }, {}]) {
      await p.emit("error", { target });
    }
    assert.equal(p.requests.length, 0);
    await p.emit("error", { target: { tagName: "SCRIPT", src: "/_next/static/file.js" } });
    assert.equal(p.requests.length, 1);
    assert.equal(p.document.body.children.length, 0);
    assert.equal(p.redirects.length, 0);
  }
});

test("saved results refresh once and preserve their locale, owner path, query and hash", () => {
  for (const prefix of ["", "/ko", "/en", "/id"]) {
    const path = prefix + "/me/offline?session_id=offline-session&utm_source=x#paid";
    const p = page(path);
    p.run(MISSING_STATIC_ASSET_BOOTSTRAP);
    assert.equal(p.redirects.length, 1);
    const [url] = p.redirects;
    assert.equal(url.pathname, prefix + "/me/offline");
    assert.equal(url.searchParams.get("session_id"), "offline-session");
    assert.equal(url.searchParams.get("utm_source"), "x");
    assert.equal(url.hash, "#paid");
    assert.ok(url.searchParams.has("_wt_asset_refresh"));
    const next = page(url.href, { storage: p.storage });
    next.run(MISSING_STATIC_ASSET_BOOTSTRAP);
    assert.equal(next.redirects.length, 0);
    assert.equal(next.document.body.children[0].role, "alert");
  }
});

test("a failed dynamic import preserves drafts until the user chooses to refresh", async () => {
  for (const prefilled of [false, true]) {
    const inputs = prefilled ? [{ tagName: "TEXTAREA", value: "draft", defaultValue: "draft" }] : [];
    const p = page("/me/offline", { inputs });
    p.run();
    if (!prefilled) p.document.dispatchEvent(new Event("input"));
    await p.emit("unhandledrejection", {
      reason: new Error("Failed to fetch dynamically imported module: https://local.test/_next/static/dynamic.js"),
    });
    assert.equal(p.requests.length, 1);
    assert.equal(p.redirects.length, 0);
    if (prefilled) assert.equal(inputs[0].value, "draft");
    p.document.body.children[0].children[1].dispatchEvent(new Event("click"));
    assert.equal(p.redirects.length, 1);
    assert.ok(p.redirects[0].searchParams.has("_wt_asset_refresh"));
  }
});
