// ローカルだけで、表示・割り当て・計測の送信内容を確認する。外部通信は行わない。
import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";

const origin = new URL(process.argv[2] ?? "http://127.0.0.1:3146").origin;
assert(["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname));
const version = "ja_top_design_v1_20261215";
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
try {
  for (const [width, height, group] of [
    [390, 730, "a"], [390, 730, "b"], [1440, 900, "a"], [1440, 900, "b"],
    [390, 730, "blocked"], [390, 730, "ko"],
  ]) {
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    await page.setViewport({ width, height });
    const events = [];
    const images = [];
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.setRequestInterception(true);
    page.on("request", request => {
      const url = new URL(request.url());
      if (request.method() === "POST" && (url.pathname === "/api/event" || url.pathname.endsWith("/ingest_client_events"))) {
        const body = JSON.parse(request.postData());
        events.push(...(body.p_events ?? [body]));
      }
      if (url.origin !== origin || request.method() !== "GET" || url.pathname.startsWith("/api/")) {
        return request.respond({ status: 200, contentType: "application/json", body: "{}" });
      }
      if (url.pathname.startsWith("/_next/static/media/")) images.push(url.pathname);
      return request.continue();
    });
    await page.evaluateOnNewDocument((key, arm) => {
      if (arm === "blocked") {
        Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } });
      } else if (arm !== "ko" && !localStorage.getItem(key)) {
        const random = Math.random;
        Math.random = () => arm === "a" ? 0.49999 : 0.5;
        document.addEventListener("DOMContentLoaded", () => { Math.random = random; });
      }
    }, version, group);
    const route = group === "ko" ? "/ko" : "/";
    await page.goto(origin + route + "?utm_source=testsource&utm_medium=testmedium", { waitUntil: "load" });
    const read = () => page.evaluate(() => ({
      group: document.documentElement.dataset.topDesign ?? null,
      text: document.querySelector("h1").innerText,
      bottom: document.querySelector(".top-hero-cta").getBoundingClientRect().bottom,
    }));
    await page.waitForSelector(".top-hero-cta", { visible: true });
    const first = await read();
    const assigned = group === "a" || group === "b";
    assert.equal(first.group, assigned ? group : null);
    if (group !== "ko") {
      assert.equal(first.text.replace(/\s/g, ""), group === "b"
        ? "「友達から見たワタシは、どんな性格？」" : "「友達には、こんなワタシが見えてたんだ」");
      assert(first.bottom <= height);
      assert(images.some(path => path.includes(group === "b" ? "top-felt-ja" : "keyvisual")));
      assert(!images.some(path => path.includes(group === "b" ? "keyvisual" : "top-felt-ja")));
    }
    const flush = () => page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    const waitEvent = async name => {
      for (let i = 0; i < 60; i++) {
        const event = events.find(row => (row.eventName ?? row.event_name) === name);
        if (event) return event;
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      throw Error("Missing " + name + " for " + group);
    };
    await flush();
    const view = await waitEvent("top_viewed");
    assert.equal(view.metadata.top_design_group, assigned ? group : undefined);
    if (assigned) {
      assert.equal(view.metadata.top_design_test, version);
      assert.equal(view.metadata.top_viewport, width < 640 ? "mobile" : "pc");
      assert.equal(view.metadata.acqSource, "testsource");
      assert.equal(await page.evaluate(key => localStorage.getItem(key), version), group);
      await page.reload({ waitUntil: "load" });
      await page.waitForSelector(".top-hero-cta", { visible: true });
      assert.deepEqual(await read(), first);
      await page.click(".top-hero-cta");
      await page.waitForFunction(() => location.pathname === "/diagnosis");
      await flush();
      const click = await waitEvent("top_cta_clicked");
      const start = await waitEvent("diagnosis_started");
      assert.equal(click.metadata.top_design_group, group);
      const session = row => row.session_id ?? row.sessionId;
      assert(session(view) && session(view) === session(click) && session(click) === session(start));
    }
    assert.deepEqual(errors, []);
    console.log(width, group, "OK");
    await context.close();
  }
} finally {
  await browser.close();
}
