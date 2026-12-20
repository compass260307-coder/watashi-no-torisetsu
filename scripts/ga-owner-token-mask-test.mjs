// Offline only: the real init script, tracker component and track() run in a VM.
// No analytics endpoint, database or application API receives any request.
// 本人用 URL の合言葉 (owner_token) が、GA に渡す値に入らないことを確かめる。
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const root = new URL("../", import.meta.url);
const source = (path) => readFileSync(new URL(path, root), "utf8");
function moduleFrom(code, dependencies = {}, globals = {}) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(code, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, { exports, ...globals, require: (name) => {
    assert.ok(name in dependencies, "Unmocked dependency: " + name);
    return dependencies[name];
  } });
  return exports;
}

const TOKEN = "Abc123SecretToken0000zz";
const ORIGIN = "https://www.watashi-torisetsu.com";
const GA_ID = "G-TEST000000";
const productionEnv = {
  NODE_ENV: "production",
  NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
  NEXT_PUBLIC_GA_MEASUREMENT_ID: GA_ID,
};
const measurement = moduleFrom(source("src/lib/third-party-measurement.ts"), {}, { process: { env: productionEnv } });
const noToken = (value, label) => assert.ok(!JSON.stringify(value).includes(TOKEN), `${label}: 合言葉が残っている`);

// 1. パスの伏せ方
const maskCases = [
  [`/me/${TOKEN}`, "/me/masked"],
  [`/ko/me/${TOKEN}`, "/ko/me/masked"],
  [`/en/me/${TOKEN}?paid=1#top`, "/en/me/masked?paid=1#top"],
  [`/tako/${TOKEN}`, "/tako/masked"],
  [`/id/tako/${TOKEN}/friend/p-1`, "/id/tako/masked/friend/p-1"],
  [`/report/${TOKEN}/print`, "/report/masked/print"],
  [`/tako-report/${TOKEN}/print`, "/tako-report/masked/print"],
  ["/", "/"],
  ["/types", "/types"],
  ["/me", "/me"],
  ["/friend/INVITE1", "/friend/INVITE1"],
  ["/articles/me/abc", "/articles/me/abc"],
];
for (const [input, expected] of maskCases) {
  assert.equal(measurement.maskOwnerTokenInPath(input), expected, input);
}
assert.equal(measurement.maskOwnerTokenInUrl(`${ORIGIN}/me/${TOKEN}?a=1`, ORIGIN), `${ORIGIN}/me/masked?a=1`);
assert.equal(
  measurement.maskOwnerTokenInUrl(`https://other.example/me/${TOKEN}`, ORIGIN),
  `https://other.example/me/${TOKEN}`,
  "ほかのサイトの URL は書き換えない",
);
assert.equal(measurement.maskOwnerTokenInUrl("", ORIGIN), "");

// 2. 初回の page_view (共通レイアウトに出すスクリプト)。コンポーネントの実際の出力を動かす。
const jsxRuntime = { jsx: (type, props) => ({ type, props }), jsxs: (type, props) => ({ type, props }) };
const gaComponent = moduleFrom(source("src/components/GoogleAnalytics.tsx"), {
  "next/script": { __esModule: true, default: "Script" },
  "react/jsx-runtime": jsxRuntime,
  "@/lib/third-party-measurement": measurement,
}, { process: { env: productionEnv } });
const rendered = gaComponent.default();
assert.equal(rendered.type, "Script");
const initScript = rendered.props.children;
assert.equal(typeof initScript, "string", "初期化スクリプトは文字列で渡す");

function runInit({ pathname, search = "", hash = "", referrer = "" }) {
  const appended = [];
  const window = { location: { origin: ORIGIN, pathname, search, hash, href: ORIGIN + pathname + search + hash } };
  const document = {
    referrer,
    createElement: () => ({}),
    head: { appendChild: (node) => appended.push(node) },
  };
  vm.runInNewContext(initScript, { window, document, Date });
  const calls = (window.dataLayer ?? []).map((args) => Array.from(args));
  return { calls, config: calls.find((call) => call[0] === "config"), appended };
}

for (const page of [
  { pathname: `/me/${TOKEN}`, search: "?paid=1", hash: "#perk" },
  { pathname: `/ko/tako/${TOKEN}/friend/p-1` },
  { pathname: `/me/${TOKEN}`, referrer: `${ORIGIN}/tako/${TOKEN}` },
  { pathname: "/types", referrer: `${ORIGIN}/me/${TOKEN}` },
  { pathname: "/types", referrer: "https://x.com/some/post" },
  { pathname: "/", search: "?utm_source=x" },
]) {
  const label = `init ${page.pathname}${page.search ?? ""} ref=${page.referrer ?? ""}`;
  const { calls, config, appended } = runInit(page);
  assert.ok(config, `${label}: config が呼ばれる`);
  assert.equal(config[1], GA_ID);
  assert.equal(appended.length, 1, `${label}: gtag.js を1回読み込む`);
  noToken(calls, label);
  const href = ORIGIN + page.pathname + (page.search ?? "") + (page.hash ?? "");
  // ブラウザ用スクリプトと TypeScript 側の計算が同じ結果になること。
  assert.deepEqual(
    { ...config[2] },
    { ...measurement.buildGaPageParams({ origin: ORIGIN, pagePath: page.pathname, href, referrer: page.referrer ?? "" }) },
    label,
  );
  if (!page.pathname.includes(TOKEN)) {
    // 合言葉の無いページでは、送る値は今までと同じ (page_location はアドレスバーの URL そのまま)。
    assert.equal(config[2].page_path, page.pathname, label);
    assert.equal(config[2].page_location, href, label);
  }
  if (!(page.referrer ?? "").includes(TOKEN)) {
    assert.ok(!("page_referrer" in config[2]), `${label}: 伏せる必要が無いときは page_referrer を付けない`);
  }
}
assert.equal(runInit({ pathname: `/me/${TOKEN}` }).config[2].page_location, `${ORIGIN}/me/masked`);
assert.equal(
  runInit({ pathname: "/types", referrer: `${ORIGIN}/me/${TOKEN}` }).config[2].page_referrer,
  `${ORIGIN}/me/masked`,
);
// 社内向けページでは今までどおり何も読み込まない。
const internal = runInit({ pathname: "/internal/numbers" });
assert.equal(internal.calls.length, 0);
assert.equal(internal.appended.length, 0);

// 3. ページ内の移動 (GoogleAnalyticsTracker)。
//    最初の表示では今までどおり config だけを呼び、移動のたびに伏せた値で page_view を送る。
//    (GA の「ブラウザの履歴イベントに基づくページの変更」を切って使う。切らないと自動の分と二重になる)
function createTracker(initialPathname, initialQuery = "") {
  const calls = [];
  const state = { pathname: initialPathname, query: initialQuery };
  const refs = [];
  let refIndex = 0;
  const window = { gtag: (...args) => calls.push(args), location: { origin: ORIGIN } };
  const tracker = moduleFrom(source("src/components/GoogleAnalyticsTracker.tsx"), {
    react: {
      useEffect: (effect) => { effect(); },
      useRef: (initial) => (refs[refIndex++] ??= { current: initial }),
    },
    "next/navigation": {
      usePathname: () => state.pathname,
      useSearchParams: () => ({ toString: () => state.query }),
    },
    "@/lib/third-party-measurement": measurement,
  }, { process: { env: productionEnv }, window });
  const render = () => { refIndex = 0; tracker.default(); };
  const plain = (value) => JSON.parse(JSON.stringify(value));
  render();
  return {
    calls,
    initial: plain(calls),
    navigate(pathname, query = "") {
      const from = calls.length;
      state.pathname = pathname;
      state.query = query;
      render();
      return plain(calls.slice(from));
    },
  };
}
const spa = createTracker(`/me/${TOKEN}`, "paid=1");
assert.deepEqual(spa.initial, [["config", GA_ID, { page_path: "/me/masked?paid=1" }]], "最初の表示は今までと同じ config だけ");

assert.deepEqual(spa.navigate("/types"), [
  ["set", { page_referrer: `${ORIGIN}/me/masked?paid=1` }],
  ["event", "page_view", {
    page_path: "/types",
    page_location: `${ORIGIN}/types`,
    page_referrer: `${ORIGIN}/me/masked?paid=1`,
  }],
], "合言葉のあるページから出るとき、前のページの値を伏せる");

assert.deepEqual(spa.navigate(`/ko/tako/${TOKEN}`, "from=nav"), [
  ["set", { page_referrer: `${ORIGIN}/types` }],
  ["event", "page_view", {
    page_path: "/ko/tako/masked?from=nav",
    page_location: `${ORIGIN}/ko/tako/masked?from=nav`,
    page_referrer: `${ORIGIN}/types`,
  }],
], "合言葉のあるページへ入るとき、ページの値を伏せる");

assert.deepEqual(spa.navigate(`/ko/tako/${TOKEN}`, "from=nav"), [], "URL が変わらない再描画では送らない");
assert.deepEqual(spa.navigate("/internal/numbers"), [], "社内向けページでは送らない");
assert.deepEqual(spa.navigate("/"), [
  ["set", { page_referrer: `${ORIGIN}/internal/numbers` }],
  ["event", "page_view", { page_path: "/", page_location: `${ORIGIN}/`, page_referrer: `${ORIGIN}/internal/numbers` }],
]);
noToken(spa.calls, "tracker");
assert.ok(!spa.calls.slice(1).some((call) => call[0] === "config"), "移動のときは config を呼ばない");

assert.deepEqual(createTracker("/types").initial, [["config", GA_ID, { page_path: "/types" }]], "合言葉の無いページは今までと同じ");
assert.equal(createTracker("/internal/numbers").calls.length, 0);

// 4. track(): GA へ渡すイベントには合言葉を入れない。自前の記録 (Supabase / /api/event) には今までどおり残す。
function runTrack(locale = "ko", cookie = "", revoke = false) {
  const gtagCalls = [];
  const fetchCalls = [];
  const timers = [];
  const storage = () => {
    const map = new Map();
    return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
  };
  const window = {
    gtag: (...args) => gtagCalls.push(args),
    location: { pathname: `/${locale}/me/${TOKEN}`, search: "", origin: ORIGIN },
    addEventListener: () => {},
  };
  const document = { cookie, addEventListener: () => {}, visibilityState: "visible" };
  const policy = moduleFrom(source("src/lib/third-party-measurement.ts"), {}, { window, document });
  const track = moduleFrom(source("src/lib/track.ts"), { "@/lib/third-party-measurement": policy }, {
    process: { env: {} },
    window,
    document,
    sessionStorage: storage(),
    localStorage: storage(),
    fetch: (url, init) => { fetchCalls.push({ url, body: JSON.parse(init.body) }); return Promise.resolve({ ok: true, status: 200 }); },
    setTimeout: (fn) => { timers.push(fn); return timers.length; },
    clearTimeout: () => {},
    crypto: globalThis.crypto, URLSearchParams, Date, JSON, Math,
  });
  track.track("result_viewed", {
    ownerToken: TOKEN,
    inviteCode: "INVITE1",
    metadata: { friendCount: 2, source: "nav_badge", destination: `/me/${TOKEN}` },
  });
  if (revoke) document.cookie = measurement.EN_MEASUREMENT_COOKIE + "=denied";
  if (locale === "en") track.trackViaApi("about_viewed");
  timers.forEach((fn) => fn());
  return { gtagCalls, fetchCalls };
}
const granted = measurement.EN_MEASUREMENT_COOKIE + "=granted";
for (const cookie of ["", "wt_en_measurement_v1=denied", "other_" + granted, granted + "bad", granted + "; " + granted]) {
  assert.deepEqual(runTrack("en", cookie), { gtagCalls: [], fetchCalls: [] });
}
const optedIn = runTrack("en", "other=1; " + granted);
assert.equal(optedIn.gtagCalls.length, 1);
assert.equal(optedIn.fetchCalls.length, 2);
assert.equal(runTrack("en", granted, true).fetchCalls.length, 0);
const tracked = runTrack();
assert.equal(tracked.gtagCalls.length, 1);
const [command, eventName, gaParams] = tracked.gtagCalls[0];
assert.equal(command, "event");
assert.equal(eventName, "result_viewed");
noToken(tracked.gtagCalls, "track → GA");
assert.ok(!("owner_token" in gaParams), "GA には owner_token の項目を送らない");
assert.equal(gaParams.destination, "/me/masked");
assert.equal(gaParams.invite_code, "INVITE1");
assert.equal(gaParams.friendCount, 2);
assert.equal(gaParams.source, "nav_badge");
assert.equal(gaParams.locale, "ko");
// 自前の記録は変えない。
assert.equal(tracked.fetchCalls.length, 1);
assert.equal(tracked.fetchCalls[0].url, "/api/event");
assert.equal(tracked.fetchCalls[0].body.ownerToken, TOKEN);
assert.equal(tracked.fetchCalls[0].body.metadata.destination, `/me/${TOKEN}`);

console.log("ga-owner-token-mask-test: ok");
