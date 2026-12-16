"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  GHOST_BASE,
  NUMBERS_GUTTER,
  NUMBERS_MAIN,
  NUMBERS_THEMES,
  NumbersHeader,
  OUTLINE_BUTTON,
  Section,
  Segmented,
  ThemeToggle,
} from "@/components/internal/numbers-ui";
import { useNumbersTheme } from "@/components/internal/use-numbers-theme";
import {
  STARTER_UTM_PRESETS,
  UTM_BASE_PATH_PRESETS,
  UTM_CHANNEL_LABELS,
  UTM_MEDIUM_PRESETS,
  UTM_SOURCE_PRESETS,
  UTM_STATUS_LABELS,
  buildUtmCsv,
  buildUtmUrl,
  classifyUtmMedium,
  normalizeUtmBasePath,
  validateUtmLinkInput,
  validateUtmUrl,
  type UtmChannelCategory,
  type UtmLinkInput,
  type UtmLinkRecord,
  type UtmLinkStatus,
} from "@/lib/internal-utm";

const LOCAL_FALLBACK_KEY = "wt_internal_utm_links_v1";

const MEDIA = [
  ["x", "paid_social", "X広告"],
  ["x", "organic_social", "X 通常投稿"],
  ["instagram", "organic_social", "Instagram 通常投稿"],
  ["meta", "paid_social", "Meta広告"],
  ["tiktok", "paid_video", "TikTok広告"],
  ["tiktok", "organic_video", "TikTok 通常投稿"],
  ["line", "organic_referral", "LINE配信"],
] as const;

const EMPTY_FORM: UtmLinkInput = {
  label: "",
  linkType: "web",
  basePath: "/",
  liffId: "",
  utmSource: "x",
  utmMedium: "paid_social",
  utmCampaign: "",
  utmContent: "",
  note: "",
  status: "active",
};

const INPUT_CLASS =
  "h-9 w-full rounded-lg border border-[var(--nb-border-strong)] bg-[var(--nb-bg)] px-3 text-sm text-[var(--nb-text)] placeholder:text-[var(--nb-text-3)] focus:border-[var(--nb-accent)] focus:outline-none";

const LABEL_CLASS =
  "mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--nb-text-2)]";

function readLocalFallback(): UtmLinkRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UtmLinkRecord[]) : [];
  } catch {
    return [];
  }
}

function writeLocalFallback(links: UtmLinkRecord[]) {
  try {
    localStorage.setItem(LOCAL_FALLBACK_KEY, JSON.stringify(links));
  } catch {
    // ストレージ不可環境では無視する
  }
}

export function NumbersUtmManager({
  previewMode = false,
}: {
  /** ローカル開発専用の UI 確認モード（API・DB を使わずブラウザ保存で動作） */
  previewMode?: boolean;
} = {}) {
  const { theme, toggleTheme } = useNumbersTheme();
  const [links, setLinks] = useState<UtmLinkRecord[]>([]);
  // Keep legacy links in local storage when saving changes to Web links.
  const webLinks = useMemo(() => links.filter((item) => item.linkType === "web"), [links]);
  const [dbReady, setDbReady] = useState<boolean>(!previewMode);
  const [loading, setLoading] = useState<boolean>(!previewMode);
  const [saving, setSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const panel = useRef<HTMLDialogElement>(null);
  const [form, setForm] = useState<UtmLinkInput>(EMPTY_FORM);
  const [duplicating, setDuplicating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // 一覧フィルタ
  const [searchQuery, setSearchQuery] = useState("");
  const [channelFilter, setChannelFilter] = useState<"all" | UtmChannelCategory>("all");
  const [statusFilter, setStatusFilter] = useState<"active" | "all" | "paused" | "archived">("active");

  const fetchUtmData = useCallback(async (): Promise<{
    ready: boolean;
    links: UtmLinkRecord[];
  }> => {
    const res = await fetch("/api/internal/numbers/utm", { cache: "no-store" });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as {
      ready: boolean;
      links: UtmLinkRecord[];
    };
  }, []);

  const loadLinks = useCallback(async () => {
    if (previewMode) {
      setDbReady(false);
      setLinks(readLocalFallback());
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchUtmData();
      setDbReady(data.ready);
      setLinks(data.ready ? data.links : readLocalFallback());
    } catch {
      setErrorMsg("UTM一覧の読み込みに失敗しました。時間をおいて再度お試しください。");
    } finally {
      setLoading(false);
    }
  }, [fetchUtmData, previewMode]);

  useEffect(() => {
    if (previewMode) {
      const saved = readLocalFallback();
      if (saved.length > 0) {
        Promise.resolve().then(() => setLinks(saved));
      } else {
        const now = new Date().toISOString();
        const seeded: UtmLinkRecord[] = STARTER_UTM_PRESETS.map((preset) => ({
          id: crypto.randomUUID(),
          label: preset.label,
          linkType: preset.linkType,
          basePath: preset.basePath,
          liffId: preset.liffId || null,
          utmSource: preset.utmSource,
          utmMedium: preset.utmMedium,
          utmCampaign: preset.utmCampaign,
          utmContent: preset.utmContent || null,
          note: preset.note || null,
          status: preset.status ?? "active",
          createdBy: "local-preview",
          createdAt: now,
          updatedAt: now,
        }));
        writeLocalFallback(seeded);
        Promise.resolve().then(() => setLinks(seeded));
      }
      return;
    }
    let active = true;
    fetchUtmData()
      .then((data) => {
        if (!active) return;
        setDbReady(data.ready);
        setLinks(data.ready ? data.links : readLocalFallback());
      })
      .catch(() => {
        if (!active) return;
        setErrorMsg("UTM一覧の読み込みに失敗しました。時間をおいて再度お試しください。");
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [fetchUtmData, previewMode]);

  const previewUrl = useMemo(() => buildUtmUrl(form), [form]);
  const previewError = validateUtmUrl(form);
  const previewChannel = useMemo(
    () => classifyUtmMedium(form.utmMedium),
    [form.utmMedium],
  );

  // 同じ source + medium + campaign + content の重複チェック
  const duplicateHit = useMemo(() => {
    const s = form.utmSource.trim().toLowerCase();
    const m = form.utmMedium.trim().toLowerCase();
    const c = form.utmCampaign.trim().toLowerCase();
    const ct = (form.utmContent ?? "").trim().toLowerCase();
    if (!s || !c) return null;
    return (
      webLinks.find(
        (item) =>
          item.id !== editingId &&
          item.utmSource.toLowerCase() === s &&
          item.utmMedium.toLowerCase() === m &&
          item.utmCampaign.toLowerCase() === c &&
          (item.utmContent ?? "").toLowerCase() === ct,
      ) ?? null
    );
  }, [form, webLinks, editingId]);

  const filteredLinks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return webLinks.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (
        channelFilter !== "all" &&
        classifyUtmMedium(item.utmMedium) !== channelFilter
      ) {
        return false;
      }
      if (!q) return true;
      const hay = [
        item.label,
        item.utmSource,
        item.utmMedium,
        item.utmCampaign,
        item.utmContent ?? "",
        item.basePath,
        item.note ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [webLinks, searchQuery, channelFilter, statusFilter]);

  const summaryCounts = useMemo(() => {
    let paid = 0;
    let organic = 0;
    let unknown = 0;
    for (const item of webLinks) {
      if (item.status !== "active") continue;
      const cat = classifyUtmMedium(item.utmMedium);
      if (cat === "paid") paid += 1;
      else if (cat === "organic") organic += 1;
      else unknown += 1;
    }
    return { activeTotal: paid + organic + unknown, paid, organic, unknown };
  }, [webLinks]);

  const copyText = useCallback(async (text: string, key: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      setErrorMsg("クリップボードへのコピーに失敗しました。");
    }
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setErrorMsg(null);
    setNoticeMsg(null);

    const validationError = validateUtmLinkInput(form);
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    const normalized: UtmLinkInput = {
      label: form.label.trim(),
      linkType: "web",
      basePath: normalizeUtmBasePath(form.basePath),
      liffId: null,
      utmSource: form.utmSource.trim(),
      utmMedium: form.utmMedium.trim(),
      utmCampaign: form.utmCampaign.trim(),
      utmContent: form.utmContent?.trim() || null,
      note: form.note?.trim() || null,
      status: form.status ?? "active",
    };

    if (!dbReady) {
      const now = new Date().toISOString();
      if (editingId) {
        const next = links.map((item) =>
          item.id === editingId
            ? {
                ...item,
                ...normalized,
                liffId: normalized.liffId ?? null,
                utmContent: normalized.utmContent ?? null,
                note: normalized.note ?? null,
                status: normalized.status ?? "active",
                updatedAt: now,
              }
            : item,
        );
        setLinks(next);
        writeLocalFallback(next);
        setEditingId(null);
        setForm(EMPTY_FORM);
        setNoticeMsg("ローカル一時保存を更新しました。");
      } else {
        const record: UtmLinkRecord = {
          id: crypto.randomUUID(),
          label: normalized.label,
          linkType: normalized.linkType,
          basePath: normalized.basePath,
          liffId: normalized.liffId ?? null,
          utmSource: normalized.utmSource,
          utmMedium: normalized.utmMedium,
          utmCampaign: normalized.utmCampaign,
          utmContent: normalized.utmContent ?? null,
          note: normalized.note ?? null,
          status: normalized.status ?? "active",
          createdBy: "local",
          createdAt: now,
          updatedAt: now,
        };
        const next = [record, ...links];
        setLinks(next);
        writeLocalFallback(next);
        setForm({
          ...EMPTY_FORM,
          utmSource: normalized.utmSource,
          utmMedium: normalized.utmMedium,
          basePath: normalized.basePath,
        });
        setNoticeMsg("ローカル一時保存に追加しました。");
      }
      panel.current?.close();
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/internal/numbers/utm", {
        method: editingId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editingId ? { id: editingId, ...normalized } : normalized,
        ),
      });
      const data = (await res.json()) as {
        link?: UtmLinkRecord;
        reason?: string;
        error?: string;
      };
      if (!res.ok || !data.link) {
        setErrorMsg(data.reason ?? "保存に失敗しました。");
        return;
      }
      panel.current?.close();
      if (editingId) {
        setLinks((prev) =>
          prev.map((item) => (item.id === editingId ? data.link! : item)),
        );
        setEditingId(null);
        setForm(EMPTY_FORM);
        setNoticeMsg("UTMリンクを更新しました。");
      } else {
        setLinks((prev) => [data.link!, ...prev]);
        setForm({
          ...EMPTY_FORM,
          utmSource: normalized.utmSource,
          utmMedium: normalized.utmMedium,
          basePath: normalized.basePath,
        });
        setNoticeMsg("UTMリンクを保存しました。");
      }
    } catch {
      setErrorMsg("通信エラーにより保存できませんでした。");
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: string, status: UtmLinkStatus) => {
    setErrorMsg(null);
    if (!dbReady) {
      const next = links.map((item) =>
        item.id === id
          ? { ...item, status, updatedAt: new Date().toISOString() }
          : item,
      );
      setLinks(next);
      writeLocalFallback(next);
      return;
    }

    const prev = links;
    setLinks((items) =>
      items.map((item) => (item.id === id ? { ...item, status } : item)),
    );
    try {
      const res = await fetch("/api/internal/numbers/utm", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      if (!res.ok) throw new Error();
    } catch {
      setLinks(prev);
      setErrorMsg("ステータスの更新に失敗しました。");
    }
  };

  const handleDelete = async (item: UtmLinkRecord) => {
    if (!window.confirm(`「${item.label}」を削除しますか？`)) return;
    setErrorMsg(null);

    if (!dbReady) {
      const next = links.filter((row) => row.id !== item.id);
      setLinks(next);
      writeLocalFallback(next);
      if (editingId === item.id) {
        setEditingId(null);
        setForm(EMPTY_FORM);
      }
      return;
    }

    const prev = links;
    setLinks((items) => items.filter((row) => row.id !== item.id));
    try {
      const res = await fetch(
        `/api/internal/numbers/utm?id=${encodeURIComponent(item.id)}`,
        { method: "DELETE" },
      );
      if (!res.ok) throw new Error();
      if (editingId === item.id) {
        setEditingId(null);
        setForm(EMPTY_FORM);
      }
    } catch {
      setLinks(prev);
      setErrorMsg("削除に失敗しました。");
    }
  };

  const handleEdit = (item: UtmLinkRecord) => {
    setEditingId(item.id);
    setForm({
      label: item.label,
      linkType: "web",
      basePath: item.basePath,
      liffId: null,
      utmSource: item.utmSource,
      utmMedium: item.utmMedium,
      utmCampaign: item.utmCampaign,
      utmContent: item.utmContent ?? "",
      note: item.note ?? "",
      status: item.status,
    });
    setNoticeMsg(null);
    setErrorMsg(null);
    panel.current?.showModal();
  };

  const handleDuplicate = (item: UtmLinkRecord) => {
    setDuplicating(true);
    setEditingId(null);
    setForm({
      label: `${Array.from(item.label).slice(0, 115).join("")}（コピー）`,
      linkType: "web",
      basePath: item.basePath,
      liffId: null,
      utmSource: item.utmSource,
      utmMedium: item.utmMedium,
      utmCampaign: item.utmCampaign,
      utmContent: item.utmContent ?? "",
      note: item.note ?? "",
      status: "active",
    });
    setErrorMsg(null);
    setNoticeMsg(null);
    panel.current?.showModal();
    requestAnimationFrame(() => {
      const content = panel.current?.querySelector<HTMLInputElement>("#utm-content");
      content?.focus();
      content?.select();
    });
  };

  const handleSeedStarters = async () => {
    setErrorMsg(null);
    setNoticeMsg(null);

    if (!dbReady) {
      const now = new Date().toISOString();
      const created: UtmLinkRecord[] = STARTER_UTM_PRESETS.map((preset) => ({
        id: crypto.randomUUID(),
        label: preset.label,
        linkType: preset.linkType,
        basePath: preset.basePath,
        liffId: preset.liffId || null,
        utmSource: preset.utmSource,
        utmMedium: preset.utmMedium,
        utmCampaign: preset.utmCampaign,
        utmContent: preset.utmContent || null,
        note: preset.note || null,
        status: preset.status ?? "active",
        createdBy: "local",
        createdAt: now,
        updatedAt: now,
      }));
      const next = [...created, ...links];
      setLinks(next);
      writeLocalFallback(next);
      setNoticeMsg(`スターターセット ${created.length} 件を追加しました。`);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/internal/numbers/utm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: STARTER_UTM_PRESETS }),
      });
      const data = (await res.json()) as {
        links?: UtmLinkRecord[];
        reason?: string;
      };
      if (!res.ok || !data.links) {
        setErrorMsg(data.reason ?? "スターターセットの登録に失敗しました。");
        return;
      }
      setLinks((prev) => [...data.links!, ...prev]);
      setNoticeMsg(`スターターセット ${data.links.length} 件を登録しました。`);
    } catch {
      setErrorMsg("スターターセットの登録に失敗しました。");
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadCsv = () => {
    const csv = buildUtmCsv(filteredLinks);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const today = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `watashi-torisetsu-utm-${today}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main
      data-theme={theme}
      style={NUMBERS_THEMES[theme]}
      className={NUMBERS_MAIN}
    >
      <NumbersHeader
        current="utm"
        preview={previewMode}
        status={
          <span className="text-xs text-[var(--nb-text-3)]">
            運用中 {summaryCounts.activeTotal}件（広告 {summaryCounts.paid} / 自然流入{" "}
            {summaryCounts.organic}
            {summaryCounts.unknown > 0 ? ` / 不明 ${summaryCounts.unknown}` : ""}）
          </span>
        }
        theme={theme}
        onToggleTheme={toggleTheme}
        onRefresh={() => void loadLinks()}
        busy={loading}
      >
        <button
          type="button"
          onClick={handleDownloadCsv}
          disabled={filteredLinks.length === 0}
          className={OUTLINE_BUTTON}
        >
          CSV出力
        </button>
      </NumbersHeader>

      <div className={`mx-auto max-w-[1440px] space-y-4 pt-6 ${NUMBERS_GUTTER}`}>
        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--nb-down)]/40 bg-[var(--nb-down)]/10 px-4 py-3 text-sm text-[var(--nb-down)]"
          >
            {errorMsg}
          </div>
        )}

        {noticeMsg && (
          <div
            role="status"
            className="rounded-xl border border-[var(--nb-up)]/40 bg-[var(--nb-up)]/10 px-4 py-3 text-sm text-[var(--nb-up)]"
          >
            {noticeMsg}
          </div>
        )}

        <dialog
          ref={panel}
          aria-label="UTMリンクの設定"
          onCancel={(event) => { if (saving) event.preventDefault(); }}
          onClose={() => { setErrorMsg(null); setDuplicating(false); }}
          className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-2xl overflow-y-auto overscroll-contain scroll-pt-20 scroll-pb-36 bg-[var(--nb-bg)] px-4 text-[var(--nb-text)] shadow-xl backdrop:bg-black/40 sm:px-7"
        >
          <header className="sticky top-0 z-10 flex items-center justify-between border-b border-[var(--nb-border)] bg-[var(--nb-bg)] py-4">
            <h2 className="text-lg font-bold">{editingId ? "リンクを編集" : duplicating ? "リンクを複製" : "リンクを作成"}</h2>
            <button type="button" disabled={saving} className={OUTLINE_BUTTON} onClick={() => panel.current?.close()}>閉じる</button>
          </header>
          <form onSubmit={handleSubmit} className="mt-5 space-y-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="utm-label" className={LABEL_CLASS}>
                  リンク名 <span className="text-[var(--nb-down)]">*</span>
                </label>
                <input
                  id="utm-label"
                  type="text"
                  required
                  maxLength={120}
                  value={form.label}
                  onChange={(e) => setForm({ ...form, label: e.target.value })}
                  placeholder="例: X広告 訴求軸A 4枚組 #01"
                  className={INPUT_CLASS}
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="utm-base-path" className={LABEL_CLASS}>
                  リンク先
                </label>
                <input
                  id="utm-base-path"
                  type="text"
                  list="utm-base-path-presets"
                  value={form.basePath}
                  onChange={(e) => setForm({ ...form, basePath: e.target.value })}
                  placeholder="/"
                  className={INPUT_CLASS}
                />
                <datalist id="utm-base-path-presets">
                  {UTM_BASE_PATH_PRESETS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </datalist>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="sm:col-span-2">
                <span className={LABEL_CLASS}>媒体と配信方法</span>
                <select className={INPUT_CLASS}
                  value={MEDIA.find(([source, medium]) => source === form.utmSource && medium === form.utmMedium)?.[2] ?? ""}
                  onChange={(event) => {
                    const preset = MEDIA.find((entry) => entry[2] === event.target.value);
                    if (preset) setForm({ ...form, utmSource: preset[0], utmMedium: preset[1] });
                    else setForm({ ...form, utmSource: "", utmMedium: "" });
                  }}
                >
                  {MEDIA.map(([, , name]) => <option key={name}>{name}</option>)}
                  <option value="">その他（手動入力）</option>
                </select>
              </label>
              <details className="sm:col-span-2" open={!MEDIA.some(([source, medium]) => source === form.utmSource && medium === form.utmMedium)}>
                <summary className="cursor-pointer text-xs text-[var(--nb-text-2)]">計測設定　{form.utmSource} / {form.utmMedium}</summary>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label>媒体（utm_source）
                    <input className={INPUT_CLASS} list="sources" value={form.utmSource} onChange={e => setForm({...form, utmSource: e.target.value})} />
                    <datalist id="sources">{UTM_SOURCE_PRESETS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}</datalist>
                  </label>
                  <label>配信方法（utm_medium）
                    <input className={INPUT_CLASS} list="mediums" value={form.utmMedium} onChange={e => setForm({...form, utmMedium: e.target.value})} />
                    <datalist id="mediums">{UTM_MEDIUM_PRESETS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}</datalist>
                  </label>
                </div>
              </details>
              <div>
                <label htmlFor="utm-campaign" className={LABEL_CLASS}>
                  施策名{" "}
                  <span className="text-[var(--nb-down)]">*</span>
                </label>
                <input
                  id="utm-campaign"
                  type="text"
                  required
                  value={form.utmCampaign}
                  onChange={(e) =>
                    setForm({ ...form, utmCampaign: e.target.value })
                  }
                  placeholder="例: 202702_x_32types_a"
                  maxLength={120}
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="utm-content" className={LABEL_CLASS}>
                  広告素材（任意）
                </label>
                <input
                  id="utm-content"
                  type="text"
                  value={form.utmContent ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, utmContent: e.target.value })
                  }
                  placeholder="例: cr01_4cards"
                  className={INPUT_CLASS}
                  aria-describedby={duplicating ? "duplicate-help" : undefined}
                />
                {duplicating && (
                  <p id="duplicate-help" className="mt-2 text-xs leading-5 text-[var(--nb-text-2)]">
                    施策名は引き継ぎました。素材別に集計するには、ここに別の名前を入れてください。
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="md:col-span-2">
                <label htmlFor="utm-note" className={LABEL_CLASS}>
                  メモ（設置場所・狙い・クリエイティブ補足など）
                </label>
                <input
                  id="utm-note"
                  type="text"
                  maxLength={500}
                  value={form.note ?? ""}
                  onChange={(e) => setForm({ ...form, note: e.target.value })}
                  placeholder="例: 2月テスト第1弾、恋愛フック版"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="utm-status" className={LABEL_CLASS}>
                  ステータス
                </label>
                <select
                  id="utm-status"
                  value={form.status ?? "active"}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      status: e.target.value as UtmLinkStatus,
                    })
                  }
                  className={INPUT_CLASS}
                >
                  <option value="active">運用中</option>
                  <option value="paused">停止中</option>
                  <option value="archived">終了</option>
                </select>
              </div>
            </div>

            {/* リアルタイム URL プレビュー */}
            <div className="rounded-xl border border-[var(--nb-border)] bg-[var(--nb-surface-2)] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--nb-text-2)]">
                  生成URLプレビュー
                </span>
              </div>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                <code className="min-w-0 flex-1 break-all rounded-lg border border-[var(--nb-border)] bg-[var(--nb-bg)] px-3 py-2 font-mono text-xs text-[var(--nb-text)]">
                  {!form.utmCampaign.trim() ? "施策名を入力すると、コピー用のURLが表示されます。" : previewError ?? previewUrl}
                </code>
              </div>
            </div>
            <div className="sticky bottom-0 space-y-2 border-t border-[var(--nb-border)] bg-[var(--nb-bg)] py-3">
              <div aria-live="polite" className="flex flex-col gap-1 empty:hidden">
                {previewChannel === "unknown" && (
                  <span className="text-xs font-semibold text-[var(--nb-down)]">
                    集計では「不明」になります。「媒体と配信方法」から選ぶと自動で分類されます。
                  </span>
                )}
                {duplicateHit && (
                  <span className="text-xs font-semibold text-[var(--nb-down)]">
                    「{duplicateHit.label}」と同じ計測設定です。このままでは集計時に区別できません。
                  </span>
                )}
              </div>
              {errorMsg && <p role="alert" className="text-sm text-[var(--nb-down)]">{errorMsg}</p>}
              <div className="flex items-center justify-end gap-2 [&>button]:max-sm:h-11">
                <button
                  type="button"
                  disabled={!previewUrl || !!previewError}
                  onClick={() => void copyText(previewUrl, "preview")}
                  className={OUTLINE_BUTTON}
                >
                  {copiedKey === "preview" ? "コピー済み" : "URLをコピー"}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-9 items-center justify-center whitespace-nowrap rounded-lg bg-[var(--nb-text)] px-4 text-sm font-semibold text-[var(--nb-bg)] transition-opacity hover:opacity-90 disabled:opacity-40"
                >
                  {saving
                    ? "保存中..."
                    : editingId
                      ? "変更を保存"
                      : "管理表に保存"}
                </button>
              </div>
            </div>
          </form>
        </dialog>

        <Section
          title="UTMリンク"
          plain
          note={`${webLinks.length}件中 ${filteredLinks.length}件`}
          action={
            <button type="button" disabled={loading || saving}
              onClick={() => {
                setForm(EMPTY_FORM);
                setEditingId(null);
                setErrorMsg(null);
                setNoticeMsg(null);
                panel.current?.showModal();
              }}
              className="h-10 rounded-lg bg-[var(--nb-text)] px-4 text-sm font-bold text-[var(--nb-bg)] hover:opacity-80">
              ＋ 新規作成
            </button>
          }
        >
          {!dbReady && <p className="mt-1 text-xs text-[var(--nb-text-3)]">{previewMode ? "確認用サンプル · " : ""}このブラウザにのみ保存されます。</p>}
          <div className="mt-4 flex flex-wrap items-center gap-3 pb-4">
            <input
              type="search"
              aria-label="UTMリンクを検索"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="リンク名・媒体・施策名で検索"
              className="h-9 w-full max-w-xs rounded-lg border border-[var(--nb-border-strong)] bg-[var(--nb-bg)] px-3 text-sm text-[var(--nb-text)] placeholder:text-[var(--nb-text-3)] focus:border-[var(--nb-accent)] focus:outline-none"
            />
            <Segmented<"all" | UtmChannelCategory>
              label="チャネル分類"
              value={channelFilter}
              options={[
                { value: "all", label: "すべて" },
                { value: "paid", label: "広告" },
                { value: "organic", label: "自然流入" },
                { value: "unknown", label: "不明" },
              ]}
              onChange={setChannelFilter}
            />
            <Segmented<"active" | "all" | "paused" | "archived">
              label="ステータス"
              value={statusFilter}
              options={[
                { value: "active", label: "運用中" },
                { value: "all", label: "全ステータス" },
                { value: "paused", label: "停止中" },
                { value: "archived", label: "終了" },
              ]}
              onChange={setStatusFilter}
            />
            {(searchQuery || channelFilter !== "all" || statusFilter !== "all") && (
              <button
                type="button"
                className="min-h-9 px-1 text-sm font-semibold text-[var(--nb-accent)] hover:underline"
                onClick={() => {
                  setSearchQuery("");
                  setChannelFilter("all");
                  setStatusFilter("all");
                }}
              >
                全件表示
              </button>
            )}
          </div>

          <div>
            <table className="block w-full text-left text-sm lg:table lg:table-fixed">
              <thead className="hidden border-y border-[var(--nb-border)] text-xs text-[var(--nb-text-3)] lg:table-header-group">
                <tr>
                  <th className="py-3">リンク名とリンク先</th>
                  <th className="w-32">媒体</th>
                  <th>施策名と広告素材</th>
                  <th className="w-24">状態</th>
                  <th className="w-64 text-right">操作</th>
                </tr>
              </thead>
              <tbody className="block divide-y divide-[var(--nb-border)] border-t border-[var(--nb-border)] lg:table-row-group lg:border-t-0">
                {loading ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-10 text-center text-sm text-[var(--nb-text-3)]"
                    >
                      読み込み中...
                    </td>
                  </tr>
                ) : filteredLinks.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-10 text-center text-sm text-[var(--nb-text-3)]"
                    >
                      {webLinks.length === 0
                        ? "「新規作成」から最初のリンクを作成できます。"
                        : "条件に一致する UTM リンクはありません。"}
                    </td>
                  </tr>
                ) : (
                  filteredLinks.map((item) => {
                    const category = classifyUtmMedium(item.utmMedium);
                    const url = buildUtmUrl(item);
                    return (
                      <tr
                        key={item.id}
                        className="grid grid-cols-[1fr_auto] items-center gap-3 py-5 [overflow-wrap:anywhere] lg:table-row lg:hover:bg-[var(--nb-surface-2)]"
                      >
                        <td className="col-span-2 lg:py-4 lg:pr-5">
                          <div className="font-bold">{item.label}</div>
                          <details className="mt-1 text-xs text-[var(--nb-text-2)]">
                            <summary className="cursor-pointer">リンク先　{item.basePath}</summary>
                            <p className="mt-2 select-all break-all font-mono">{url}</p>
                            {item.note && <p className="mt-2">{item.note}</p>}
                          </details>
                        </td>
                        <td className="flex items-center gap-2 lg:table-cell lg:pr-3">
                          <span className="font-semibold lg:mb-1 lg:block">{item.utmSource === "x" ? "X" : item.utmSource}</span>
                          <span className="inline-block text-xs text-[var(--nb-text-2)]">{UTM_CHANNEL_LABELS[category]}</span>
                        </td>
                        <td className="col-span-2 row-start-3 font-mono text-xs lg:pr-4">
                          <div>{item.utmCampaign}</div>
                          {item.utmContent && <div className="mt-1 text-[var(--nb-text-3)]">{item.utmContent}</div>}
                        </td>
                        <td>
                          <select
                            aria-label={`${item.label} のステータス`}
                            value={item.status}
                            onChange={(e) =>
                              void handleStatusChange(
                                item.id,
                                e.target.value as UtmLinkStatus,
                              )
                            }
                            className="h-8 rounded-md border border-[var(--nb-border-strong)] bg-[var(--nb-bg)] px-2 text-xs text-[var(--nb-text)]"
                          >
                            {(
                              Object.keys(UTM_STATUS_LABELS) as UtmLinkStatus[]
                            ).map((st) => (
                              <option key={st} value={st}>
                                {UTM_STATUS_LABELS[st]}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="col-span-2 text-right">
                          <div className="flex items-center justify-end gap-1 whitespace-nowrap">
                            <button type="button" onClick={() => void copyText(url, item.id)}
                              className="h-10 flex-1 rounded-lg bg-[var(--nb-text)] px-2 text-xs font-semibold text-[var(--nb-bg)] hover:opacity-80 lg:h-9 lg:flex-none lg:px-4">
                              {copiedKey === item.id ? "コピー済み" : "URLコピー"}
                            </button>
                            <button type="button" className={OUTLINE_BUTTON} onClick={() => handleDuplicate(item)}>複製</button>
                            <button
                              type="button"
                              onClick={() => handleEdit(item)}
                              className={`${GHOST_BASE} h-8 px-2 text-xs`}
                            >
                              編集
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDelete(item)}
                              className={`${GHOST_BASE} h-8 px-2 text-xs hover:text-[var(--nb-down)]`}
                            >
                              削除
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          {webLinks.length === 0 && !loading && (
            <button type="button" className={OUTLINE_BUTTON} disabled={saving} onClick={() => void handleSeedStarters()}>サンプル6件を追加</button>
          )}
        </Section>
      </div>

      <ThemeToggle theme={theme} onToggle={toggleTheme} variant="wide" />
    </main>
  );
}
