import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { japaneseArticles } from "./verify-parity-data.mjs";
import { settings, friends, friendCopy } from "./verify-question-data.mjs";
import puppeteer from "puppeteer-core";
import { browserArgs, requireIsolatedWorker } from "./cf-isolation.mjs";

const origin = new URL(process.argv[2] ?? "http://127.0.0.1:3447").origin;
assert.equal(new URL(origin).hostname, "127.0.0.1");
// 保存は行わず、ページを進めて実際の文面・順番・回答欄を全件検査する。
async function checkQuestions(page, expected, next) {
  const selector = 'div[aria-label] > p.phrase-jp';
  for (let start = 0; start < expected.length; start += 10) {
    await page.waitForFunction((selector, first) =>
      document.querySelector(selector)?.textContent.replace(/[\u200b\u2060]/g, "") === first,
      { timeout: 8000 }, selector, expected[start]);
    const actual = await page.$$eval(selector, nodes =>
      nodes.map(node => node.textContent.replace(/[\u200b\u2060]/g, "")));
    assert.deepEqual(actual, expected.slice(start, start + 10));
    assert.equal(await page.$$eval("main button[aria-pressed]", nodes => nodes.length), 70);
    if (start + 10 === expected.length) break;
    await page.$$eval("main button[aria-pressed]", buttons => {
      for (let index = 3; index < buttons.length; index += 7) buttons[index].click();
    });
    await page.waitForFunction(label => Array.from(document.querySelectorAll("main button.sora-cta"))
      .some(button => button.textContent.trim() === label && !button.disabled), { timeout: 5000 }, next);
    await page.evaluate(label => Array.from(document.querySelectorAll("main button.sora-cta"))
      .find(button => button.textContent.trim() === label).click(), next);
  }
}

await requireIsolatedWorker(origin);
const browser = await puppeteer.launch({
  args: browserArgs,
  executablePath: process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless: true,
});
try {
  for (const lang of ["ja", "ko", "en", "id"]) {
    const copy = JSON.parse(readFileSync(new URL("../src/i18n/catalog/" + lang + ".json", import.meta.url)));
    const prefix = lang === "ja" ? "" : "/" + lang;
    const page = await browser.newPage();
    await page.setRequestInterception(true);
    page.on("request", request => {
      const url = new URL(request.url());
      if (url.origin !== origin || request.method() !== "GET") return request.respond({status: 204});
      if (url.pathname === "/api/friend-info") {
        return request.respond({status: 200, contentType: "application/json", body: JSON.stringify({displayName:"Mika"})});
      }
      if (url.pathname.startsWith("/api/")) return request.respond({status: 200, contentType: "application/json", body: "{}"});
      return request.continue();
    });
    const errors = [];
    page.on("pageerror", e => errors.push(e.message));
    if (lang === "en") {
      const measurements = [];
      page.on("request", req => {
        if (/ingest_client_events|\/api\/event$|googletagmanager|google-analytics|\/api\/checkout\/meta-purchase/.test(req.url())) measurements.push(new URL(req.url()).pathname);
      });
      const view = () => page.evaluate(() => ({
        ready: !!window.dataLayer?.some(item => item.event === "measurement_ready"),
        click: localStorage.getItem("wt_ad_ttclid"),
      }));
      const off = {ready:false, click:null};
      await page.setViewport({width:390,height:844});
      await page.goto(origin + "/en?ttclid=offline", {waitUntil:"networkidle2"});
      assert.deepEqual(await view(), off);
      assert.deepEqual(measurements, []);
      const buttons = "#measurement button";
      const sizes = await page.$$eval(buttons, nodes => nodes.map(n => [n.offsetWidth,n.offsetHeight]));
      assert.equal(sizes.length, 2);
      assert.deepEqual(sizes[0], sizes[1]);
      await page.click(buttons + ":last-child");
      await page.waitForSelector("#measurement", {hidden:true,timeout:5000});
      await page.reload({waitUntil:"networkidle2"});
      assert.equal(await page.$("#measurement"), null);
      assert.deepEqual(await view(), off);
      assert.deepEqual(measurements, []);
      await page.goto(origin + "/en/privacy#measurement", {waitUntil:"networkidle2"});
      await page.click(buttons + ":first-child");
      await page.waitForFunction(() => window.dataLayer?.some(item => item.event === "measurement_ready"), {timeout:5000});
      await page.goto(origin + "/en?ttclid=offline", {waitUntil:"networkidle2"});
      assert.deepEqual(await view(), {ready:true,click:"offline"});
      await page.goto(origin + "/en/privacy#measurement", {waitUntil:"networkidle2"});
      await Promise.all([page.waitForNavigation({waitUntil:"networkidle2",timeout:10000}),page.click(buttons + ":last-child")]);
      assert.equal((await view()).ready, false);
      measurements.length = 0;
      await page.goto(origin + "/en?ttclid=changed", {waitUntil:"networkidle2"});
      assert.notEqual((await view()).click, "changed");
      assert.deepEqual(measurements, []);
      console.log("English consent verified: no choice, decline, persist, allow, revoke");
    }
    for (const path of ["/", "/articles", "/diagnosis"]) {
      const url = origin + (path === "/" ? prefix || "/" : prefix + path);
      const response = await page.goto(url, {waitUntil:"networkidle2", timeout:90000});
      assert.equal(response.status(), 200, url);
      // Check the original response before any client-side language correction.
      const htmlTag = (await response.text()).match(/<html\b[^>]*>/i)?.[0] ?? "";
      assert.match(htmlTag, new RegExp(' lang="' + lang + '"'), url);
      assert.match(htmlTag, / dir="ltr"/, url);
      await page.waitForFunction(lang => document.documentElement.lang === lang, {}, lang);
      if (path !== "/diagnosis") {
        const links = await page.$$eval("dialog a[hreflang]", nodes =>
          Object.fromEntries(nodes.map(node => [node.hreflang, node.getAttribute("href")])));
        for (const target of ["ja", "ko", "en", "id"]) {
          if (target === lang) continue;
          const root = target === "ja" ? "" : "/" + target;
          assert.equal(links[target], path === "/" ? root || "/" : root + path);
        }
      }
      for (const width of [390, 1440]) {
        await page.setViewport({width, height:900});
        const snapshot = await page.evaluate(() => ({
          heading: document.querySelector("h1")?.innerText,
          links: Array.from(document.querySelectorAll('main a[href]'), a => a.getAttribute("href")),
          overflow: document.documentElement.scrollWidth - innerWidth,
        }));
        console.log(lang, path, width, snapshot.heading?.replaceAll("\n",""), snapshot.links.length, snapshot.overflow);
        assert.ok(snapshot.overflow <= 1, url);
        assert.ok(snapshot.heading?.trim(), url);
        if (path === "/diagnosis") assert.equal(snapshot.heading.replaceAll("\n", ""), copy.diagnosisHeroTitle);
        if (path === "/articles") {
          assert.equal(snapshot.heading, copy.articlesTitle);
          const links = snapshot.links.filter(link => link.startsWith(prefix + "/articles/"));
          assert.deepEqual(links.sort(), japaneseArticles.map(a => prefix + "/articles/" + a.slug).sort());
          const toggle = "main button[aria-controls]";
          await page.click(toggle);
          await page.click("main ul:not(.grid) li:nth-child(2) button");
          const count = await page.$$eval("main ul.grid a", links => links.length);
          assert.ok(count > 0 && count < links.length);
          await page.click(toggle);
          await page.click("main ul:not(.grid) li:first-child button");
          await page.waitForFunction(n => document.querySelectorAll("main ul.grid a").length === n, {}, links.length);
        }
        if (path === "/") {
          assert.ok(snapshot.links.includes(prefix + "/diagnosis"));
          assert.equal(await page.$eval(".top-hero-cta", el => el.textContent), copy.heroButton);
          if (lang !== "ja") assert.equal(snapshot.heading, copy.heroTitle);
        }
      }
    }
    for (const width of [390, 1440]) {
      await page.setViewport({width, height:900});
      await page.goto(origin + prefix + "/diagnosis", {waitUntil:"networkidle2"});
      await checkQuestions(page, settings[lang].questions.map(q => q.text), copy.diagnosisNextButton);
      await page.goto(origin + prefix + "/friend/localFixture", {waitUntil:"networkidle2"});
      await page.type("#perceiver-name", "Kai");
      const expected = friends.FRIEND_QUESTIONS_V2.map(q => friendCopy.friendQuestionText(lang, q, "Mika"));
      await checkQuestions(page, expected, friendCopy.FRIEND_COPY[lang].next);
      console.log(lang, width, "50 self and 30 friend questions verified");
    }
    if (lang === "en") {
      await page.goto(origin + "/en/share/localFixture", {waitUntil:"networkidle2"});
      assert.equal(await page.$eval("main p", el => el.innerText.trim()), "Alice Personalities");
      await page.setUserAgent("facebookexternalhit/1.1");
      const response = await page.goto(origin + "/en/friend/localFixture?ref=facebook", {waitUntil:"domcontentloaded"});
      const urls = await page.evaluate(html => {
        const doc = new DOMParser().parseFromString(html, "text/html");
        return Array.from(doc.head.querySelectorAll('meta[property="og:url"]'), el => el.content);
      }, await response.text());
      assert.deepEqual(urls, ["https://www.watashi-torisetsu.com/en/friend/localFixture"]);
      console.log("English share fallback and invitation og:url verified");
    }
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
