// 本番と同じ設定・得点計算を Node の検査でも使う。アプリの import 解決は読み込み中だけ変更する。
import { registerHooks } from "node:module";
import { extname } from "node:path";

const root = new URL("../src/", import.meta.url);
const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.startsWith(root.href)) {
      if (name.startsWith("@/")) name = new URL(name.slice(2) + ".ts", root).href;
      else if (name.startsWith(".") && !extname(name)) name += ".ts";
    }
    return next(name, context);
  },
});

export const settings = {};
export let sets, friends, friendCopy, v2;
try {
  sets = await import("../src/lib/question-sets.ts");
  v2 = await import("../src/lib/questions-v2.ts");
  friends = await import("../src/lib/friend-questions-v2.ts");
  friendCopy = await import("../src/i18n/friend.ts");
  for (const lang of ["ja", "ko", "en", "id"]) {
    const data = await import(`../src/i18n/${lang}/diagnosis.ts`);
    settings[lang] = data[lang.toUpperCase() + "_DIAGNOSIS_SETTINGS"];
  }
} finally {
  hooks.deregister();
}
