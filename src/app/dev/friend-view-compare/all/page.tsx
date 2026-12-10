import { notFound } from "next/navigation";

// ローカル専用: 友達から見られるタイプ 1 位のキャラ 9 体の透明な絵を、もとの絵と並べて点検する (2026-12-10)。
const ROWS: [string, string][] = [
  ["sparkle-dolphin__N", "jellyfish_N"], ["caretaker-dog__N", "rabbit_N"], ["idea-monkey__N", "clownfish_N"],
  ["sparkle-dolphin__R", "dolphin_R"], ["idea-monkey__R", "seal_R"], ["caretaker-dog__R", "dog_R"],
  ["brisk-tiger__N", "elephant_N"], ["ambition-lion__R", "orca_R"], ["whim-fox__R", "shark_R"],
];

export default function FriendViewAllPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="grid grid-cols-3 gap-3 bg-white p-3">
      {ROWS.map(([type, img]) => (
        <div key={type} className="flex gap-1 rounded-lg border border-[#e6e5e1] p-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/result-upgrade/friend-view/${type}.webp`} alt="" className="w-1/2 bg-[#DAD3F5]" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/characters/v3/${img}.webp`} alt="" className="w-1/2" />
        </div>
      ))}
    </main>
  );
}
