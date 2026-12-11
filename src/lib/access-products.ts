// 買い切りアクセス商品の共有定義。
// クライアント表示・Checkout・計測で同じ商品キーと価格を使う。

export const ACCESS_PRODUCTS = [
  "self_report",
  "full_access",
  "premium_bundle",
] as const;

// 日本版・韓国版は、自己・友達・相性・運命の設計図・Alice 30回答・タロットを
// 含む完全版の単一オファー。旧商品の定義は過去購入の権利互換用に維持する。
// 商品構成テストの識別子。過去バージョンは履歴の解釈と権利互換用に残すが、
// 新規Checkoutは現行バージョン以外を受理しない。
// カード表示 → CTA → Stripe → 決済完了まで同じ値を引き継ぎ、
// 以前の価格テストと混ぜずに効果を測る。
// 2026-11-18: 課金カードを開くCTAで、宝箱から「リリース記念 ¥800 OFF」クーポンを受け取る演出に変更。
// 通常価格を¥1,299に改め（請求額¥499は不変）、演出の前後を比べられるよう計測世代を分ける。
export const THREE_COURSE_PAYWALL_VERSION =
  "legacy_card_v44_ja_full_499_treasure_coupon800_1299_list" as const;
export const EN_SINGLE_FULL_ACCESS_PAYWALL_VERSION_V1 =
  "en_single_full_access_v1_jpy_499" as const;
export const EN_SINGLE_FULL_ACCESS_PAYWALL_VERSION_V2 =
  "en_single_full_access_v2_usd_499" as const;
export const EN_SINGLE_FULL_ACCESS_PAYWALL_VERSION =
  "en_single_full_access_v3_usd_499_release_1290_list" as const;
export const ID_SINGLE_FULL_ACCESS_PAYWALL_VERSION =
  "id_single_full_access_v1_idr_49000_release_129000_list" as const;
export const KO_SINGLE_FULL_ACCESS_PAYWALL_VERSION =
  "ko_single_full_access_v3_krw_4900_release_card_12900_list" as const;
export const KO_RESULT_UPGRADE_PRICE_KRW = 8_900;
export const KO_RESULT_UPGRADE_OFFER_VERSION =
  "result_upgrade_v1_krw_8900" as const;


export const THREE_COURSE_PAYWALL_VERSIONS = [
  "three_course_v1",
  "three_course_v2_no_images",
  "three_course_v3_price_badge",
  "three_course_v4_jpy_499_799_1290",
  "three_course_v5_jpy_199_499_899",
  "three_course_v6_unmei_chat_credits",
  "three_course_v7_self_friend_access",
  "three_course_v8_premium_destiny_only",
  "three_course_v9_self_report_only",
  "three_course_v10_full_hoshiyomi",
  "three_course_v11_full_1290",
  "three_course_v12_full_1299",
  "three_course_v13_student_lite_499",
  "three_course_v14_full_899",
  "three_course_v15_student_lite_299",
  "two_course_v16_full_destiny_899",
  "two_course_v17_full_destiny_499_release",
  "three_course_v18_jpy_499_899_1299_release",
  "three_course_v19_jpy_199_499_899_release",
  "three_course_v20_aisho_premium_only",
  "three_course_v21_jpy_299_499_899_aisho_premium_only",
  "three_course_v23_jpy_499_899_1290_light_ebook_full_aisho",
  "three_course_v24_jpy_499_899_1290_light_ebook_tako_pdf_full_aisho",
  "three_course_v25_jpy_499_899_1290_premium_summary",
  "three_course_v26_jpy_199_499_899_alice_premium",
  "single_all_v27_jpy_899_student_299",
  "legacy_card_v28_full_899_student_299_friend",
  "legacy_card_v29_full_499_student_299_friend_no_discount_copy",
  "legacy_card_v30_full_499_destiny_alice30_tarot_student_299",
  "legacy_card_v31_full_499_aisho_destiny_alice30_tarot_student_299",
  "legacy_card_v32_full_899_aisho_destiny_alice30_tarot_student_299",
  "legacy_card_v33_full_899_aisho_destiny_alice30_tarot_student_499",
  "legacy_card_v34_full_899_student_499_aisho_included",
  "legacy_card_v35_ja_full_499_single",
  "legacy_card_v36_ja_full_899_single_no_discount",
  "legacy_card_v37_ja_full_499_single_no_discount",
  "legacy_card_v38_ja_full_699_single_no_discount",
  "legacy_card_v39_ja_full_699_release_1290_list",
  "legacy_card_v40_ja_full_499_single_no_discount",
  "legacy_card_v40_ja_full_499_release_1290_list",
  "legacy_card_v41_ja_full_499_release_1290_measurement_v2",
  "legacy_card_v42_ja_full_599_release_1290_measurement_v3",
  "legacy_card_v43_ja_full_499_restored_1290_measurement_v4",
  THREE_COURSE_PAYWALL_VERSION,
  EN_SINGLE_FULL_ACCESS_PAYWALL_VERSION_V1,
  EN_SINGLE_FULL_ACCESS_PAYWALL_VERSION_V2,
  EN_SINGLE_FULL_ACCESS_PAYWALL_VERSION,
  ID_SINGLE_FULL_ACCESS_PAYWALL_VERSION,
  KO_SINGLE_FULL_ACCESS_PAYWALL_VERSION,
] as const;
export const MULTI_COURSE_PAYWALL_PRODUCT = "multi_course" as const;
export const SINGLE_ALL_ACCESS_PAYWALL_PRODUCT =
  "single_all_access" as const;

// 日本版でCheckoutを作成できる商品。新規販売は full_access のみ。
// premium_bundle は旧購入からのアップグレード互換用に残す。
export const CURRENT_JA_ACCESS_PRODUCTS = [
  "full_access",
  "premium_bundle",
] as const satisfies readonly AccessProduct[];

// 韓国版で新しいCheckoutを作成できる商品。2026-09-19以降は完全版のみ。
// self_report / premium_bundle は過去購入の権利復元・返金・監査用に残す。
export const CURRENT_KO_ACCESS_PRODUCTS = [
  "full_access",
] as const satisfies readonly AccessProduct[];

// 「運命の設計図は premium_bundle だけ」という販売世代の監査印。
// 現行の松竹梅カードでも完全版とプレミアムの権利差を記録するために使う。
// (占い師チャットは 2026-08-16 に全世代の完全版へ遡及付与したため、
//  ポリシー印に関係なく purchaseIncludesHoshiyomiChat で判定する。)
export const DESTINY_ACCESS_POLICY_PREMIUM_ONLY =
  "premium_only_v1" as const;

// 2026-08-16: 完全版に AI占い師チャットを追加した世代の印。
// 設計図の扱いは v1 と同じ (プレミアム限定)。どの商品内容で売れたかの監査用。
export const DESTINY_ACCESS_POLICY_PREMIUM_ONLY_HOSHIYOMI_FULL =
  "premium_only_v2_hoshiyomi_full" as const;

// 2026-08-23の2コース期に、完全版へ運命の設計図を統合した販売世代の印。
// 現行カードへ切り替えた後も、既存購入の権利を維持するため残す。
export const DESTINY_ACCESS_POLICY_FULL_INCLUDED =
  "full_included_v3" as const;

// 2026-08-29販売世代の日本版完全版は、Aliceの価値を体験できる1回答だけを付与した。
// 旧完全版の5回を含め、各購入世代の回数は購入時の権利として維持する。
export const HOSHIYOMI_CHAT_POLICY_PREMIUM_ONLY_FULL_TRIAL =
  "premium_only_full_trial_v1" as const;
// 2026-08-31: 現行の日本版完全版にAliceの最大30回答枠を統合。
export const HOSHIYOMI_CHAT_POLICY_FULL_ALL_INCLUDED =
  "full_all_included_v2" as const;
export const HOSHIYOMI_CHAT_CREDITS_FULL_TRIAL = 1;
// AI占い師チャットの付与回数 (累計保証値)。webhook・復元・表示コピーで共有する。
export const HOSHIYOMI_CHAT_CREDITS_FULL_ACCESS = 5;
export const HOSHIYOMI_CHAT_CREDITS_CURRENT_FULL_ACCESS = 30;
export const HOSHIYOMI_CHAT_CREDITS_PREMIUM_BUNDLE =
  HOSHIYOMI_CHAT_CREDITS_CURRENT_FULL_ACCESS;

// タロットは現行の日本版完全版と premium_bundle に含める。
// 学生向けと旧販売世代を誤って解放しないよう、購入時metadataへ明示する。
export const TAROT_ACCESS_POLICY_FULL_ONLY = "full_only_v1" as const;
export const TAROT_ACCESS_POLICY_FULL_INCLUDED = "full_included_v1" as const;

// 2026-09-07〜09-14 の Webhook は Checkout の tarot_access_policy を
// payment_history.metadata へ転記できていなかった。該当期間に販売した完全版だけを
// 明示的に列挙し、既存購入者の権利をコード反映だけで復元する。
// 旧販売世代を広く解放しないよう、正規表現やバージョン番号の範囲判定は使わない。
const FULL_ACCESS_TAROT_RECOVERY_PAYWALL_VERSIONS = new Set<string>([
  "legacy_card_v30_full_499_destiny_alice30_tarot_student_299",
  "legacy_card_v31_full_499_aisho_destiny_alice30_tarot_student_299",
  "legacy_card_v32_full_899_aisho_destiny_alice30_tarot_student_299",
  "legacy_card_v33_full_899_aisho_destiny_alice30_tarot_student_499",
  "legacy_card_v34_full_899_student_499_aisho_included",
  "legacy_card_v35_ja_full_499_single",
  "legacy_card_v36_ja_full_899_single_no_discount",
  "legacy_card_v37_ja_full_499_single_no_discount",
  "legacy_card_v38_ja_full_699_single_no_discount",
  "legacy_card_v39_ja_full_699_release_1290_list",
  "legacy_card_v40_ja_full_499_single_no_discount",
  THREE_COURSE_PAYWALL_VERSION,
  EN_SINGLE_FULL_ACCESS_PAYWALL_VERSION_V1,
  EN_SINGLE_FULL_ACCESS_PAYWALL_VERSION_V2,
  EN_SINGLE_FULL_ACCESS_PAYWALL_VERSION,
  ID_SINGLE_FULL_ACCESS_PAYWALL_VERSION,
  KO_SINGLE_FULL_ACCESS_PAYWALL_VERSION,
]);

// 友達機能を含まない旧 self_report 世代の印。
// 販売当時の日韓学生プランは友達機能を含む。値が無い旧購入は購入時の権利を維持する。
export const FRIEND_ACCESS_POLICY_FULL_ONLY = "full_only_v1" as const;

// 2026-08-21: 日本版の学生向けライトには、Alice以外の完全版機能を含める。
// 旧購入の無印を後方互換として扱うロジックとは分け、販売時の商品内容を明示する。
export const FRIEND_ACCESS_POLICY_LITE_INCLUDED =
  "lite_included_v1" as const;

// 2026-08-26: 新規販売の相性診断は premium_bundle 限定。
// マーカー無しの旧購入は、購入時に案内していた相性診断の権利を維持する。
export const AISHO_ACCESS_POLICY_PREMIUM_ONLY =
  "premium_only_v1" as const;

// 2026-08-28: 新規販売の日本版完全版に相性診断を含める。
// 旧 premium_only_v1 の購入行は購入時の権利を維持する。
export const AISHO_ACCESS_POLICY_FULL_INCLUDED =
  "full_included_v2" as const;

// 2026-09-10: 日本語版の学生向けプランにも相性診断を追加。
// 旧学生プランや韓国語版の販売条件と区別し、購入時の権利を維持する。
export const AISHO_ACCESS_POLICY_LITE_INCLUDED =
  "lite_included_v3" as const;

export type PaywallPlacement = "inline" | "modal";

export type AccessProduct = (typeof ACCESS_PRODUCTS)[number];
export type ThreeCoursePaywallVersion =
  (typeof THREE_COURSE_PAYWALL_VERSIONS)[number];

export function purchaseIncludesDestinyFeatures(
  product: AccessProduct,
  policy: unknown,
  // 呼び出し側の後方互換のため受け取る。新規権利は policy だけで判定する。
  _locale?: unknown,
): boolean {
  void _locale;
  if (product === "premium_bundle") return true;
  if (product !== "full_access") return false;
  // 2コース期に「設計図込み」で販売した完全版は、購入時の権利を維持する。
  if (policy === DESTINY_ACCESS_POLICY_FULL_INCLUDED) {
    return true;
  }
  // マーカー無しの旧完全版は購入時の権利を維持する。
  return (
    policy !== DESTINY_ACCESS_POLICY_PREMIUM_ONLY &&
    policy !== DESTINY_ACCESS_POLICY_PREMIUM_ONLY_HOSHIYOMI_FULL
  );
}

/**
 * AI占い師チャットが購入に含まれるか。設計図 (destiny) とは独立に判定する。
 *
 * 旧完全版は購入時の5回、2026-08-29販売世代は1回答を維持する。
 * 現行の日本版完全版と premium_bundle は30回。世代差はpolicyで判定する。
 */
export function purchaseIncludesHoshiyomiChat(
  product: AccessProduct,
  policy: unknown,
): boolean {
  return hoshiyomiChatCreditTarget(product, policy) > 0;
}

/** 購入世代ごとに保証するAliceの累計回答数。 */
export function hoshiyomiChatCreditTarget(
  product: AccessProduct,
  policy: unknown,
): number {
  if (product === "premium_bundle") {
    return HOSHIYOMI_CHAT_CREDITS_PREMIUM_BUNDLE;
  }
  if (product !== "full_access") return 0;
  if (policy === HOSHIYOMI_CHAT_POLICY_PREMIUM_ONLY_FULL_TRIAL) {
    return HOSHIYOMI_CHAT_CREDITS_FULL_TRIAL;
  }
  if (policy === HOSHIYOMI_CHAT_POLICY_FULL_ALL_INCLUDED) {
    return HOSHIYOMI_CHAT_CREDITS_PREMIUM_BUNDLE;
  }
  return HOSHIYOMI_CHAT_CREDITS_FULL_ACCESS;
}

export function purchaseIncludesTarotFeatures(
  product: AccessProduct,
  policy: unknown,
  paywallVersion?: unknown,
): boolean {
  if (product === "premium_bundle") return true;
  if (product !== "full_access") return false;
  if (policy === TAROT_ACCESS_POLICY_FULL_INCLUDED) return true;
  // 明示的な非対象ポリシーは販売世代より優先する。復元するのは、Webhook の
  // 転記漏れで policy 自体が存在しない既知の完全版購入だけ。
  if (policy !== undefined && policy !== null) return false;
  return (
    typeof paywallVersion === "string" &&
    FULL_ACCESS_TAROT_RECOVERY_PAYWALL_VERSIONS.has(paywallVersion)
  );
}

export function purchaseIncludesFriendFeatures(
  product: AccessProduct,
  policy: unknown,
): boolean {
  if (product === "full_access" || product === "premium_bundle") return true;
  return product === "self_report" && policy !== FRIEND_ACCESS_POLICY_FULL_ONLY;
}

export function purchaseIncludesAishoFeatures(
  product: AccessProduct,
  policy: unknown,
): boolean {
  if (product === "premium_bundle") return true;
  if (
    product === "self_report" &&
    policy === AISHO_ACCESS_POLICY_LITE_INCLUDED
  ) {
    return true;
  }
  return policy !== AISHO_ACCESS_POLICY_PREMIUM_ONLY;
}

// 日本版の現行価格。新規販売は相性診断も含む完全版 ¥499 のみ。
// self_report と全部入りは過去購入・アップグレード互換用に価格定義を維持する。
export const SELF_REPORT_LIST_PRICE_JPY = 499;
export const SELF_REPORT_PRICE_JPY = 499;
// 2026-09-21の明示判断で、完全版の実際の請求額を ¥499 へ戻す。
// 2026-11-18の明示判断で、通常価格を ¥1,290 から ¥1,299 に改め、
// 「リリース記念」¥800引きのクーポンとして見せる（請求額 ¥499 は変えない）。
export const FULL_ACCESS_PRICE_EFFECTIVE_AT =
  "2026-09-21T10:02:00+09:00" as const;
export const FULL_ACCESS_LIST_PRICE_JPY = 1299;
export const FULL_ACCESS_PRICE_JPY = 499;
/** 宝箱で渡す「リリース記念」クーポンの額（通常価格 − 請求額）。 */
export const FULL_ACCESS_COUPON_JPY =
  FULL_ACCESS_LIST_PRICE_JPY - FULL_ACCESS_PRICE_JPY;
// 2026-11-22の明示判断による価格テスト（日本円の完全版だけ）。開始時刻から終了時刻までに初めて診断した人を
// 人ごとに半々へ固定で分け、片方は通常価格 ¥1,499 − 同じ ¥800 クーポン = 請求額 ¥699 にする。
// もう片方と、開始前に診断した人・本人を特定できない人は従来の ¥1,299 − ¥800 = ¥499 のまま。
// 終了前に止めるときは環境変数 FULL_ACCESS_PRICE_TEST=off（全員 ¥499 に戻る）。
// 2026-11-25の本人判断で、テストを打ち切った時点からは全員を ¥699（通常価格 ¥1,499 − ¥800）にする。
// ¥499 に戻すときは環境変数 FULL_ACCESS_JA_PRICE=499。
export const FULL_ACCESS_PRICE_TEST_VERSION =
  "ja_full_access_price_test_699_v1_20261122" as const;
export const FULL_ACCESS_PRICE_TEST_START_AT =
  "2026-11-22T14:30:00+09:00" as const;
// テストは 2026-11-26 0:00 JST まで（当日だけの予定を、2026-11-22 夜の本人指示で3日延長）の予定だったが、
// 2026-11-25 夜の本人判断で早めに打ち切り、全員 ¥699 にした。下の時刻は判断した時刻で、すでに過ぎているため、
// 実際に切り替わったのはこの変更の本番反映の時点（¥499の群だった人・開始前に診断した人も含めて全員 ¥699）。
export const FULL_ACCESS_PRICE_TEST_END_AT =
  "2026-11-25T20:00:00+09:00" as const;
// 延長の反映が元の終了時刻（2026-11-23 0:00 JST）をまたぐため、この1時間に初めて診断した人は対象外（¥499のまま）。
// 反映までのあいだに ¥499 を見た人の額が、あとから変わらないようにする。
export const FULL_ACCESS_PRICE_TEST_PAUSE_START_AT =
  "2026-11-23T00:00:00+09:00" as const;
export const FULL_ACCESS_PRICE_TEST_PAUSE_END_AT =
  "2026-11-23T01:00:00+09:00" as const;
export const FULL_ACCESS_TEST_LIST_PRICE_JPY = 1499;
export const FULL_ACCESS_TEST_PRICE_JPY = 699;
// 2026-11-28の明示判断による次の価格テスト（日本円の完全版だけ。¥699 と ¥980）。開始時刻から終了時刻までに
// 初めて診断した人を人ごとに半々へ固定で分け、片方は通常価格 ¥1,980 − ¥1,000 クーポン = 請求額 ¥980 にする
// （割引の割合を ¥699 の見せ方に近づけるため、この群だけクーポンを ¥1,000 にする。2026-11-29の本人指示）。
// もう片方と、開始前に診断した人・本人を特定できない人は ¥1,499 − ¥800 = ¥699 のまま。
// 期間は2026-11-29の当日だけ。終了時刻を過ぎたら、¥980の群だった人も含めて全員 ¥699 に戻る。
// （2026-11-26からの予定だった ¥699 と ¥899 のテストは、開始前の2026-11-25夜に本人判断で中止した。その枠組みを引き継ぐ。）
// 途中で止めるときは環境変数 FULL_ACCESS_PRICE_TEST_980=off（全員 ¥699 に戻る）。
export const FULL_ACCESS_PRICE_TEST_980_VERSION =
  "ja_full_access_price_test_980_v1_20261129" as const;
export const FULL_ACCESS_PRICE_TEST_980_START_AT =
  "2026-11-29T00:30:00+09:00" as const;
export const FULL_ACCESS_PRICE_TEST_980_END_AT =
  "2026-11-30T00:00:00+09:00" as const;
export const FULL_ACCESS_TEST_980_LIST_PRICE_JPY = 1980;
export const FULL_ACCESS_TEST_980_PRICE_JPY = 980;
// 2026-11-29の明示判断で、上のテストに ¥299 の群を足し、3つの額（¥699・¥980・¥299）のテストにする。
// 下の開始時刻から上の終了時刻までに初めて診断した人を、人ごとに3等分へ固定で分ける。
// ¥299 の群は 通常価格 ¥1,299 − ¥1,000 クーポン = 請求額 ¥299。
// それより前に ¥699 と ¥980 のテストに入った人は、その群のまま変えない。
// 3つの額のテストだけを止めるときは環境変数 FULL_ACCESS_PRICE_TEST_ABC=off（新しく診断する人は ¥699 と ¥980 の半々に戻る）。
// FULL_ACCESS_PRICE_TEST_980=off なら、両方とも止まって全員 ¥699。
export const FULL_ACCESS_PRICE_TEST_ABC_VERSION =
  "ja_full_access_price_test_abc_v1_20261129" as const;
export const FULL_ACCESS_PRICE_TEST_ABC_START_AT =
  "2026-11-29T01:25:00+09:00" as const;
export const FULL_ACCESS_TEST_299_LIST_PRICE_JPY = 1299;
export const FULL_ACCESS_TEST_299_PRICE_JPY = 299;
// 2026-11-29夜の明示判断: 3つの額のテストの結果を見て、請求額は ¥699 で確定する。そのうえで2026-11-30の1日だけ、
// 請求額は ¥699 のまま、見せ方（通常価格とクーポンの額）だけを半々で出し分けるテストを行う。
// 片方は従来どおり 通常価格 ¥1,499 − ¥800 クーポン、もう片方は 通常価格 ¥1,699 − ¥1,000 クーポン。どちらも請求額は ¥699。
// 対象は開始時刻から終了時刻までに初めて診断した人。終了時刻を過ぎたら全員 ¥1,499 − ¥800 に戻る。
// 2026-12-01未明の明示判断: 1日分では決着しなかったので、同じ版・同じ分け方のまま 2026-12-02 0:00 JST まで1日延長する。
// 2026-12-01昼の明示判断: 結果を見て、予定より早く 2026-12-01 12:00 JST で終える（全員 ¥1,499 − ¥800 = ¥699 に戻る）。
// 途中で止めるときは環境変数 FULL_ACCESS_COUPON_TEST=off（全員 ¥1,499 − ¥800 = ¥699）。
export const FULL_ACCESS_COUPON_TEST_VERSION =
  "ja_full_access_coupon_test_1000_v1_20261130" as const;
export const FULL_ACCESS_COUPON_TEST_START_AT =
  "2026-11-30T00:00:00+09:00" as const;
export const FULL_ACCESS_COUPON_TEST_END_AT =
  "2026-12-01T12:00:00+09:00" as const;
export const FULL_ACCESS_COUPON_TEST_LIST_PRICE_JPY = 1699;
// 2026-12-06の本人判断: 完全版の演出を全員ルーレットにそろえ、期間中に初めて診断した人で
// ¥800 と ¥1,000 のクーポンを改めて半々で比べる。請求額はどちらも ¥699。前回とは別の版で計測する。
// 2026-12-07夜の明示判断: 予定（2026-12-14 12:00 JST）より早く終え、全員 ¥1,499 − ¥800 = ¥699 に戻す。
// 終了時刻は過去の時刻にしてあるので、実際に止まるのはこの変更の本番反映の時点。
export const FULL_ACCESS_COUPON_TEST_V2_VERSION =
  "ja_full_access_coupon_test_1000_v2_20261207" as const;
export const FULL_ACCESS_COUPON_TEST_V2_START_AT =
  "2026-12-07T12:00:00+09:00" as const;
export const FULL_ACCESS_COUPON_TEST_V2_END_AT =
  "2026-12-07T23:00:00+09:00" as const;
// 2026-12-08の明示判断による価格テスト（日本円の完全版だけ。¥699 と ¥499）。開始時刻から終了時刻までに
// 初めて診断した人を人ごとに半々へ固定で分け、片方は従来の 通常価格 ¥1,299 − ¥800 クーポン = 請求額 ¥499 にする。
// もう片方と、開始前に診断した人・本人を特定できない人は ¥1,499 − ¥800 = ¥699 のまま。
// 終了時刻を過ぎたら、¥499の群だった人も含めて全員 ¥699 に戻る（そのあとの額は、結果を見て本人が決める）。
// 途中で止めるときは環境変数 FULL_ACCESS_PRICE_TEST_499=off（全員 ¥699 に戻る）。
export const FULL_ACCESS_PRICE_TEST_499_VERSION =
  "ja_full_access_price_test_499_v1_20261209" as const;
export const FULL_ACCESS_PRICE_TEST_499_START_AT =
  "2026-12-08T16:30:00+09:00" as const;
export const FULL_ACCESS_PRICE_TEST_499_END_AT =
  "2026-12-23T00:00:00+09:00" as const;
export const PREMIUM_BUNDLE_LIST_PRICE_JPY = 1980;
export const PREMIUM_BUNDLE_PRICE_JPY = 1299;
// 旧完全版からのアップグレード価格。新規完全版の価格テストとは独立させる。
export const PREMIUM_BUNDLE_FULL_UPGRADE_PRICE_JPY = 800;
// 2026-09-21に明示承認された、診断結果購入者向けの結果アップグレード。
// 他のpremium_bundle互換導線と混ぜず、paywall_sourceが専用導線のときだけ使う。
export const RESULT_UPGRADE_PRICE_JPY = 899;
// 2026-10-21: LINE限定。クーポン適用後の請求額899円を維持する。
export const LINE_RESULT_UPGRADE_LIST_PRICE_JPY = 1398;
export const LINE_RESULT_UPGRADE_COUPON_JPY = 499;
// 2026-12-11の本人判断: 日本語Webの7問のあとの宝箱と値札では、通常価格¥2,198から¥1,299クーポンで¥899と見せる
// （完全版の¥800 OFFより値引きが小さく見えないようにするため）。請求額は¥899のまま、Stripeの決済画面は¥899だけの表示のまま。
// LINE経由（¥1,398 − ¥499）・特典ルーレット（盤の絵が¥499）・韓国語は変えない。
export const WEB_RESULT_UPGRADE_LIST_PRICE_JPY = 2198;
export const WEB_RESULT_UPGRADE_COUPON_JPY = 1299;
// 値札の表示を変えた前後を分けるため、Web結果アップグレードの決済画面の作成（checkout_session_created）と Stripe Session に記録する。
// 2026-12-11 より前は記録なし（¥1,398 − ¥499 の値札）。
export const WEB_RESULT_UPGRADE_PRICE_DISPLAY_VERSION =
  "ja_result_upgrade_price_2198_off1299_v1_20261211" as const;

/**
 * 日本語Webの結果アップグレード（¥899）のStripe決済画面の表示。
 * 2026-11-19の本人判断で、完全版¥499の宝箱経由の決済画面（商品名の下に説明文を出さず、ボタン直上の1文で特典を伝える）に寄せた。
 * 2026-12-03の本人判断で、決済画面ではクーポンの行（¥1,398 − ¥499）を出さず、¥899だけを直接表示・課金する
 * （完全版¥499の決済画面と同じ形。チャットの宝箱でのクーポンの受け取りはそのまま）。請求額は¥899のまま。
 * 本番の決済（create-full-access-session）とローカル確認用の決済（api/dev/result-upgrade-checkout）で同じ値を使う。
 * LINE経由（¥1,398 − LINE結果アップグレードクーポン）・韓国語の決済画面は対象外。
 */
export const JA_WEB_RESULT_UPGRADE_CHECKOUT = {
  productName: "結果アップグレード｜買い切り",
  // 説明文は価格の下に出て「文章→価格→文章」になり読みにくいので、¥499と同じく表示しない。
  productDescription: null,
  amount: RESULT_UPGRADE_PRICE_JPY,
  // 商品の絵: Aliceが「専用キャラ」と「鑑定書」を紹介する、届くものの見本 (2026-12-03、ChatGPTで生成)。
  // 2026-11-19〜12-03 は宝箱からうさぎが顔を出す絵 (/checkout/result-upgrade-alice-rabbit.webp) だった。
  imagePath: "/checkout/result-upgrade-gifts.webp",
  // 「5つの特典」は ResultUpgradeTreasure の BENEFITS（宝箱の特典カード）の数。変えるときはそろえる。
  // キャラクターと結果は生成に時間がかかるため、¥499の「すぐに利用可能」ではなく「準備が始まる」と書く。
  submitMessage: "お支払い終了後、すぐに5つの特典の準備が始まります。",
  // 表示変更の前後を比較できるよう、Stripe Session と checkout_session_created に記録する。
  // 2026-11-19〜12-03 は ja_result_upgrade_checkout_coupon_899_v1_20261119 (クーポンの行あり・宝箱の絵)。
  displayVersion: "ja_result_upgrade_checkout_plain_899_v2_20261203",
} as const;
export const LINE_RESULT_UPGRADE_OFFER_VERSION =
  "ja_line_result_upgrade_v2_1398_coupon499_20261021" as const;
export const RESULT_UPGRADE_OFFER_VERSION =
  "result_upgrade_v1_jpy_899" as const;

// 韓国版の新規販売は完全版のみ。旧 self_report / premium_bundle の価格は、
// 過去購入者の差額・返金・監査互換のために保持する。KRW は Stripe 上も
// zero-decimal currency なので、ここではウォンの整数をそのまま保持する。
export const SELF_REPORT_LIST_PRICE_KRW = 4900;
export const SELF_REPORT_PRICE_KRW = 1900;
export const FULL_ACCESS_LIST_PRICE_KRW = 12900;
export const FULL_ACCESS_PRICE_KRW = 4900;
// 旧完全版から販売停止中プレミアムへの互換差額を維持する。
export const LEGACY_FULL_ACCESS_PRICE_KRW = 4900;
export const PREMIUM_BUNDLE_LIST_PRICE_KRW = 19800;
// 韓国版プレミアムの現行価格。旧価格は ₩12,900。
export const PREMIUM_BUNDLE_PRICE_KRW = 8900;
// 英語版は完全版のみを、通常価格 $12.90 から Release offer $7.91引き、
// 米国向け $4.99 で販売する。
// 学生向け・プレミアムは英語版では提供せず、Checkout API 側でも拒否する。
// Stripe の USD 金額は最小通貨単位（cent）で保持する。
export const EN_FULL_ACCESS_LIST_PRICE_USD_CENTS = 1290;
export const EN_FULL_ACCESS_PRICE_USD_CENTS = 499;
// インドネシア版は通常価格 Rp129.000 から Rp80.000引き、Rp49.000で販売する。
// StripeではIDRが2桁小数通貨として扱われるため、最小単位（1/100ルピア）で保持する。
export const ID_FULL_ACCESS_LIST_PRICE_IDR_MINOR = 12_900_000;
export const ID_FULL_ACCESS_PRICE_IDR_MINOR = 4_900_000;
export const SELF_REPORT_DISCOUNT_PERCENT = Math.round(
  (1 - SELF_REPORT_PRICE_JPY / SELF_REPORT_LIST_PRICE_JPY) * 100,
);
export const FULL_ACCESS_DISCOUNT_PERCENT = Math.round(
  (1 - FULL_ACCESS_PRICE_JPY / FULL_ACCESS_LIST_PRICE_JPY) * 100,
);
export const PREMIUM_BUNDLE_DISCOUNT_PERCENT = Math.round(
  (1 - PREMIUM_BUNDLE_PRICE_JPY / PREMIUM_BUNDLE_LIST_PRICE_JPY) * 100,
);
export const SELF_REPORT_DISCOUNT_PERCENT_KRW = Math.round(
  (1 - SELF_REPORT_PRICE_KRW / SELF_REPORT_LIST_PRICE_KRW) * 100,
);
export const FULL_ACCESS_DISCOUNT_PERCENT_KRW = Math.round(
  (1 - FULL_ACCESS_PRICE_KRW / FULL_ACCESS_LIST_PRICE_KRW) * 100,
);
export const PREMIUM_BUNDLE_DISCOUNT_PERCENT_KRW = Math.round(
  (1 - PREMIUM_BUNDLE_PRICE_KRW / PREMIUM_BUNDLE_LIST_PRICE_KRW) * 100,
);
export const SELF_REPORT_UNLOCK_LABEL = "学生向けプランで開放";

export type AccessEntitlements = Readonly<{
  selfReport: boolean;
  full: boolean;
  premiumBundle: boolean;
}>;

export const EMPTY_ACCESS_ENTITLEMENTS: AccessEntitlements = {
  selfReport: false,
  full: false,
  premiumBundle: false,
};

/**
 * 日本版のサーバ確定価格。新規販売は完全版のみ。
 * self_report / premium_bundle は過去購入との互換用に計算を維持する。
 * クライアント表示にも使うが、Stripeへ渡す金額は必ずCheckout側で再計算する。
 */
export function accessProductPriceJpy(
  product: AccessProduct,
  entitlements: AccessEntitlements,
): number {
  if (product === "self_report") return SELF_REPORT_PRICE_JPY;
  if (product === "full_access") {
    // 廃止した self_report からの新規差額販売は行わない。完全版は常に現行価格。
    return FULL_ACCESS_PRICE_JPY;
  }
  if (entitlements.full) {
    return PREMIUM_BUNDLE_FULL_UPGRADE_PRICE_JPY;
  }
  if (entitlements.selfReport) {
    return PREMIUM_BUNDLE_PRICE_JPY - SELF_REPORT_PRICE_JPY;
  }
  return PREMIUM_BUNDLE_PRICE_JPY;
}

/** 韓国版のサーバ確定価格。旧購入から完全版への移行時だけ購入済み額を差し引く。 */
export function accessProductPriceKrw(
  product: AccessProduct,
  entitlements: AccessEntitlements,
): number {
  if (product === "self_report") return SELF_REPORT_PRICE_KRW;
  if (product === "full_access") {
    return entitlements.selfReport
      ? FULL_ACCESS_PRICE_KRW - SELF_REPORT_PRICE_KRW
      : FULL_ACCESS_PRICE_KRW;
  }
  if (entitlements.full) {
    return PREMIUM_BUNDLE_PRICE_KRW - LEGACY_FULL_ACCESS_PRICE_KRW;
  }
  if (entitlements.selfReport) {
    return PREMIUM_BUNDLE_PRICE_KRW - SELF_REPORT_PRICE_KRW;
  }
  return PREMIUM_BUNDLE_PRICE_KRW;
}

export function accessProductPrice(
  locale: "ja" | "ko" | "en" | "id",
  product: AccessProduct,
  entitlements: AccessEntitlements,
): number {
  if (locale === "en") return EN_FULL_ACCESS_PRICE_USD_CENTS;
  if (locale === "id") return ID_FULL_ACCESS_PRICE_IDR_MINOR;
  return locale === "ko"
    ? accessProductPriceKrw(product, entitlements)
    : accessProductPriceJpy(product, entitlements);
}

export function formatIdrMinor(amountMinor: number): string {
  return `Rp${(amountMinor / 100).toLocaleString("id-ID")}`;
}

export function accessPaywallVersionForLocale(
  locale: "ja" | "ko" | "en" | "id",
): ThreeCoursePaywallVersion {
  if (locale === "en") return EN_SINGLE_FULL_ACCESS_PAYWALL_VERSION;
  if (locale === "id") return ID_SINGLE_FULL_ACCESS_PAYWALL_VERSION;
  if (locale === "ko") return KO_SINGLE_FULL_ACCESS_PAYWALL_VERSION;
  return THREE_COURSE_PAYWALL_VERSION;
}

export function isAccessProduct(value: unknown): value is AccessProduct {
  return (
    typeof value === "string" &&
    (ACCESS_PRODUCTS as readonly string[]).includes(value)
  );
}

export function isCurrentJapaneseAccessProduct(
  value: AccessProduct,
): value is (typeof CURRENT_JA_ACCESS_PRODUCTS)[number] {
  return (CURRENT_JA_ACCESS_PRODUCTS as readonly AccessProduct[]).includes(
    value,
  );
}

export function isCurrentKoreanAccessProduct(
  value: AccessProduct,
): value is (typeof CURRENT_KO_ACCESS_PRODUCTS)[number] {
  return (CURRENT_KO_ACCESS_PRODUCTS as readonly AccessProduct[]).includes(
    value,
  );
}

export function isThreeCoursePaywallVersion(
  value: unknown,
): value is ThreeCoursePaywallVersion {
  return (
    typeof value === "string" &&
    (THREE_COURSE_PAYWALL_VERSIONS as readonly string[]).includes(value)
  );
}
