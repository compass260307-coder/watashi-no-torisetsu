import Link from "next/link";
import { notFound } from "next/navigation";
import { BigDataReport } from "@/components/result/BigDataReport";
import { buildBigDataReport } from "@/lib/bigdata-report";
import { normalizeProfileAgeGroup } from "@/lib/diagnosis-profile";
import { DEMOGRAPHICS_AGES } from "@/lib/internal-numbers-demographics";
import { thirtyTwoEssence, type ThirtyTwoTypeId } from "@/lib/thirty-two-types";
import profiles from "@/lib/bigdata-report-samples.json";

type SampleType = keyof typeof profiles & ThirtyTwoTypeId;
const samples = Object.keys(profiles) as SampleType[];

export default async function BigDataReportPreviewPage({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production") notFound();
  const params = await searchParams;
  const type = samples.find((sample) => sample === params.type) ?? samples[0];
  const age = normalizeProfileAgeGroup(params.age) ?? "";
  const gender = params.gender === "female" || params.gender === "male" ? params.gender : "";
  const selected = { type, age, gender };
  const report = buildBigDataReport(profiles[type], { ageGroup: age, gender });

  function links(param: keyof typeof selected, title: string, options: { key: string; label: string }[]) {
    return (
      <nav aria-label={title} className="flex flex-wrap items-baseline gap-1.5">
        <span className="mr-1 text-[13px] font-bold">{title}</span>
        {options.map(({ key, label }) => {
          const query = new URLSearchParams(selected);
          if (key) query.set(param, key);
          else query.delete(param);
          const active = key === selected[param];
          return (
            <Link key={key} href={`?${query}`} scroll={false} aria-current={active ? "true" : undefined}
              className={`rounded-full border border-[#2E2E5C] px-2.5 py-1 text-[13px] font-bold ${active ? "bg-[#2E2E5C] text-white" : "bg-white"}`}>
              {label}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <main className="min-h-screen bg-[#F9F9FC] text-[#2E2E5C]">
      <div className="mx-auto max-w-[420px] px-4 py-8 md:max-w-[760px]">
        <header className="mb-8">
          <h1 className="text-[18px] font-black">レポートの見本</h1>
          <div className="mt-4 space-y-2">
            {links("type", "タイプ", samples.map((id) => ({ key: id, label: thirtyTwoEssence(id) })))}
            {links("age", "年代", [{ key: "", label: "指定なし" }, ...DEMOGRAPHICS_AGES.filter(({ key }) => key)])}
            {links("gender", "性別", [{ key: "", label: "指定なし" }, { key: "female", label: "女性" }, { key: "male", label: "男性" }])}
          </div>
        </header>
        {report ? <BigDataReport report={report} /> : <p>データ不足</p>}
      </div>
    </main>
  );
}
