import assert from "node:assert/strict";
import { loginKeepsOtherDevices, resolveLoginSessionToken } from "../src/lib/session-login-token.ts";

// users.session_token の代わりをする小さな入れ物。DB と同じく
// 「NULL のときだけ書き込む」を1回の操作として扱う。
function fakeUsers(initial = {}) {
  const tokens = new Map(Object.entries(initial));
  const writes = [];
  return {
    tokens,
    writes,
    store: {
      async read(id) { return tokens.get(id) ?? null; },
      async claimIfEmpty(id, token) {
        if (tokens.get(id)) return false;
        tokens.set(id, token);
        writes.push(token);
        return true;
      },
    },
  };
}
let n = 0;
const generate = () => `fresh-${++n}`;

// 1. すでにログイン中の端末があるアカウントに、2台目がログインする。
//    2台目は同じ token を受け取り、DB は書き換わらない (= 1台目は弾かれない)。
{
  const db = fakeUsers({ u1: "phone-token" });
  const pcToken = await resolveLoginSessionToken("u1", db.store, generate);
  assert.equal(pcToken, "phone-token");
  assert.equal(db.tokens.get("u1"), "phone-token");
  assert.deepEqual(db.writes, []);
  // 3台目も同じ。
  assert.equal(await resolveLoginSessionToken("u1", db.store, generate), "phone-token");
  assert.deepEqual(db.writes, []);
}

// 2. token がまだ無い行 (レガシー行) は、初回ログインで新しく作る。
//    その次にログインした端末は、作られた token を受け取る。
{
  const db = fakeUsers();
  const first = await resolveLoginSessionToken("u2", db.store, generate);
  assert.match(first, /^fresh-/);
  assert.equal(db.tokens.get("u2"), first);
  const second = await resolveLoginSessionToken("u2", db.store, generate);
  assert.equal(second, first);
  assert.deepEqual(db.writes, [first]);
}

// 3. token が無い行に2台が同時にログインした。先に書いたほうに合わせ、
//    あとから来たほうが上書きして先の端末を弾くことはしない。
{
  const db = fakeUsers();
  const racing = {
    ...db.store,
    async claimIfEmpty(id, token) {
      // 読んでから書くまでのあいだに、別の端末が先に入れた。
      db.tokens.set(id, "other-device-token");
      return db.store.claimIfEmpty(id, token);
    },
  };
  assert.equal(await resolveLoginSessionToken("u3", racing, generate), "other-device-token");
  assert.equal(db.tokens.get("u3"), "other-device-token");
}

// 4. アカウントごとに token は別。ほかの人の token を受け取ることはない。
{
  const db = fakeUsers({ a: "token-a", b: "token-b" });
  assert.equal(await resolveLoginSessionToken("a", db.store, generate), "token-a");
  assert.equal(await resolveLoginSessionToken("b", db.store, generate), "token-b");
}

// 5. DB が読めないときは、token を作らずに失敗させる (ログインはエラー画面へ)。
{
  const db = fakeUsers({ u5: "kept" });
  await assert.rejects(resolveLoginSessionToken("u5", {
    ...db.store, async read() { throw new Error("database unavailable"); },
  }, generate));
  assert.equal(db.tokens.get("u5"), "kept");
  await assert.rejects(resolveLoginSessionToken("gone", {
    async read() { return null; },
    async claimIfEmpty() { return false; },
  }, generate));
}

// 6. ほかの端末を残すのは、以前からメール確認が済んでいた行へのログインだけ。
//    初めて確認が済んだとき・確認の状態が読めなかったときは作り直す
//    (未確認のうちに token を持った端末を、確認済みのアカウントに残さない)。
assert.equal(loginKeepsOtherDevices({ firstVerification: false, verificationUnknown: false }), true);
assert.equal(loginKeepsOtherDevices({ firstVerification: true, verificationUnknown: false }), false);
assert.equal(loginKeepsOtherDevices({ firstVerification: false, verificationUnknown: true }), false);
assert.equal(loginKeepsOtherDevices({ firstVerification: true, verificationUnknown: true }), false);

console.log("Session login token checks passed: second device keeps the first signed in, first login, simultaneous login, account separation, failure handling and re-issue on first email confirmation.");
