// ログイン時に端末へ渡す session_token を決める。
//
// 以前はログインのたびに users.session_token を作り直していたため、あとから
// ログインした端末だけが残り、先にログインしていた端末は弾かれていた。
// ここでは「すでに token があればそれをそのまま渡す」ことで、同じアカウントに
// 複数の端末から同時に入っていられるようにする。
//
// token を作り直すのは、まだ token が無い行 (レガシー行・破棄後) のときだけ。
// 全端末をまとめて締め出したいときは rotateSession (session.ts) を使う。
//
// ただし、token を使い回してよいのは「このログインより前からメール確認が済んで
// いた行」だけ (loginKeepsOtherDevices)。未確認の行の token は、その行を作った
// 端末なら誰でも持っている。たとえば他人のメールアドレスを決済画面に入れて
// 行にメールを載せておき、本人がログインして確認を済ませるのを待つ、という
// 乗っ取りを防ぐため、初めて確認が済んだログインでは従来どおり作り直す。
//
// DB への読み書きは store に切り出してある (scripts/session-login-token-test.mjs
// から DB なしで確かめられるように)。

/**
 * このログインで、ほかの端末のログインを残してよいか。
 *
 * - firstVerification: このログインで初めて email_verified_at が入った
 * - verificationUnknown: email_verified_at の更新が失敗して、どちらか分からない
 *
 * どちらかに当てはまるときは false (= token を作り直し、ほかの端末は弾く)。
 */
export function loginKeepsOtherDevices(state: {
  firstVerification: boolean;
  verificationUnknown: boolean;
}): boolean {
  return !state.firstVerification && !state.verificationUnknown;
}

export interface LoginSessionTokenStore {
  /** users.session_token を読む。行が無い・token が無いときは null。 */
  read(userId: string): Promise<string | null>;
  /**
   * session_token が NULL のときだけ token を書き込む。
   * 書き込めたら true、ほかのリクエストが先に入れていたら false。
   */
  claimIfEmpty(userId: string, token: string): Promise<boolean>;
}

export async function resolveLoginSessionToken(
  userId: string,
  store: LoginSessionTokenStore,
  generate: () => string,
): Promise<string> {
  const existing = await store.read(userId);
  if (existing) return existing;

  const fresh = generate();
  if (await store.claimIfEmpty(userId, fresh)) return fresh;

  // 同時に別の端末がログインして先に token を入れた。そちらに合わせる
  // (ここで上書きすると、先に入った端末が弾かれてしまう)。
  const winner = await store.read(userId);
  if (winner) return winner;

  throw new Error("resolveLoginSessionToken failed: no token after claim");
}
