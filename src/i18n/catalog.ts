// サーバーで辞書を選び、クライアントにはその画面に必要な訳だけを渡す。
import type { Locale } from "./config";
import ja from "./catalog/ja.json";
import ko from "./catalog/ko.json";
import en from "./catalog/en.json";
import id from "./catalog/id.json";

export type PageCopy = typeof ja;
export const pageCopy = { ja, ko, en, id } satisfies Record<Locale, PageCopy>;
