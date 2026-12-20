// Run against a local production build only. Never send analytics, answers, or customer data.
import { readdirSync } from "node:fs";
import { englishArticles, japaneseArticles } from "./verify-parity-data.mjs";
import { profiles } from "../src/i18n/en/profiles.ts";
import puppeteer from "puppeteer-core";
import { browserArgs, requireIsolatedWorker } from "./cf-isolation.mjs";

const origin = "http://127.0.0.1:3447";
const pages = ["/en", ...readdirSync(".next/server/app/en", {recursive:true})
  .filter(file => file.endsWith(".html") && !/dev-preview|reading-preview/.test(file))
  .map(file => "/en/" + file.slice(0,-5)), "/en/login"];
await requireIsolatedWorker(origin);
const browser = await puppeteer.launch({
  args: browserArgs,
  executablePath:process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  headless:true,
});
const failures = [];
try {
  for (const width of [390,1440]) {
    const queue = [...pages];
    await Promise.all(Array.from({length:3}, async () => {
      const page = await browser.newPage();
      await page.setViewport({width,height:900});
      // The choice itself is exercised in verify-i18n-browser. Read articles
      // with measurement declined so the fixed prompt cannot cover controls.
      await page.browserContext().setCookie({name:"wt_en_measurement_v1",value:"denied",url:origin});
      await page.setRequestInterception(true);
      page.on("request", request => {
        const url = new URL(request.url());
        if (url.origin !== origin || request.method() !== "GET") return request.respond({status:204});
        if (url.pathname.startsWith("/api/")) return request.respond({status:200,contentType:"application/json",body:"{}"});
        return request.continue();
      });
      page.on("pageerror", error => failures.push([width,page.url(),error.message]));
      while (queue.length) {
        const path = queue.shift();
        const response = await page.goto(origin+path,{waitUntil:"load",timeout:45000});
        if (!response.ok() && response.status() !== 304) failures.push([width,path,response.status()]);
        await page.evaluate(() => document.fonts.ready);
        if (path.startsWith("/en/preview/")) {
          const profile = profiles[path.split("/").at(-1)];
          // The result loading shell may still be visible when the load event fires.
          await page.waitForFunction(text => document.body.innerText.includes(text),
            {timeout:10000}, profile.observation).catch(() => failures.push([width,path,"opening timeout"]));
          const body = await page.evaluate(() => document.body.innerText.replace(/[\u200b\u2060]/g, ""));
          if (!profile || !body.includes(profile.observation) || !body.includes(profile.effect) ||
              body.includes(profile.caution) || body.includes(profile.adjustment) || body.includes(profile.connection)) failures.push([width,path,"profile or preview boundary",body.slice(0,120)]);
        }
        const expected = japaneseArticles.find(a => path === "/en/articles/" + a.slug)
          ?.references?.filter(entry => !/[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u.test(entry));
        if (expected) {
          const article = englishArticles.find(item => path === "/en/articles/" + item.slug);
          const title = await page.$eval("article h1", node => node.textContent);
          const lead = await page.$$eval("article > div > p", nodes => nodes.map(node => node.textContent));
          if (title !== article.title || JSON.stringify(lead) !== JSON.stringify(article.lead))
            failures.push([width,path,"article title or lead mismatch"]);
          const rendered = await page.$$eval("article > section", sections => sections.map(section => ({
            heading: section.querySelector("h2")?.textContent,
            paragraphs: Array.from(section.querySelectorAll(":scope > div > p"), p => p.textContent),
            list: Array.from(section.querySelectorAll("li"), li => ({
              term: li.querySelector("h3")?.textContent, body: li.querySelector("p")?.textContent,
            })),
          })));
          const wanted = article.sections.map(({heading, paragraphs, list = []}) => ({heading, paragraphs, list}));
          if (JSON.stringify(rendered) !== JSON.stringify(wanted)) failures.push([width,path,"article content mismatch"]);
          await page.waitForSelector("#references summary", {visible:true});
          await page.$eval("#references summary", el => el.scrollIntoView({block:"center",behavior:"instant"}));
          await page.click("#references summary");
          const actual = await page.$$eval("#references[open] li", nodes => nodes.map(n => n.textContent));
          if (JSON.stringify(actual) !== JSON.stringify(expected)) failures.push([width,path,"reading list mismatch"]);
        }
        const issues = await page.evaluate(() => {
          const result = [];
          const root = document.documentElement;
          if (root.lang !== "en") result.push(root.lang);
          if (root.scrollWidth > innerWidth + 1) result.push("width " + root.scrollWidth);
          const copy = document.title + " " + document.body.innerText.replaceAll("日本語","").replaceAll("한국어","");
          if (/[ぁ-んァ-ン一-龥가-힣]/.test(copy)) result.push(copy.match(/.{0,15}[ぁ-んァ-ン一-龥가-힣].{0,15}/)?.[0]);
          if (document.title.split("Alice Personalities").length !== 2) result.push(document.title);
          if (location.pathname.startsWith("/en/articles/") && !document.querySelector("#references li")) result.push("missing reading list");
          if (!location.pathname.startsWith("/en")) result.push(location.pathname);
          return result;
        });
        if (issues.length) failures.push([width,path,...issues]);
      }
      await page.close();
    }));
  }
} finally {
  await browser.close();
}
console.log(pages.length,"paths at 390px and 1440px;", failures.length,"issues");
if (failures.length) {
  console.error(JSON.stringify(failures,null,2));
  process.exitCode=1;
}
