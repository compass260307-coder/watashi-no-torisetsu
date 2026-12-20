import type { AppResultLocale } from "@/i18n/result";
import type { OwnerReportData } from "./owner-report-data";

// 印刷用は許可した項目だけで構成する。回答者名、メッセージ、識別子は渡さない。
export function friendReportData(source: OwnerReportData, locale: AppResultLocale) {
  return {
    ownerName: source.user.display_name,
    selfScores: source.selfScores,
    friendAvgScores: source.friendAvgScores,
    coverImage: source.friendCharacter?.imageSrc,
    friends: source.friends.map((friend, index) => {
      const number = index + 1;
      return {
        label: locale === "en" ? `Friend ${number}`
          : locale === "ko" ? `친구 ${number}번`
          : locale === "id" ? `Teman ${number}`
          : `友達${number}`,
        perceivedScores: friend.perceivedScores,
        perceivedType32: friend.perceivedType32,
        perceivedImageSrc: friend.perceivedImageSrc,
        mutual: friend.mutual,
      };
    }),
  };
}

export type FriendReportData = ReturnType<typeof friendReportData>;
