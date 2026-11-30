"use client";

// 招待カードの見た目の出し分け (lib/tako-invite-card-look.ts) を、カードの中身に伝えるつなぎ。

import { createContext, useEffect, useState } from "react";
import { takoInviteCardLookFor, type TakoInviteCardLook } from "@/lib/tako-invite-card-look";

/**
 * いま出している招待カードの見た目。LockedInviteShare が読み、計測の metadata に載せる。
 * null は、出し分けの対象でない招待カード (2人目の招待・見本ページ・他言語)。
 */
export const TakoInviteCardLookContext = createContext<TakoInviteCardLook | null>(null);

/**
 * 本人の群を返す。決まるまでは null (呼び出し側は、決まるまでカードを出さない。
 * 計算は一瞬で終わる)。
 */
export function useTakoInviteCardLook(ownerToken: string | undefined): TakoInviteCardLook | null {
  const [assigned, setAssigned] = useState<{ token: string | undefined; look: TakoInviteCardLook } | null>(null);
  useEffect(() => {
    let cancelled = false;
    void takoInviteCardLookFor(ownerToken).then((look) => {
      if (!cancelled) setAssigned({ token: ownerToken, look });
    });
    return () => {
      cancelled = true;
    };
  }, [ownerToken]);
  return assigned && assigned.token === ownerToken ? assigned.look : null;
}
