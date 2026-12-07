// 第二部「友達から見たあなた」表示層 (三層モデル)。
//
// 構成 (2026-07-12 確定・ロック状態でも同じ並び):
//   1. 友達から見たあなたの武器      ... 無料 (未解放でも本物を公開)
//   2. 友達から嫌われやすい性格      ... 🔒 (未解放はぼかし + 解除カード)
//   3. 友達から好かれやすい性格      ... 無料 (未解放でも本物を公開)
//   4. 関係別の見られ方 (友達/恋人/家族/上司) ... 🔒 (未解放は 16P 風の鍵付き円 + 解除カード)
//
// 見出しはタイトルのみ (サブタイトル/前置きの注記は 2026-07-12 指示で削除)。
// ギャップ予告カード (/tako 誘導) も同日「一旦削除」(素材は part-two-resolve の gapTeaser に温存)。
//
// サーバコンポーネント。🔒ブロックの本文は未解放時サーバで解決すらされない
// (part-two-resolve.ts、フェイルクローズ)。ぼかしはダミーであり本物の目隠しではない。
// 解除カード (lockCard: 自己診断＋PDF) は /me が組んで渡す。

import type { ResolvedPartTwo, RelationView } from "@/lib/part-two-resolve";
import { LOCK_GIFT_CTA, UNLOCK_GIFT_CTA, type LockCtaStyle } from "@/lib/lock-cta-style";
import { LockGiftBody, LockGiftTitle, LockUnlockTitle } from "@/components/result/LockGiftText";
import { LockBadgeGlyph } from "@/components/result/LockBadgeGlyph";
import type { ContentItem } from "@/lib/mutual-result-content";
import { PaywallScrollButton } from "@/components/result/PaywallScrollButton";
import { RelationLockGrid } from "@/components/result/RelationLockGrid";
import type { AppResultLocale } from "@/i18n/result";
import { DISLIKABLE_DECOY_BODIES } from "@/lib/result-item-decoys";

// 最初の🔒ブロックに重ねる解除カードの id (後続🔒ブロックの解除ボタンのアンカー先)。
export const PART_TWO_LOCK_ID = "part2-lock";

interface PartTwoSectionsProps {
  data: ResolvedPartTwo;
  /** 未解放時に出す自己診断＋PDFの解除カード。解放済みなら不要。 */
  lockCard?: React.ReactNode;
  /** true で🔒ブロック (嫌われやすい/関係別) を見出しごと出さない。
      /share の獲得モード用 (課金コンテンツは「無いもの」として扱う。2026-07-26)。 */
  hideLocked?: boolean;
  /** 獲得モード用: 見出しの「あなた」をこの名前 (◯◯さん) に置換する。 */
  subjectName?: string;
  locale?: AppResultLocale;
  /** 鍵のカードの見せ方（lib/lock-cta-style.ts）。未指定は本番と同じ lock。 */
  lockStyle?: LockCtaStyle;
}

function SectionHeading({ title }: { title: string }) {
  return (
    <h3 className="mb-3 text-[20px] font-bold text-[#2E2E5C]">{title}</h3>
  );
}

// 16P「あなたの強み」風のチェックリスト (緑の丸チェック + 太字タイトル + 説明文、枠なし)。
// /tako ⑤「隠れた良いところ」(HiddenGoodPoints) でも同じ形で使う。
export function CheckList({ items }: { items: ContentItem[] }) {
  return (
    <div className="grid grid-cols-1 gap-x-8 gap-y-5 md:grid-cols-2">
      {items.map((it, index) => (
        <div key={`${it.title}-${index}`}>
          <p className="mb-1 flex items-center gap-2 text-[15px] font-black text-[#2E2E5C]">
            <span
              aria-hidden="true"
              className="flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full border-2 border-[#4CAF7D] text-[#4CAF7D]"
            >
              <svg
                width="11"
                height="11"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M20 6L9 17l-5-5" />
              </svg>
            </span>
            {it.title}
          </p>
          <p className="body-gothic pl-7 text-[14px] leading-[1.6] text-[#1A1A1A]">
            {it.body}
          </p>
        </div>
      ))}
    </div>
  );
}

// 武器の CheckList と同じ組版 (枠なし2カラム) で、アイコンだけ黄色の注意マークにした
// リスト (嫌われやすい性格用。2026-07-15 指示でカード枠 → チェックリスト風に統一)。
// /tako ⑤「誤解されやすいところ」(HiddenGoodPoints) でも同じ形で使う。
export function WarnList({ items }: { items: ContentItem[] }) {
  return (
    <div className="grid grid-cols-1 gap-x-8 gap-y-5 md:grid-cols-2">
      {items.map((it, index) => (
        <div key={`${it.title}-${index}`}>
          <p className="mb-1 flex items-center gap-2 text-[15px] font-black text-[#2E2E5C]">
            <span
              aria-hidden="true"
              className="flex h-5 w-5 flex-shrink-0 items-center justify-center text-[#F2C14E]"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
            </span>
            {it.title}
          </p>
          <p className="body-gothic pl-7 text-[14px] leading-[1.6] text-[#1A1A1A]">
            {it.body}
          </p>
        </div>
      ))}
    </div>
  );
}

// ぼかしの背後に敷くデコイ本文。「見えそうで見えない」もどかしさを作るため、
// 骨組みバーではなく本物と同じ組版の日本語テキストをぼかす。
// ⚠ これはダミー (全ユーザー共通のデコイ)。本物の本文はサーバで解決すらしていないので、
//   ぼかしを外されても漏れるのはこの文だけ (フェイルクローズは維持)。
const DECOY_ITEMS: ContentItem[] = [
  { title: "実は頑固なところ", body: "友達には、一度こうと決めたら曲げないあなたが、たまに見えている。" },
  { title: "連絡が遅くなりがち", body: "友達は、返事を後回しにするあなたに、少しだけやきもきしている。" },
  { title: "本音を出さない瞬間", body: "友達には、笑って流しているけど本音が見えない時がある、と映っている。" },
  { title: "気分にムラがある", body: "友達は、日によってテンションが違うあなたに気づいている。" },
  { title: "抱え込みやすい", body: "友達には、限界まで一人で頑張ってしまうあなたが心配に見えている。" },
  { title: "詰めが甘い時", body: "友達は、最後の最後で力が抜けるあなたを知っている。" },
  { title: "距離の取り方", body: "友達には、急に壁を作るように見える瞬間がある、と映っている。" },
  { title: "頼るのが苦手", body: "友達は、助けを求めないあなたに「言ってよ」と思っている。" },
  { title: "こだわりが強い", body: "友達には、細かい部分を譲らないあなたが見えている。" },
  { title: "熱しやすく冷めやすい", body: "友達は、夢中になる速さと飽きる速さの両方を知っている。" },
  { title: "空気を読みすぎる", body: "友達には、周りに合わせて疲れているあなたが見えている。" },
  { title: "負けず嫌いな一面", body: "友達は、さりげなく張り合ってくるあなたを面白がっている。" },
];

const KO_DECOY_ITEMS: ContentItem[] = [
  { title: "생각보다 고집스러운 순간", body: "한번 마음먹은 일은 좀처럼 바꾸지 않는 모습이 친구에게 보일 때가 있어요." },
  { title: "답장이 늦어질 때", body: "답을 미루는 당신을 보며 친구가 조금 애타게 기다릴 때가 있어요." },
  { title: "속마음을 감추는 순간", body: "웃어넘기지만 진짜 마음은 잘 보이지 않는다고 느끼는 친구가 있어요." },
  { title: "기분의 온도 차이", body: "날마다 달라지는 에너지와 분위기를 가까운 친구는 알고 있어요." },
  { title: "혼자 감당하려는 습관", body: "한계까지 혼자 버티는 모습을 보며 친구가 걱정할 때가 있어요." },
  { title: "마지막에 힘이 빠질 때", body: "끝을 앞두고 긴장이 풀리는 당신의 모습을 친구는 기억하고 있어요." },
  { title: "갑자기 거리를 둘 때", body: "어느 순간 벽을 세운 것처럼 보일 때가 있다고 느끼는 친구가 있어요." },
  { title: "도움을 청하기 어려울 때", body: "혼자 해결하려는 당신에게 ‘말해 주지’라고 생각하는 친구가 있어요." },
  { title: "디테일을 놓지 못할 때", body: "작은 부분까지 쉽게 양보하지 않는 모습을 친구가 알아차릴 때가 있어요." },
  { title: "금방 몰입하고 금방 흥미가 식을 때", body: "무언가에 몰입하는 속도와 흥미가 식는 속도를 친구는 모두 알고 있어요." },
  { title: "분위기를 너무 살필 때", body: "주변에 맞추느라 지친 당신의 모습을 가까운 친구는 알아봐요." },
  { title: "은근한 승부욕", body: "티 나지 않게 경쟁하는 당신의 모습을 친구는 재미있게 바라볼 때가 있어요." },
];

const EN_DECOY_ITEMS: ContentItem[] = [
  { title: "A stubborn streak", body: "Friends sometimes notice how firmly you hold your ground once your mind is made up." },
  { title: "Slow replies", body: "People close to you may wonder what is happening when a reply keeps getting postponed." },
  { title: "Keeping the real feeling inside", body: "A smile can make it hard for others to tell what you actually need." },
  { title: "Changing energy", body: "Close friends notice the difference between your high-energy and quiet days." },
  { title: "Taking on too much", body: "People may worry when you try to carry the whole load by yourself." },
  { title: "Difficulty asking for help", body: "Friends may wish you had told them sooner that you needed support." },
];

const ID_DECOY_ITEMS: ContentItem[] = [
  { title: "Sisi keras kepala", body: "Teman terkadang melihat betapa kuatnya Anda bertahan setelah mengambil keputusan." },
  { title: "Balasan yang terlambat", body: "Orang terdekat mungkin bertanya-tanya ketika jawaban terus tertunda." },
  { title: "Menyimpan perasaan sebenarnya", body: "Senyum dapat membuat orang lain sulit mengetahui apa yang benar-benar Anda butuhkan." },
  { title: "Energi yang berubah", body: "Teman dekat menyadari perbedaan antara hari Anda yang penuh energi dan hari yang tenang." },
  { title: "Memikul terlalu banyak", body: "Orang lain dapat khawatir ketika Anda mencoba menanggung semuanya sendirian." },
  { title: "Sulit meminta bantuan", body: "Teman mungkin berharap Anda mengatakan lebih awal bahwa Anda membutuhkan dukungan." },
];

function DummyCards({
  rows,
  locale,
  titles,
}: {
  rows: number;
  locale: AppResultLocale;
  /** タイプ別の本物の題名 (日本語のみ)。あれば課金後と同じ組版で、題名 + 説明をぼかして敷く。 */
  titles?: string[];
}) {
  if (titles && titles.length > 0) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none select-none px-1 py-2 opacity-60 blur-[3px]"
      >
        <WarnList
          items={titles.map((title, i) => ({
            title,
            body: DISLIKABLE_DECOY_BODIES[i % DISLIKABLE_DECOY_BODIES.length],
          }))}
        />
      </div>
    );
  }
  const decoyItems = locale === "en" ? EN_DECOY_ITEMS : locale === "id" ? ID_DECOY_ITEMS : locale === "ko" ? KO_DECOY_ITEMS : DECOY_ITEMS;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none grid select-none grid-cols-1 gap-x-10 gap-y-4 px-1 py-2 blur-[3px] md:grid-cols-2"
    >
      {/* rows がデコイ数を超えたら循環して埋める (ぼかし面を必要なだけ長く敷ける) */}
      {Array.from({ length: rows }, (_, i) => {
        const it = decoyItems[i % decoyItems.length];
        return (
          <div key={i}>
            <p className="mb-1 text-[16px] font-black text-[#2E2E5C]/55">
              {it.title}
            </p>
            <p className="body-gothic text-[15px] leading-[1.55] text-[#1A1A1A]/45">
              {it.body}
            </p>
          </div>
        );
      })}
    </div>
  );
}

// 関係別の見られ方・解放時 (2026-07-15 指示):
// 武器の CheckList と同じ組版 (枠なし2カラム) で、アイコンは「言えずにいること」に
// 合わせた吹き出しマーク。色はロック画面の円と同じ関係別カラーで塗り分ける。
function RelationList({
  relations,
  locale,
}: {
  relations: RelationView[];
  locale: AppResultLocale;
}) {
  const relationLockItems =
    locale === "en"
      ? EN_RELATION_LOCK_ITEMS
      : locale === "id"
        ? ID_RELATION_LOCK_ITEMS
      : locale === "ko"
        ? KO_RELATION_LOCK_ITEMS
        : RELATION_LOCK_ITEMS;
  const colorOf = (relation: string) =>
    relationLockItems.find((it) => it.label === relation)?.color ??
    "#2E2E5C";
  return (
    <div className="grid grid-cols-1 gap-x-8 gap-y-5 md:grid-cols-2">
      {relations.map((r) => (
        <div key={r.relation}>
          <p className="mb-1 flex items-center gap-2 text-[15px] font-black text-[#2E2E5C]">
            <span
              aria-hidden="true"
              className="flex h-5 w-5 flex-shrink-0 items-center justify-center"
              style={{ color: colorOf(r.relation) }}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
              </svg>
            </span>
            {r.relation}
          </p>
          <p className="body-gothic pl-7 text-[14px] leading-[1.6] text-[#1A1A1A]">
            {r.body}
          </p>
        </div>
      ))}
    </div>
  );
}

// 関係別の見られ方・未解放時 (16P「影響力のある特性」参考):
// 色付きリングの円に鍵アイコン + 関係ラベルを4つ並べ、下に「今すぐロックを解除」カード。
// 色は 2026-07-13 指定: 友達=水色 / 恋人=ピンク / 家族=緑 / 上司=黄色。
const RELATION_LOCK_ITEMS: { label: string; color: string }[] = [
  { label: "友達から", color: "#56BFE8" },
  { label: "恋人から", color: "#F48BAE" },
  { label: "家族から", color: "#4CAF7D" },
  { label: "上司・先輩から", color: "#F2C14E" },
];

const KO_RELATION_LOCK_ITEMS: { label: string; color: string }[] = [
  { label: "친구에게", color: "#56BFE8" },
  { label: "연인에게", color: "#F48BAE" },
  { label: "가족에게", color: "#4CAF7D" },
  { label: "상사·선배에게", color: "#F2C14E" },
];

const EN_RELATION_LOCK_ITEMS: { label: string; color: string }[] = [
  { label: "Friends", color: "#56BFE8" },
  { label: "Partner", color: "#F48BAE" },
  { label: "Family", color: "#4CAF7D" },
  { label: "Colleagues", color: "#F2C14E" },
];

const ID_RELATION_LOCK_ITEMS: { label: string; color: string }[] = [
  { label: "Teman", color: "#56BFE8" },
  { label: "Pasangan", color: "#F48BAE" },
  { label: "Keluarga", color: "#4CAF7D" },
  { label: "Rekan kerja", color: "#F2C14E" },
];

function RelationsLocked({ locale, lockStyle = "lock" }: { locale: AppResultLocale; lockStyle?: LockCtaStyle }) {
  const gift = lockStyle === "gift" && locale === "ja";
  const hybrid = lockStyle === "unlock" && locale === "ja";
  const relationLockItems =
    locale === "en" ? EN_RELATION_LOCK_ITEMS : locale === "id" ? ID_RELATION_LOCK_ITEMS : locale === "ko" ? KO_RELATION_LOCK_ITEMS : RELATION_LOCK_ITEMS;
  return (
    <div className="rounded-2xl bg-white px-4 py-8 shadow-[0_2px_12px_rgba(46,46,92,0.06)] md:px-10 md:py-10">
      {/* 鍵付きの円 (SP 2列 / md 3列。友達・恋人・家族・上司の4関係) */}
      <RelationLockGrid id="relation-lock-rings" items={relationLockItems} />

      {/* 解除カード (上辺にアクセント線 + 鍵バッジ)。PC は 16P の比率に合わせ広め */}
      <div className="result-themed-lock-card relative mx-auto max-w-[480px] rounded-xl border border-[#E3E6F5] border-t-[3px] border-t-[#5B5BEF] px-5 pb-6 pt-7 text-center md:max-w-[640px]">
        <span className="result-themed-lock-badge absolute -top-4 left-1/2 flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-full bg-[#5B5BEF] text-white">
          <LockBadgeGlyph style={gift ? "gift" : "lock"} size={14} />
        </span>
        <p className="mb-1.5 text-[19px] font-black text-[#2E2E5C]">
          {locale === "en" ? "Unlock now" : locale === "id" ? "Buka sekarang" : locale === "ko" ? "지금 잠금 해제" : gift ? <LockGiftTitle /> : hybrid ? <LockUnlockTitle /> : "今すぐロックを解除"}
        </p>
        <p className="mb-4 text-[13px] font-bold leading-relaxed text-[#2E2E5C]/65">
          {locale === "en" ? (
            "Unlock the Complete Edition to see what people in each part of your life may find hard to say."
          ) : locale === "id" ? (
            "Buka Edisi Lengkap untuk melihat hal yang mungkin sulit dikatakan orang-orang di setiap bagian hidup Anda."
          ) : locale === "ko" ? (
            "여기서부터는 주변 사람들이 말하지 못한 이야기가 담겨 있어요."
          ) : gift ? (
            <LockGiftBody source={"relations_card"} />
          ) : (
            <>
              ここから先には、<span className="inline-block">周りの人が言えずにいることが書かれています。</span>
            </>
          )}
        </p>
        {/* 最下部の課金カードへスムーススクロール+パルス。 */}
        <PaywallScrollButton
          source="relations_card"
          className="result-themed-cta flex w-full items-center justify-center rounded-full bg-[#5B5BEF] px-6 py-3 text-[13px] font-black text-white shadow-[0_4px_0_#3d3dc4] transition-all hover:translate-y-0.5 hover:shadow-[0_2px_0_#3d3dc4]"
        >
          {locale === "en" ? "See the complete result" : locale === "id" ? "Lihat hasil lengkap" : locale === "ko" ? "지금 확인하기" : gift ? LOCK_GIFT_CTA : hybrid ? UNLOCK_GIFT_CTA : "今すぐアクセス"}
        </PaywallScrollButton>
      </div>
    </div>
  );
}

export function PartTwoSections({
  data,
  lockCard,
  hideLocked = false,
  subjectName,
  locale = "ja",
  lockStyle = "lock",
}: PartTwoSectionsProps) {
  const isKorean = locale === "ko";
  const isEnglish = locale === "en";
  const isIndonesian = locale === "id";
  return (
    <div>
      {/* ブロック順は 好かれやすい → 嫌われやすい → 武器 → 関係別 (2026-07-14 指示)。 */}
      {/* ── 1. 好かれやすい性格 (無料・未解放でも公開)。カードではなく文章 (段落) ── */}
      <div className="mb-10">
        <SectionHeading title={isEnglish ? "What people naturally like about you" : isIndonesian ? "Hal yang secara alami disukai orang darimu" : isKorean ? "호감을 얻기 쉬운 성격" : "好かれやすい性格"} />
        <div className="px-1">
          {data.likable.map((para, i) => (
            <p
              key={i}
              className="body-gothic mb-4 text-[17px] font-normal leading-[1.4] text-[#1A1A1A] last:mb-0"
            >
              {para}
            </p>
          ))}
        </div>
      </div>

      {/* ── 2. 嫌われやすい性格 (🔒)。hideLocked (獲得モード) では見出しごと出さない ── */}
      {!(hideLocked && !data.dislikable) && (
      <div className="mb-10">
        <SectionHeading title={isEnglish ? "What people may misunderstand" : isIndonesian ? "Hal yang mungkin disalahpahami orang" : isKorean ? "오해받기 쉬운 성격" : "嫌われやすい性格"} />
        {data.dislikable ? (
          <WarnList items={data.dislikable} />
        ) : (
          /* 恋愛ロックと同じ構図: ぼかしダミーを高さの土台にし、
             その中央へコンパクトな解除カードを重ねる。 */
          <div className="relative overflow-hidden rounded-2xl">
            <div aria-hidden="true">
              <DummyCards
                rows={8}
                locale={locale}
                titles={data.dislikableTitles}
              />
            </div>
            {/* 自己診断＋PDFの解除カード。後続🔒ブロックのアンカー先。 */}
            <div
              id={PART_TWO_LOCK_ID}
              className="absolute inset-0 flex items-center justify-center p-3"
            >
              {lockCard}
            </div>
          </div>
        )}
      </div>
      )}

      {/* ── 3. 武器 (無料・未解放でも公開)。16P「あなたの強み」風チェックリスト ── */}
      {data.weapons && (
        <div className="mb-10">
          <SectionHeading
            title={
              isEnglish
                ? subjectName
                  ? `${subjectName}’s quietly powerful strengths`
                  : "Your quietly powerful strengths"
                : isIndonesian
                ? subjectName
                  ? `Kekuatan istimewa ${subjectName}`
                  : "Kekuatan istimewamu"
                : isKorean
                ? subjectName
                  ? `남들이 부러워하는 ${subjectName}님만의 강점`
                  : "남들이 부러워하는 나만의 강점"
                : subjectName
                  ? `羨ましい${subjectName}さんの武器`
                  : "羨ましいあなたの武器"
            }
          />
          <CheckList items={data.weapons} />
        </div>
      )}

      {/* ── 4. 関係別の見られ方 (🔒)。hideLocked (獲得モード) では見出しごと出さない ── */}
      {!(hideLocked && !data.relations) && (
      <div className="mb-10">
        <SectionHeading
          title={
            isEnglish
              ? "What people around you may find hard to say"
              : isIndonesian
              ? "Hal yang mungkin sulit dikatakan orang-orang di sekitarmu"
              : isKorean
              ? "주변 사람들이 나에게 말하지 못한 것"
              : "周りの人が、あなたに言えずにいること"
          }
        />
        {data.relations ? (
          <RelationList relations={data.relations} locale={locale} />
        ) : (
          <RelationsLocked locale={locale} lockStyle={lockStyle} />
        )}
      </div>
      )}
    </div>
  );
}
