import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FULL_ACCESS_TEST_PRICE_JPY } from "@/lib/access-products";
import { CHECKOUT_IMAGE_PERKS_PATH, type CheckoutImageArm } from "@/lib/checkout-image-test";

// 商品名と支払いボタンの上の一言は、api/checkout/create-full-access-session/route.ts の CURRENT_FULL_ACCESS_COPY.ja に合わせる。
const PRODUCT_NAME = "10個の特典すべて｜買い切り・30日返金保証";
const SUBMIT_MESSAGE = "お支払い後、10個の特典がすべて利用可能になります。自動更新・追加請求はありません。";
const PRICE = `¥${FULL_ACCESS_TEST_PRICE_JPY.toLocaleString("ja-JP")}`;

const VARIANTS = {
  current: {
    label: "今の画像（current）",
    image: "/mascot/hoshiyomi-alice-writing-transparent.png",
    aspect: "aspect-[1638/960]",
  },
  perks: {
    label: "10個の特典（perks）",
    image: CHECKOUT_IMAGE_PERKS_PATH,
    aspect: "aspect-[1600/680]",
  },
} as const;

const VIEWS = ["both", "current", "perks"] as const;

function CheckoutPreview({ arm, showLabel }: { arm: CheckoutImageArm; showLabel: boolean }) {
  const variant = VARIANTS[arm];

  return (
    <article className="mx-auto max-w-[440px] px-5 pb-10 pt-5">
      {showLabel && <h2 className="mb-3 text-[12px] font-bold text-[#5C4A12]">{variant.label}</h2>}
      <div className="flex items-center gap-2 text-[14px] font-semibold text-[#1A1A1A]/80">
        <span aria-hidden="true">←</span>
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#F1ECFA] text-[11px]">ト</span>
        ワタシのトリセツ
      </div>

      <section className="mt-6">
        <p className="text-[15px] font-medium text-[#1A1A1A]/60">{PRODUCT_NAME}</p>
        <p className="mt-1 text-[36px] font-semibold tracking-tight">{PRICE}</p>
        <div className={`relative mt-5 w-full ${variant.aspect}`}>
          <Image src={variant.image} alt="" fill sizes="(max-width: 440px) calc(100vw - 40px), 400px" className="object-contain" />
        </div>
      </section>

      <section className="mt-6 space-y-3 border-t border-black/10 pt-4 text-[14px]">
        <div className="flex justify-between gap-2">
          <span>{PRODUCT_NAME}</span>
          <span>{PRICE}</span>
        </div>
        <div className="flex justify-between border-t border-black/10 pt-3 font-semibold">
          <span>合計金額</span>
          <span>{PRICE}</span>
        </div>
      </section>

      <section className="mt-8 space-y-4">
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
        <p className="pt-2 text-center text-[13px] leading-relaxed text-[#1A1A1A]/70">{SUBMIT_MESSAGE}</p>
        <div className="flex h-12 items-center justify-center rounded-md bg-[#0570DE] text-[16px] font-semibold text-white">
          支払う
        </div>
      </section>
    </article>
  );
}

export default async function FullAccessCheckoutPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ v?: string | string[] }>;
}) {
  if (process.env.NODE_ENV !== "development") notFound();
  const { v } = await searchParams;
  const view = v === "current" || v === "perks" ? v : "both";
  const arms: CheckoutImageArm[] = view === "both" ? ["current", "perks"] : [view];

  return (
    <main className="min-h-dvh bg-white text-[#1A1A1A]">
      <div className="sticky top-0 z-10 border-b border-black/10 bg-[#FFF7DA] px-4 py-2.5 text-[12px] leading-relaxed text-[#5C4A12]">
        <p className="font-bold">見本：Stripe の本物の画面ではありません（並びと大きさを近づけた目安）</p>
        <nav className="mt-2 flex flex-wrap gap-2" aria-label="表示する見本">
          {VIEWS.map((option) => (
            <Link
              key={option}
              href={`?v=${option}`}
              aria-current={view === option ? "page" : undefined}
              className={`rounded-full border px-3 py-1 text-[12px] font-bold ${
                view === option ? "border-[#5C4A12] bg-[#5C4A12] text-white" : "border-[#5C4A12]/30 bg-white"
              }`}
            >
              {option === "both" ? "両方" : VARIANTS[option].label}
            </Link>
          ))}
        </nav>
      </div>

      <div className="mx-auto max-w-[440px] divide-y divide-black/10 pb-6">
        {arms.map((arm) => <CheckoutPreview key={arm} arm={arm} showLabel={view === "both"} />)}
      </div>
    </main>
  );
}
