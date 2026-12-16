import { notFound } from "next/navigation";
import { NumbersMessages } from "@/components/internal/NumbersMessages";

export default function FriendMessagesPreview() {
  if (process.env.NODE_ENV !== "development") notFound();
  return (
    <NumbersMessages
      preview
      page={1}
      hasNext={false}
      rows={[
        { created_at: "2026-12-16T09:15:00Z", owner_message: "帰り道、毎日遠回りしてくれてありがとう🌷" },
        { created_at: "2026-12-16T08:32:00Z", owner_message: "席替えで隣になったの、ほんとによかった。\n来年も一緒にお弁当食べようね！" },
        { created_at: "2026-12-16T08:08:00Z", owner_message: "また朝まで話そ〜☺️" },
      ]}
    />
  );
}
