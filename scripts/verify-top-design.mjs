// ローカルだけで、表示・診断への遷移・計測の送信内容を確認する。外部通信は行わない。
import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";

const origin = new URL(process.argv[2] ?? "http://127.0.0.1:3146").origin;
assert(["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname));
const version = "ja_top_design_v1_20261215";
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
try {
  for (const [width, height, route, storageBlocked = false] of [
    [390, 730, "/"], [1440, 900, "/"],
    [390, 730, "/", true], [390, 730, "/ko"],
  ]) {
    const label = `${route} ${width}x${height} storageBlocked=${storageBlocked}`;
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
    if (storageBlocked) {
      await page.evaluateOnNewDocument(() => {
        Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } });
      });
    }
    await page.goto(origin + route + "?utm_source=testsource&utm_medium=testmedium", { waitUntil: "load" });
    await page.waitForSelector(".top-hero-cta", { visible: true });
    const rendered = await page.evaluate(() => ({
      hasGroup: document.documentElement.dataset.topDesign !== undefined,
      text: document.querySelector("h1").innerText,
      bottom: document.querySelector(".top-hero-cta").getBoundingClientRect().bottom,
    }));
    assert.equal(rendered.hasGroup, false, label);
    if (route === "/") {
      assert.equal(rendered.text.replace(/\s/g, ""), "「友達から見たワタシは、どんな性格？」", label);
      assert(rendered.bottom <= height, label);
    } else {
      assert.equal(rendered.text, "“친구들에게는 이런 내가 보였구나”", label);
    }
    const heroImages = images.filter(path => /\/(top-felt-ja|keyvisual)/.test(path));
    const prefix = route === "/ko" ? "keyvisual-mobile." : width < 640 ? "top-felt-ja." : "top-felt-ja-desktop.";
    assert.equal(heroImages.length, 1, label);
    assert(heroImages[0].startsWith(`/_next/static/media/${prefix}`), label);
    if (!storageBlocked) {
      assert.equal(await page.evaluate(key => localStorage.getItem(key), version), null, label);
    }
    const flush = () => page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    const waitEvent = async name => {
      for (let i = 0; i < 60; i++) {
        const event = events.find(row => (row.eventName ?? row.event_name) === name);
        if (event) return event;
        await new Promise(resolve => setTimeout(resolve, 100));
      }
      throw Error(`Missing ${name} for ${label}`);
    };
    await flush();
    const view = await waitEvent("top_viewed");
    const checkMetadata = ({ metadata }) => {
      assert.equal(metadata.top_design_test, undefined, label);
      assert.equal(metadata.top_design_group, undefined, label);
      if (route === "/ko") {
        assert.equal(metadata.top_viewport, undefined, label);
        assert.equal(metadata.acqSource, undefined, label);
        assert.equal(metadata.acqMedium, undefined, label);
      } else {
        assert.equal(metadata.top_viewport, width < 640 ? "mobile" : "pc", label);
        assert.equal(metadata.acqSource, "testsource", label);
        assert.equal(metadata.acqMedium, "testmedium", label);
      }
    };
    checkMetadata(view);
    if (route === "/" && !storageBlocked) {
      await page.click(".top-hero-cta");
      await page.waitForFunction(() => location.pathname === "/diagnosis");
      await flush();
      const click = await waitEvent("top_cta_clicked");
      const start = await waitEvent("diagnosis_started");
      checkMetadata(click);
      const session = row => row.session_id ?? row.sessionId;
      assert(session(view) && session(view) === session(click) && session(click) === session(start));
    }
    assert.deepEqual(errors, []);
    console.log(label, "OK");
    await context.close();
  }
} finally {
  await browser.close();
}
