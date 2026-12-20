import type { Metadata } from "next";
import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReportCover } from "@/components/report/ReportCover";
import { ReportPrintButton } from "@/components/report/ReportPrintButton";
import {
  buildEnDeepDiveSections,
  buildEnMoshimoScenes,
  buildEnPartTwo,
  buildEnSelfSections,
  enDetailedProfile,
  enScenarioLines,
} from "@/i18n/en/me";
import { EN_RESULT_AXES, EN_RESULT_TYPES } from "@/i18n/en/result";
import { versionCharacterAssetPath } from "@/lib/character-image";
import { hasSelfReportAccess } from "@/lib/entitlements";
import { cardColorsForGroup, heroColorsForGroup } from "@/lib/hero-colors";
import { isUndiagnosedPlaceholderUser } from "@/lib/placeholder-user";
import { sixteenTypes } from "@/lib/sixteen-types";
import { supabaseAdmin } from "@/lib/supabase-server";
import {
  baseIdOf,
  nAxisOf,
  classifyThirtyTwoType,
  thirtyTwoColor,
  thirtyTwoGroup,
  thirtyTwoImagePath,
  type ThirtyTwoTypeId,
} from "@/lib/thirty-two-types";
import type { BigFiveDimension } from "@/lib/types";
import styles from "@/app/report/[token]/print/page.module.css";
import { selfTraitPercent } from "@/lib/trait-display-percent";

export const metadata: Metadata = {
  title: "My personality report",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ previewType?: string | string[] }>;
};
type Scores = Partial<Record<BigFiveDimension, number>>;
type ChapterSection = { heading: string; body: string; newPage?: boolean };
type Chapter = { title: string; sections: ChapterSection[] };

const CHAPTER_SCENES: Partial<
  Record<number, "normal1" | "normal2" | "love" | "school" | "work">
> = {
  0: "normal1",
  2: "love",
  3: "normal2",
  4: "school",
  5: "work",
  7: "normal2",
};

function join(items: string[]) {
  return items.filter(Boolean).join("\n\n");
}

function contentItems(
  items: { title: string; body: string }[] | null | undefined,
) {
  return (items ?? []).map((item) => `${item.title}: ${item.body}`);
}

function ScoreRows({ scores }: { scores: Scores }) {
  return (
    <div className={styles.scoreList}>
      {EN_RESULT_AXES.map((axis) => {
        const value = selfTraitPercent(scores, axis.dim);
        return (
          <div className={styles.scoreRow} key={axis.dim}>
            <div className={styles.scoreCopy}>
              <div>
                <span className={styles.scoreKey}>{axis.dim}</span>
                <strong>{axis.title}</strong>
              </div>
              <span>
                {value >= 50 ? axis.highDescription : axis.lowDescription}
              </span>
            </div>
            <div className={styles.scoreTrack} aria-hidden="true">
              <span style={{ width: `${value}%`, background: axis.color }} />
            </div>
            <p>{value}%</p>
          </div>
        );
      })}
    </div>
  );
}

export default async function EnglishReportPrintPage({
  params,
  searchParams,
}: Props) {
  const { token } = await params;
  const query = await searchParams;
  const rawPreview =
    typeof query.previewType === "string" ? query.previewType : "";
  const previewType =
    process.env.NODE_ENV !== "production" &&
    Object.hasOwn(EN_RESULT_TYPES, rawPreview)
      ? (rawPreview as ThirtyTwoTypeId)
      : null;
  const { data: storedUser } = previewType
    ? { data: null }
    : await supabaseAdmin
        .from("users")
        .select("id, display_name, scores, diagnosis_completed_at")
        .eq("owner_token", token)
        .maybeSingle();
  if (
    !previewType &&
    (!storedUser ||
      isUndiagnosedPlaceholderUser(storedUser) ||
      !(await hasSelfReportAccess(storedUser.id)))
  ) {
    notFound();
  }

  const previewCode = previewType ? sixteenTypes[baseIdOf(previewType)].code : "";
  const value = (axis: string) => previewCode.includes(axis + "＋") ? 8 : 2;
  const data = previewType
    ? {
        display_name: "Preview",
        scores: {
          O: value("O"), C: value("C"), E: value("E"), A: value("A"),
          N: nAxisOf(previewType) === "N" ? 8 : 2,
        },
      }
    : storedUser;
  if (!data) notFound();

  const scores = (data.scores ?? {}) as Scores;
  const typeId = previewType ?? classifyThirtyTwoType(scores);
  const type = EN_RESULT_TYPES[typeId];
  const profile = enDetailedProfile(typeId);
  const scenarios = enScenarioLines(scores);
  const selfSections = buildEnSelfSections(typeId, scores);
  const deepDive = buildEnDeepDiveSections(typeId, scores, true);
  const partTwo = buildEnPartTwo(typeId, scores, true);
  const moments = buildEnMoshimoScenes(scores, true);
  const loveBlocks =
    deepDive.find((section) => section.key === "love")?.blocks ?? [];
  const careerBlocks =
    deepDive.find((section) => section.key === "career")?.blocks ?? [];
  const family =
    (partTwo.relations ?? []).find((item) => item.relation === "With family")
      ?.body ?? profile.connection;
  const familyCaution =
    (partTwo.sceneCautions ?? []).find((item) => item.scene === "With family")
      ?.body ?? profile.temperamentGrowth;
  const parenting = [
    `If you’re a parent or another adult a child relies on, you may recognize some familiar ways of showing you care. ${family}`,
    (scores.A ?? 5) >= 5
      ? "You may pick up on a child’s frustration early and want to help right away. Sometimes it helps to stay close and give them a chance to try again on their own."
      : "You may give children room to learn from experience. Even when the next step seems obvious to you, a few words of encouragement can help a child feel supported.",
    (scores.C ?? 5) >= 5
      ? "Keeping promises and following familiar routines can help children know what to expect. Leave some room for play and for days when plans need to change."
      : "You may find it easy to adapt to a child’s changing interests. A few familiar routines, like a bedtime story, can give an otherwise flexible day a reassuring rhythm.",
    familyCaution,
  ];

  const chapters: Chapter[] = [
    {
      title: "Introduction",
      sections: [
        { heading: "Your personality at a glance", body: selfSections[0].body },
        {
          heading: "Your temperament",
          body: join([
            profile.temperamentCore,
            ...EN_RESULT_AXES.map((axis) =>
              (scores[axis.dim] ?? 5) >= 5
                ? axis.highDescription
                : axis.lowDescription,
            ),
          ]),
        },
      ],
    },
    {
      title: "Strengths and potential blind spots",
      sections: [
        {
          heading: "Your signature strengths",
          body: join(contentItems(partTwo.weapons?.slice(0, 3))),
        },
        {
          heading: "Putting your strengths to work",
          newPage: true,
          body: join([
            profile.temperamentStrength,
            ...contentItems(partTwo.weapons?.slice(3)),
          ]),
        },
        {
          heading: "Patterns to watch",
          body: join(contentItems(partTwo.dislikable?.slice(0, 2))),
        },
      ],
    },
    {
      title: "Love and romance",
      sections: [
        {
          heading: "How you tend to love",
          body: loveBlocks[0]?.body ?? profile.love,
        },
        {
          heading: "What helps you feel close",
          body: loveBlocks[1]?.body ?? profile.connection,
        },
        {
          heading: "Rebuilding trust",
          newPage: true,
          body: loveBlocks[2]?.body ?? profile.temperamentGrowth,
        },
        {
          heading: "What to watch for in a relationship",
          body: join([
            partTwo.relations?.find((item) => item.relation === "With a partner")?.body ?? profile.caution,
            ...(partTwo.sceneCautions ?? [])
              .filter((item) => item.scene === "With a partner")
              .map((item) => item.body),
          ]),
        },
      ],
    },
    {
      title: "Friendship",
      sections: [
        {
          heading: "The connections you build",
          body: profile.connection,
        },
        {
          heading: "How you spend time with friends",
          body: join(
            (partTwo.relations ?? [])
              .filter((item) => item.relation === "With friends")
              .map((item) => item.body),
          ),
        },
        {
          heading: "What friends may value in you",
          body: profile.strength,
        },
        {
          heading: "When friendships get complicated",
          body: join(
            (partTwo.sceneCautions ?? [])
              .filter((item) => item.scene === "With friends")
              .map((item) => item.body),
          ),
        },
      ],
    },
    {
      title: "Parenting",
      sections: [
        {
          heading: "How you support a child",
          body: join(parenting.slice(0, 2)),
        },
        {
          heading: "Structure, freedom, and growth",
          body: join(parenting.slice(2)),
        },
      ],
    },
    {
      title: "Career path",
      sections: [
        {
          heading: "Work and purpose",
          body: careerBlocks[0]?.body ?? profile.core,
        },
        {
          heading: "The environment where you thrive",
          body: careerBlocks[1]?.body ?? profile.temperamentStrength,
        },
        {
          heading: "How you contribute",
          newPage: true,
          body: careerBlocks[2]?.body ?? profile.strength,
        },
        {
          heading: "Where you could grow",
          body: "Think about a task you’ve been putting off. Would it help to see an example, set aside an hour, or ask someone to work through the first step with you?",
        },
      ],
    },
    {
      title: "Workplace patterns",
      sections: [
        {
          heading: "Relationships at work",
          body: join(
            (partTwo.relations ?? [])
              .filter((item) => item.relation === "At work")
              .map((item) => item.body),
          ),
        },
        {
          heading: "Pressure points",
          body: join(
            (partTwo.sceneCautions ?? [])
              .filter((item) => item.scene === "In your career")
              .map((item) => item.body),
          ),
        },
        {
          heading: "Patterns that can get in your way",
          newPage: true,
          body: join(contentItems(partTwo.dislikable?.slice(2))),
        },
        {
          heading: "A habit worth exploring",
          body: profile.temperamentGrowth,
        },
        {
          heading: "What to try next",
          body: "Pick one meeting this week. Afterward, ask a colleague, “What did I do that helped, and what would you like me to do differently next time?” Choose one suggestion to try at the next meeting.",
        },
      ],
    },
    {
      title: "Summary",
      sections: [
        {
          heading: "What to remember and what to try",
          body: join([
            ...scenarios,
            selfSections[1].body,
            selfSections[2].body,
          ]),
        },
        {
          heading: "How you might react in everyday situations",
          newPage: true,
          body: join(moments.map((item) => `${item.title}: ${item.body}`)),
        },
      ],
    },
  ];

  const color = thirtyTwoColor(typeId);
  const group = thirtyTwoGroup(typeId);
  const { heroBg: coverBackground, codeTint: coverAccent } =
    heroColorsForGroup(group);
  const { panelBg: coverSoft } = cardColorsForGroup(group);
  const imagePath = thirtyTwoImagePath(typeId);
  const cutImagePath = versionCharacterAssetPath(
    imagePath.replace("/characters/v3/", "/characters/cut/"),
  );
  const reportStyle = {
    "--report-accent": color,
    "--report-accent-soft": `${color}2B`,
    "--report-accent-wash": `${color}12`,
    "--cover-background": coverBackground,
    "--cover-accent": coverAccent,
    "--cover-accent-soft": `${coverAccent}38`,
    "--cover-soft": coverSoft,
  } as CSSProperties;
  const reader = data.display_name?.trim() || "you";

  return (
    <main className={styles.reportRoot} style={reportStyle} lang="en">
      <div className={styles.screenToolbar}>
        <p>Personality report preview</p>
        <ReportPrintButton locale="en" />
      </div>

      <article className={styles.reportDocument}>
        <ReportCover
          locale="en"
          profileLabel="PERSONALITY PROFILE"
          imageSrc={cutImagePath}
          imageAlt={type.essence}
          characterName={type.essence}
          title={type.essence}
          subtitle="Personality profile"
          quote={`“${type.oneLiner}”`}
          readerLabel={reader === "you" ? "Your report" : `${reader}’s report`}
          reportLabel="SELF-DISCOVERY REPORT"
          coverTitle="My Personality Manual"
          storyTitle={`${type.essence}'s Story`}
          fullBleed
        />

        <section className={styles.overviewPage}>
          <p className={styles.pageEyebrow}>YOUR PROFILE</p>
          <h2 className={styles.overviewTitle}>How to read this report</h2>
          <p className={styles.leadText}>
            Your scores on five personality traits point to one of 32 types, <strong>{type.essence}</strong>. Every trait has its strengths and trade-offs. As you read, think about which descriptions fit your life today and which depend on the people you’re with.
          </p>
          <div className={styles.profileStatement}>
            <p>The core of the {type.essence} pattern</p>
            <strong>{type.oneLiner}</strong>
          </div>
          <div className={styles.scoreSection}>
            <div className={styles.sectionHeadingRow}>
              <h3>Your five dimensions</h3>
              <span>Self-assessment score out of 100</span>
            </div>
            <ScoreRows scores={scores} />
          </div>
          <nav className={styles.contents} aria-label="Contents">
            <p className={styles.contentsLabel}>CONTENTS</p>
            <ol>
              {chapters.map((chapter, index) => (
                <li key={chapter.title}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <span>{chapter.title}</span>
                </li>
              ))}
            </ol>
          </nav>
        </section>

        {chapters.map((chapter, index) => {
          const sceneVariant = CHAPTER_SCENES[index];
          const scenePath = sceneVariant
            ? versionCharacterAssetPath(
                `/characters/scenes/${group}_${sceneVariant}.webp`,
              )
            : null;
          return (
            <section
              className={styles.chapter}
              key={chapter.title}
            >
              <header className={styles.chapterHeader}>
                <p className={styles.chapterNumber}>
                  CHAPTER {String(index + 1).padStart(2, "0")}
                </p>
                <h2>{chapter.title}</h2>
                <span className={styles.chapterRule} aria-hidden="true" />
              </header>
              {scenePath ? (
                <figure className={styles.sceneFigure}>
                  <Image
                    src={scenePath}
                    alt=""
                    width={1500}
                    height={850}
                    className={styles.sceneImage}
                    loading="eager"
                    sizes="680px"
                  />
                </figure>
              ) : null}
              <div className={styles.chapterBody}>
                {chapter.sections.map((section, sectionIndex) => (
                  <div
                    className={`${styles.sectionBlock} ${
                      sectionIndex === 0 ? styles.firstSection : ""
                    }`}
                    data-new-page={section.newPage}
                    key={section.heading}
                  >
                    <h3>{section.heading}</h3>
                    {section.body
                      .split("\n\n")
                      .map((paragraph, paragraphIndex) => (
                        <p
                          className={styles.bodyParagraph}
                          key={paragraphIndex}
                        >
                          {paragraph}
                        </p>
                      ))}
                  </div>
                ))}
              </div>
            </section>
          );
        })}

        <footer className={styles.endPage} data-self-report-end="ready">
          <p className={styles.pageEyebrow}>KEEP THIS CLOSE</p>
          <h2>Come back when life changes.</h2>
          <p>
            A description that feels familiar at work might surprise you at home. Try reading this report again after a change in your life and see which parts stand out.
          </p>
          <div className={styles.endMark}>MY PERSONALITY MANUAL</div>
          <Link
            className={styles.backLink}
            href={`/en/me/${encodeURIComponent(previewType ? "preview" : token)}`}
          >
            View my complete result
          </Link>
        </footer>
      </article>
      <style>{`@media print {
        .${styles.overviewPage}, .${styles.chapter}, .${styles.endPage} {
          min-height: auto;
          padding: 14mm 19mm;
          box-decoration-break: clone;
        }
        .${styles.profileStatement} { margin: 5mm 0; padding: 4mm; }
        .${styles.scoreList} { gap: 2mm; }
        .${styles.scoreCopy} {
          display: grid;
          grid-template-columns: 45mm 1fr;
          gap: 4mm;
          font-size: 13px;
          line-height: 1.5;
        }
        .${styles.endMark} { padding: 8mm; text-wrap: balance; }
        .${styles.contents} { margin-top: 5mm; padding: 4mm; break-inside: avoid; }
        .${styles.sectionBlock}[data-new-page] { break-before: page; }
        .${styles.chapterHeader} { margin-bottom: 6mm; }
        .${styles.sceneFigure} { height: 52mm; margin-bottom: 6mm; }
        .${styles.sceneImage} { height: 52mm !important; max-height: 52mm !important; }
        .${styles.sectionBlock} { margin-bottom: 7mm; }
        .${styles.sectionBlock} h3 { margin-bottom: 3mm; font-size: 16px; line-height: 1.45; }
        .${styles.bodyParagraph} { margin-bottom: 3mm; font-size: 12px; line-height: 1.7; }
      }`}</style>
    </main>
  );
}
