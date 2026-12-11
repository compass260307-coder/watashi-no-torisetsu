// 完全版の10個目の特典「キャラの壁紙とアイコン」の中身 (あなたのトリセツの壁紙1枚、キャラの壁紙3枚、アイコン1枚の並び)。
//
// 保存の画面 (/report/[token]/wallpaper の WallpaperGiftView) と、/me の上のバーの丸ボタンで
// その場に開くカード (MeStickyHeader) の両方から使うため切り出している (2026-12-08)。
// クライアント部品からも読めるよう、ヘッダーやフッターはここに入れない。

const NAVY = "#2E2E5C";

export type WallpaperGiftImage = {
  /** 画面に出す名前（昼の世界・フェルトの飾り板・夜）。 */
  label: string;
  /** 配布サイズの画像（1179×2556）。 */
  src: string;
  /** 保存するときのファイル名。 */
  fileName: string;
};

export type WallpaperGiftProps = {
  /** キャラの名前（例: なかよしペンギン）。 */
  characterName: string;
  /** グループの色（アイコンの背景と同じ。見出しの下線と保存ボタンに使う）。 */
  accent: string;
  /** 特典「あなたのトリセツ」の壁紙（得意なこと・疲れているサイン・してもらえるとうれしいこと）。 */
  torisetsu: WallpaperGiftImage;
  wallpapers: readonly WallpaperGiftImage[];
  icon: WallpaperGiftImage;
};

function SaveLink({ image, accent }: { image: WallpaperGiftImage; accent: string }) {
  return (
    <a
      href={image.src}
      download={image.fileName}
      className="mt-2 flex h-9 w-full items-center justify-center rounded-full text-[12px] font-black transition-opacity hover:opacity-80"
      style={{ backgroundColor: accent, color: NAVY }}
    >
      保存する
    </a>
  );
}

/** 見出しの下の一言。画面とカードで同じ文にする。 */
export const WALLPAPER_GIFT_NOTE = "画像を長押しすると、写真に保存できます。";

/**
 * 壁紙3枚とアイコン1枚の並び。
 * boxed=true (保存の画面) は1つずつ白いカードで囲む。false (その場に開くカード) は囲まない。
 */
export function WallpaperGiftSections({
  characterName,
  accent,
  torisetsu,
  wallpapers,
  icon,
  boxed = true,
}: WallpaperGiftProps & { boxed?: boolean }) {
  const sectionClass = boxed
    ? "mb-6 w-full max-w-[420px] rounded-2xl border border-[#DDDDF4] bg-white px-4 py-4"
    : "mt-5 w-full";
  return (
    <>
      <section className={sectionClass}>
        <h2 className="text-[13px] font-black" style={{ color: NAVY }}>
          あなたのトリセツ
        </h2>
        <p className="mt-1 text-[12px] font-bold leading-[1.8]" style={{ color: "#77778F" }}>
          得意なこと・疲れているサイン・してもらえるとうれしいことを、1枚の壁紙にしました。
        </p>
        <div className="mx-auto mt-3 w-[62%]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={torisetsu.src}
            alt={`${characterName}のトリセツの壁紙`}
            width={1179}
            height={2556}
            loading="lazy"
            className="block h-auto w-full rounded-xl border border-[#E7E7F3]"
          />
          <SaveLink image={torisetsu} accent={accent} />
        </div>
      </section>

      <section className={sectionClass}>
        <h2 className="text-[13px] font-black" style={{ color: NAVY }}>
          壁紙 3枚
        </h2>
        <ul className="mt-3 grid grid-cols-3 gap-2.5">
          {wallpapers.map((wallpaper) => (
            <li key={wallpaper.src} className="min-w-0">
              {/* 長押しで元の大きさのまま保存できるよう、最適化を通さない img で出す。 */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={wallpaper.src}
                alt={`${characterName}の壁紙（${wallpaper.label}）`}
                width={1179}
                height={2556}
                loading="lazy"
                className="block h-auto w-full rounded-xl border border-[#E7E7F3]"
              />
              <p className="mt-2 text-center text-[11px] font-black leading-[1.4]" style={{ color: NAVY }}>
                {wallpaper.label}
              </p>
              <SaveLink image={wallpaper} accent={accent} />
            </li>
          ))}
        </ul>
      </section>

      <section className={sectionClass}>
        <h2 className="text-[13px] font-black" style={{ color: NAVY }}>
          アイコン 1枚
        </h2>
        <div className="mt-3 flex items-center gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={icon.src}
            alt={`${characterName}のアイコン`}
            width={1254}
            height={1254}
            loading="lazy"
            className="block h-28 w-28 flex-none rounded-full border border-[#E7E7F3]"
          />
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-bold leading-[1.8]" style={{ color: "#77778F" }}>
              SNSのプロフィール画像に、そのまま使えます。
            </p>
            <SaveLink image={icon} accent={accent} />
          </div>
        </div>
      </section>
    </>
  );
}
