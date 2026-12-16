"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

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
  type UtmChannelCategory,
  type UtmLinkInput,
  type UtmLinkRecord,
  type UtmLinkStatus,
  type UtmLinkType,
} from "@/lib/internal-utm";

const LOCAL_FALLBACK_KEY = "wt_internal_utm_links_v1";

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

function channelBadgeStyle(category: UtmChannelCategory): string {
  if (category === "paid") {
    return "border-[var(--nb-accent)]/40 bg-[var(--nb-accent)]/10 text-[var(--nb-accent)]";
  }
  if (category === "organic") {
    return "border-[var(--nb-up)]/40 bg-[var(--nb-up)]/10 text-[var(--nb-up)]";
  }
  return "border-[var(--nb-down)]/40 bg-[var(--nb-down)]/10 text-[var(--nb-down)]";
}

export function NumbersUtmManager() {
  const { theme, toggleTheme } = useNumbersTheme();
  const [links, setLinks] = useState<UtmLinkRecord[]>([]);
  const [dbReady, setDbReady] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);

  const [form, setForm] = useState<UtmLinkInput>(EMPTY_FORM);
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
  }, [fetchUtmData]);

  useEffect(() => {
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
  }, [fetchUtmData]);

  const previewUrl = useMemo(() => buildUtmUrl(form), [form]);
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
      links.find(
        (item) =>
          item.id !== editingId &&
          item.utmSource.toLowerCase() === s &&
          item.utmMedium.toLowerCase() === m &&
          item.utmCampaign.toLowerCase() === c &&
          (item.utmContent ?? "").toLowerCase() === ct,
      ) ?? null
    );
  }, [form, links, editingId]);

  const filteredLinks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return links.filter((item) => {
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
  }, [links, searchQuery, channelFilter, statusFilter]);

  const summaryCounts = useMemo(() => {
    let paid = 0;
    let organic = 0;
    let unknown = 0;
    for (const item of links) {
      if (item.status !== "active") continue;
      const cat = classifyUtmMedium(item.utmMedium);
      if (cat === "paid") paid += 1;
      else if (cat === "organic") organic += 1;
      else unknown += 1;
    }
    return { activeTotal: paid + organic + unknown, paid, organic, unknown };
  }, [links]);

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
      linkType: form.linkType,
      basePath: normalizeUtmBasePath(form.basePath),
      liffId: form.linkType === "line" ? form.liffId?.trim() || null : null,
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
      linkType: item.linkType,
      basePath: item.basePath,
      liffId: item.liffId ?? "",
      utmSource: item.utmSource,
      utmMedium: item.utmMedium,
      utmCampaign: item.utmCampaign,
      utmContent: item.utmContent ?? "",
      note: item.note ?? "",
      status: item.status,
    });
    setNoticeMsg(null);
    setErrorMsg(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDuplicate = (item: UtmLinkRecord) => {
    setEditingId(null);
    setForm({
      label: `${item.label}（コピー）`,
      linkType: item.linkType,
      basePath: item.basePath,
      liffId: item.liffId ?? "",
      utmSource: item.utmSource,
      utmMedium: item.utmMedium,
      utmCampaign: `${item.utmCampaign}_copy`,
      utmContent: item.utmContent ?? "",
      note: item.note ?? "",
      status: "active",
    });
    setNoticeMsg("入力欄に複製しました。キャンペーン名等を調整して保存してください。");
    window.scrollTo({ top: 0, behavior: "smooth" });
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

      <div className={`mx-auto max-w-[1440px] space-y-10 pt-8 ${NUMBERS_GUTTER}`}>
        {!dbReady && (
          <div className="rounded-xl border border-[var(--nb-border-strong)] bg-[var(--nb-surface-2)] px-4 py-3 text-xs leading-relaxed text-[var(--nb-text-2)]">
            DB テーブル（<code className="font-mono">internal_utm_links</code>
            ）がまだ適用されていないため、現在はブラウザ内の一時保存モードで動作しています。マイグレーション適用後は自動でチーム共有保存に切り替わります。
          </div>
        )}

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

        {/* 上段：UTM リンク作成・編集 */}
        <Section
          title={editingId ? "UTMリンクを編集" : "UTMリンクを作成"}
          hint="utm_medium を広告系（paid_social 等）か自然流入系（organic_social 等）に揃えると、数値画面で広告と自然流入が正確に分離されます。"
          action={
            editingId ? (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm(EMPTY_FORM);
                }}
                className={OUTLINE_BUTTON}
              >
                編集をキャンセル
              </button>
            ) : undefined
          }
        >
          <form onSubmit={handleSubmit} className="mt-5 space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div className="lg:col-span-2">
                <label htmlFor="utm-label" className={LABEL_CLASS}>
                  用途・管理名 <span className="text-[var(--nb-down)]">*</span>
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

              <div>
                <span className={LABEL_CLASS}>リンク種別</span>
                <Segmented<UtmLinkType>
                  label="リンク種別"
                  value={form.linkType}
                  options={[
                    { value: "web", label: "Web URL" },
                    { value: "line", label: "LINE LIFF" },
                  ]}
                  onChange={(linkType) => setForm({ ...form, linkType })}
                />
              </div>

              <div>
                <label htmlFor="utm-base-path" className={LABEL_CLASS}>
                  着地先パス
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

            {form.linkType === "line" && (
              <div className="max-w-md">
                <label htmlFor="utm-liff-id" className={LABEL_CLASS}>
                  LIFF ID（任意・未入力時はプレースホルダ出力）
                </label>
                <input
                  id="utm-liff-id"
                  type="text"
                  value={form.liffId ?? ""}
                  onChange={(e) => setForm({ ...form, liffId: e.target.value })}
                  placeholder="例: 2000000000-xxxxxxxx"
                  className={INPUT_CLASS}
                />
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="utm-source" className={LABEL_CLASS}>
                  媒体 (utm_source) <span className="text-[var(--nb-down)]">*</span>
                </label>
                <input
                  id="utm-source"
                  type="text"
                  required
                  list="utm-source-presets"
                  value={form.utmSource}
                  onChange={(e) => setForm({ ...form, utmSource: e.target.value })}
                  placeholder="x / tiktok / instagram / meta"
                  className={INPUT_CLASS}
                />
                <datalist id="utm-source-presets">
                  {UTM_SOURCE_PRESETS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </datalist>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {["x", "tiktok", "instagram", "meta", "line"].map((src) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setForm({ ...form, utmSource: src })}
                      className={`rounded-md border px-2 py-0.5 text-[11px] transition-colors ${
                        form.utmSource === src
                          ? "border-[var(--nb-text)] bg-[var(--nb-surface-2)] font-semibold text-[var(--nb-text)]"
                          : "border-[var(--nb-border)] text-[var(--nb-text-3)] hover:text-[var(--nb-text)]"
                      }`}
                    >
                      {src}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="utm-medium" className={LABEL_CLASS}>
                  種別 (utm_medium) <span className="text-[var(--nb-down)]">*</span>
                  <span
                    className={`ml-auto rounded border px-1.5 py-0.5 text-[10px] font-semibold ${channelBadgeStyle(previewChannel)}`}
                  >
                    {UTM_CHANNEL_LABELS[previewChannel]}
                  </span>
                </label>
                <input
                  id="utm-medium"
                  type="text"
                  required
                  list="utm-medium-presets"
                  value={form.utmMedium}
                  onChange={(e) => setForm({ ...form, utmMedium: e.target.value })}
                  placeholder="paid_social / organic_social"
                  className={INPUT_CLASS}
                />
                <datalist id="utm-medium-presets">
                  {UTM_MEDIUM_PRESETS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </datalist>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {["paid_social", "paid_video", "organic_social", "organic_video", "organic_referral"].map(
                    (med) => (
                      <button
                        key={med}
                        type="button"
                        onClick={() => setForm({ ...form, utmMedium: med })}
                        className={`rounded-md border px-2 py-0.5 text-[11px] transition-colors ${
                          form.utmMedium === med
                            ? "border-[var(--nb-text)] bg-[var(--nb-surface-2)] font-semibold text-[var(--nb-text)]"
                            : "border-[var(--nb-border)] text-[var(--nb-text-3)] hover:text-[var(--nb-text)]"
                        }`}
                      >
                        {med}
                      </button>
                    ),
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="utm-campaign" className={LABEL_CLASS}>
                  キャンペーン (utm_campaign){" "}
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
                  placeholder="例: 202602_x_32types_a"
                  className={INPUT_CLASS}
                />
              </div>

              <div>
                <label htmlFor="utm-content" className={LABEL_CLASS}>
                  CR識別 (utm_content・任意)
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
                />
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
                {previewChannel === "unknown" && (
                  <span className="text-xs font-semibold text-[var(--nb-down)]">
                    この utm_medium は集計上「不明」になります。paid_social / organic_social 等の定義済み値を推奨します。
                  </span>
                )}
                {duplicateHit && (
                  <span className="text-xs font-semibold text-[var(--nb-down)]">
                    同じ UTM パラメータのリンクが既に登録されています（{duplicateHit.label}）
                  </span>
                )}
              </div>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
                <code className="min-w-0 flex-1 break-all rounded-lg border border-[var(--nb-border)] bg-[var(--nb-bg)] px-3 py-2 font-mono text-xs text-[var(--nb-text)]">
                  {previewUrl || "utm_source を入力するとURLが表示されます"}
                </code>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={!previewUrl}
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
            </div>
          </form>
        </Section>

        {/* 下段：登録済み UTM 管理表 */}
        <Section
          title="登録済み UTM 一覧"
          plain
          note={`${filteredLinks.length} / ${links.length} 件表示`}
          action={
            links.length === 0 && !loading ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSeedStarters()}
                className={OUTLINE_BUTTON}
              >
                スターター6件を一括追加
              </button>
            ) : undefined
          }
        >
          <div className="mt-4 flex flex-wrap items-center gap-3 pb-4">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="用途・媒体・キャンペーン・メモで検索..."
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
          </div>

          <div className="overflow-x-auto border-t border-[var(--nb-border)]">
            <table className="w-full min-w-[920px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[var(--nb-border)] text-xs font-semibold text-[var(--nb-text-3)]">
                  <th className="py-3 pr-4">用途・管理名</th>
                  <th className="py-3 pr-4">分類</th>
                  <th className="py-3 pr-4">source / medium</th>
                  <th className="py-3 pr-4">campaign / content</th>
                  <th className="py-3 pr-4">生成URL</th>
                  <th className="py-3 pr-4">状態</th>
                  <th className="py-3 text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--nb-border)]">
                {loading ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-10 text-center text-sm text-[var(--nb-text-3)]"
                    >
                      読み込み中...
                    </td>
                  </tr>
                ) : filteredLinks.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-10 text-center text-sm text-[var(--nb-text-3)]"
                    >
                      {links.length === 0
                        ? "まだ UTM リンクが登録されていません。上のフォームから作成するか、「スターター6件を一括追加」を押してください。"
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
                        className="align-top transition-colors hover:bg-[var(--nb-surface-2)]/60"
                      >
                        <td className="py-3.5 pr-4">
                          <div className="font-semibold text-[var(--nb-text)]">
                            {item.label}
                          </div>
                          {item.note && (
                            <div className="mt-0.5 text-xs text-[var(--nb-text-3)]">
                              {item.note}
                            </div>
                          )}
                          <div className="mt-1 text-[11px] text-[var(--nb-text-3)]">
                            {item.linkType.toUpperCase()} · {item.basePath}
                          </div>
                        </td>
                        <td className="py-3.5 pr-4">
                          <span
                            className={`inline-block whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-semibold ${channelBadgeStyle(category)}`}
                          >
                            {UTM_CHANNEL_LABELS[category]}
                          </span>
                        </td>
                        <td className="py-3.5 pr-4 font-mono text-xs">
                          <div className="font-semibold text-[var(--nb-text)]">
                            {item.utmSource}
                          </div>
                          <div className="mt-0.5 text-[var(--nb-text-2)]">
                            {item.utmMedium}
                          </div>
                        </td>
                        <td className="py-3.5 pr-4 font-mono text-xs">
                          <div className="text-[var(--nb-text)]">
                            {item.utmCampaign}
                          </div>
                          {item.utmContent && (
                            <div className="mt-0.5 text-[var(--nb-text-3)]">
                              {item.utmContent}
                            </div>
                          )}
                        </td>
                        <td className="max-w-[300px] py-3.5 pr-4">
                          <div className="flex items-center gap-1.5">
                            <code
                              title={url}
                              className="block truncate rounded border border-[var(--nb-border)] bg-[var(--nb-surface-2)] px-2 py-1 font-mono text-[11px] text-[var(--nb-text-2)]"
                            >
                              {url}
                            </code>
                            <button
                              type="button"
                              onClick={() => void copyText(url, item.id)}
                              className="shrink-0 rounded-md border border-[var(--nb-border-strong)] px-2 py-1 text-xs font-semibold text-[var(--nb-text)] transition-colors hover:bg-[var(--nb-surface-2)]"
                            >
                              {copiedKey === item.id ? "済" : "コピー"}
                            </button>
                          </div>
                        </td>
                        <td className="py-3.5 pr-4">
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
                        <td className="py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleEdit(item)}
                              className={`${GHOST_BASE} h-8 px-2 text-xs`}
                            >
                              編集
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDuplicate(item)}
                              className={`${GHOST_BASE} h-8 px-2 text-xs`}
                            >
                              複製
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
        </Section>
      </div>

      <ThemeToggle theme={theme} onToggle={toggleTheme} variant="wide" />
    </main>
  );
}
