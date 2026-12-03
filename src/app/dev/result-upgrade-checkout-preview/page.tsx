import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  JA_WEB_RESULT_UPGRADE_CHECKOUT,
  LINE_RESULT_UPGRADE_COUPON_JPY,
  LINE_RESULT_UPGRADE_LIST_PRICE_JPY,
  RESULT_UPGRADE_PRICE_JPY,
} from "@/lib/access-products";

// 日本語Webの結果アップグレード (¥899) の Stripe 決済画面を、Stripe なしで見比べるローカル専用の見本。
// 本物の決済画面はテスト用の Stripe の鍵が要り、Stripe は localhost の画像も読めないため、
// 並び・文字の大きさを Stripe Checkout (スマホ幅) に近づけて再現している。本物と細部は違う。
//   ?v=new (既定): 2026-12-03 からの表示 (¥899 だけ・届くものの絵)
//   ?v=old: 2026-11-19〜12-03 の表示 (¥1,398 − 完全版購入者さま限定クーポン ¥499・宝箱の絵)
const VARIANTS = {
  new: {
    label: "新しい（12/3〜）",
    image: JA_WEB_RESULT_UPGRADE_CHECKOUT.imagePath,
    coupon: null,
  },
  old: {
    label: "今の本番（宝箱・クーポン）",
    image: "/checkout/result-upgrade-alice-rabbit.webp",
    coupon: { name: "完全版購入者さま限定クーポン", amount: LINE_RESULT_UPGRADE_COUPON_JPY },
  },
} as const;

const yen = (amount: number) => `¥${amount.toLocaleString("ja-JP")}`;

export default async function ResultUpgradeCheckoutPreviewPage({
  searchParams,
}: {
  searchParams?: Promise<{ v?: string | string[] }>;
}) {
  // UI確認専用。本番デプロイではページ自体を公開しない。
  if (process.env.NODE_ENV !== "development") notFound();
  const params = searchParams ? await searchParams : {};
  const key = params.v === "old" ? "old" : "new";
  const variant = VARIANTS[key];
  const listAmount = variant.coupon ? LINE_RESULT_UPGRADE_LIST_PRICE_JPY : RESULT_UPGRADE_PRICE_JPY;

  return (
    <main className="min-h-dvh bg-white text-[#1A1A1A]">
      <div className="sticky top-0 z-10 border-b border-black/10 bg-[#FFF7DA] px-4 py-2.5 text-[12px] leading-relaxed text-[#5C4A12]">
        <p className="font-bold">見本：Stripe の本物の画面ではありません（並びと大きさを近づけた目安）</p>
        <div className="mt-2 flex gap-2">
          {(Object.keys(VARIANTS) as Array<keyof typeof VARIANTS>).map((k) => (
            <Link
              key={k}
              href={`?v=${k}`}
              className={`rounded-full border px-3 py-1 text-[12px] font-bold ${
                k === key ? "border-[#5C4A12] bg-[#5C4A12] text-white" : "border-[#5C4A12]/30 bg-white"
              }`}
            >
              {VARIANTS[k].label}
            </Link>
          ))}
        </div>
      </div>

      <div className="mx-auto max-w-[440px] px-5 pb-16 pt-5">
        <div className="flex items-center gap-2 text-[14px] font-semibold text-[#1A1A1A]/80">
          <span aria-hidden="true">←</span>
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F1ECFA] text-[11px]">ト</span>
          ワタシのトリセツ
        </div>

        <section className="mt-6">
          <p className="text-[15px] font-medium text-[#1A1A1A]/60">{JA_WEB_RESULT_UPGRADE_CHECKOUT.productName}</p>
          <p className="mt-1 text-[36px] font-semibold tracking-tight">{yen(RESULT_UPGRADE_PRICE_JPY)}</p>
          <div className="relative mt-5 aspect-[1100/506] w-full">
            <Image src={variant.image} alt="" fill sizes="440px" className="object-contain" priority />
          </div>
        </section>

        <section className="mt-6 space-y-3 border-t border-black/10 pt-4 text-[14px]">
          <div className="flex justify-between">
            <span>{JA_WEB_RESULT_UPGRADE_CHECKOUT.productName}</span>
            <span>{yen(listAmount)}</span>
          </div>
          {variant.coupon ? (
            <>
              <div className="flex justify-between border-t border-black/10 pt-3 text-[#1A1A1A]/70">
                <span>小計</span>
                <span>{yen(listAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="rounded bg-black/5 px-1.5 py-0.5 text-[13px]">{variant.coupon.name}</span>
                <span className="text-[#1A1A1A]/70">−{yen(variant.coupon.amount)}</span>
              </div>
            </>
          ) : null}
          <div className="flex justify-between border-t border-black/10 pt-3 font-semibold">
            <span>合計金額</span>
            <span>{yen(RESULT_UPGRADE_PRICE_JPY)}</span>
          </div>
        </section>

        <section className="mt-8 space-y-4" aria-hidden="true">
          <div>
            <p className="mb-1.5 text-[13px] font-medium text-[#1A1A1A]/70">メールアドレス</p>
            <div className="h-11 rounded-md border border-black/15" />
          </div>
          <div>
            <p className="mb-1.5 text-[13px] font-medium text-[#1A1A1A]/70">支払い方法</p>
            <div className="divide-y divide-black/10 rounded-md border border-black/15 text-[14px]">
              <div className="px-3 py-3">カード</div>
              <div className="px-3 py-3">PayPay</div>
            </div>
          </div>
          <p className="pt-2 text-center text-[13px] leading-relaxed text-[#1A1A1A]/70">
            {JA_WEB_RESULT_UPGRADE_CHECKOUT.submitMessage}
          </p>
          <div className="flex h-12 items-center justify-center rounded-md bg-[#0570DE] text-[16px] font-semibold text-white">
            支払う
          </div>
        </section>
      </div>
    </main>
  );
}
