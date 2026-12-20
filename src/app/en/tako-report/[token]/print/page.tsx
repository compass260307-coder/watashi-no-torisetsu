import type { CSSProperties, ReactNode } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ReportCover } from "@/components/report/ReportCover";
import { ReportPrintButton } from "@/components/report/ReportPrintButton";
import {
  buildEnDeepDiveSections,
  buildEnPartTwo,
  buildEnSelfSections,
  enDetailedProfile,
} from "@/i18n/en/me";
import { EN_RESULT_AXES, EN_RESULT_TYPES } from "@/i18n/en/result";
import { localizedCharacterImage, versionCharacterAssetPath } from "@/lib/character-image";
import { hasTakoAccess } from "@/lib/entitlements";
import { enFriendInsights } from "@/lib/en-friend-insights";
import { cardColorsForGroup, heroColorsForGroup } from "@/lib/hero-colors";
import { loadOwnerReportData } from "@/lib/owner-report-data";
import { friendReportData, type FriendReportData } from "@/lib/friend-report-data";
import { friendReportStoryImagePath } from "@/lib/report-story-images";
import { mockTakoData } from "@/lib/tako-mock";
import {
  classifyThirtyTwoType,
  thirtyTwoColor,
  thirtyTwoGroup,
  thirtyTwoImagePath,
  type ThirtyTwoTypeId,
} from "@/lib/thirty-two-types";
import type { BigFiveDimension } from "@/lib/types";
import styles from "@/app/tako-report/[token]/print/page.module.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "How Your Friends See You",
  robots: { index: false, follow: false },
};

type Props = {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ previewType?: string | string[]; friends?: string | string[] }>;
};
type Scores = Partial<Record<BigFiveDimension, number>>;
type Item = { title: string; body: string };

const axes = EN_RESULT_AXES;
const score = (scores: Scores, dim: BigFiveDimension) =>
  Math.max(0, Math.min(100, Math.round((scores[dim] ?? 5) * 10)));
const paras = (body: string) => body.split("\n\n").filter(Boolean);
const scene = (type: ThirtyTwoTypeId, kind: "normal1" | "normal2" | "love") =>
  versionCharacterAssetPath(
    `/characters/scenes/${thirtyTwoGroup(type)}_${kind}.webp`,
  );

function Paragraphs({ paragraphs }: { paragraphs: string[] }) {
  return (
    <>
      {paragraphs.map((paragraph, index) => (
        <p className={styles.bodyParagraph} key={index}>
          {paragraph}
        </p>
      ))}
    </>
  );
}

function ChapterHeader({
  number,
  eyebrow,
  title,
}: {
  number: number;
  eyebrow: string;
  title: ReactNode;
}) {
  return (
    <header className={styles.chapterHeader}>
      <p className={styles.chapterNumber}>
        CHAPTER {String(number).padStart(2, "0")} / {eyebrow}
      </p>
      <h2>{title}</h2>
      <span className={styles.chapterRule} aria-hidden="true" />
    </header>
  );
}

function InsightList({
  items,
  tone = "positive",
}: {
  items: Item[];
  tone?: "positive" | "caution" | "love";
}) {
  return (
    <ul className={`${styles.insightList} ${styles[`insightList_${tone}`]}`}>
      {items.map((item, index) => (
        <li key={`${index}-${item.title}`}>
          <h4>
            <span aria-hidden="true" />
            {item.title}
          </h4>
          <p>{item.body}</p>
        </li>
      ))}
    </ul>
  );
}

function ScoreRows({ self, other, single }: { self: Scores; other: Scores; single: boolean }) {
  return (
    <div className={styles.scoreList}>
      {axes.map((axis) => {
        const friendPercent = score(other, axis.dim);
        const selfPercent = score(self, axis.dim);
        return (
          <div className={styles.scoreRow} key={axis.dim}>
            <div className={styles.scoreCopy}>
              <div>
                <span className={styles.scoreKey}>{axis.dim}</span>
                <strong>{axis.title}</strong>
              </div>
              <span>
                {friendPercent >= 50
                  ? axis.highDescription
                  : axis.lowDescription}
              </span>
            </div>
            <div className={styles.comparisonTrack} aria-hidden="true">
              <span
                className={styles.friendBar}
                style={{ width: `${friendPercent}%` }}
              />
              <span
                className={styles.selfMarker}
                style={{ left: `calc(${selfPercent}% - 3px)` }}
              />
            </div>
            <p>
              {single ? "Your friend" : "Friends’ average"} {friendPercent}% / Self-view {selfPercent}%
            </p>
          </div>
        );
      })}
    </div>
  );
}

function FriendScoreRows({ self, other }: { self: Scores; other: Scores }) {
  return (
    <div className={styles.friendScoreList}>
      {axes.map((axis) => {
        const friendPercent = score(other, axis.dim);
        const selfPercent = score(self, axis.dim);
        return (
          <div className={styles.friendScoreRow} key={axis.dim}>
            <strong>{axis.title}</strong>
            <div className={styles.comparisonTrack} aria-hidden="true">
              <span
                className={styles.friendBar}
                style={{ width: `${friendPercent}%` }}
              />
              <span
                className={styles.selfMarker}
                style={{ left: `calc(${selfPercent}% - 3px)` }}
              />
            </div>
            <span>{friendPercent}%</span>
          </div>
        );
      })}
    </div>
  );
}

function FriendChapter({
  data,
  friend,
  index,
}: {
  data: FriendReportData;
  friend: FriendReportData["friends"][number];
  index: number;
}) {
  const name = friend.label;
  const typeId =
    friend.perceivedType32 ?? classifyThirtyTwoType(friend.perceivedScores);
  const type = EN_RESULT_TYPES[typeId];
  const self = buildEnSelfSections(typeId, friend.perceivedScores);
  const deep = buildEnDeepDiveSections(typeId, friend.perceivedScores, true);
  const part = buildEnPartTwo(typeId, friend.perceivedScores, true);
  const profile = enDetailedProfile(typeId);
  const insights = enFriendInsights(data.selfScores, friend.perceivedScores);
  const love = deep.find((section) => section.key === "love")?.blocks ?? [];
  const [loveOpening, ...loveDetails] = love
    .slice(0, 2)
    .flatMap((block) => paras(block.body))
    .slice(0, 5);
  const attraction: Item[] = (part.weapons ?? []).slice(0, 6);
  const hints: Item[] = [
    { title: "Say what you need", body: profile.connection },
    { title: "How you show you care", body: profile.love },
    ...axes.slice(0, 4).map((axis) => ({
      title: `How ${axis.title.toLowerCase()} shapes your relationships`,
      body:
        score(friend.perceivedScores, axis.dim) >= 50
          ? axis.highDescription
          : axis.lowDescription,
    })),
  ];
  const quirks = paras(self[1].body);
  const { nurture, traps } = insights;
  const imageSrc =
    friend.perceivedImageSrc ??
    versionCharacterAssetPath(thirtyTwoImagePath(typeId));

  return (
    <section className={`${styles.chapter} ${styles.friendChapter}`}>
      <ChapterHeader
        number={index + 2}
        eyebrow={`VOICE ${String(index + 1).padStart(2, "0")}`}
        title={
          <>
            How {name} sees
            <br />
            your personality
          </>
        }
      />

      <div className={styles.friendHero}>
        <Image
          src={localizedCharacterImage(imageSrc, "en")}
          alt={type.essence}
          width={520}
          height={520}
          className={styles.friendHeroImage}
          loading="eager"
        />
        <div>
          <p>You through {name}&apos;s eyes</p>
          <h3>{type.essence}</h3>
        </div>
      </div>

      <figure className={styles.sceneFigure}>
        <Image
          src={scene(typeId, "normal1")}
          alt=""
          width={1500}
          height={850}
          className={styles.sceneImage}
          loading="eager"
        />
      </figure>

      <div className={styles.sectionBlock}>
        <h3>How this friend sees you</h3>
        <Paragraphs paragraphs={paras(self[0].body)} />
      </div>

      <div className={styles.sectionBlock}>
        <div className={styles.sectionHeadingRow}>
          <h3>How your ratings compare</h3>
          <span>● Friend view　◆ Self-view</span>
        </div>
        <blockquote className={styles.gapQuote}>
          <strong>{insights.headline} {insights.focus.title} — {insights.focus.selfPercent}% in your self-assessment and {insights.focus.otherPercent}% in {name}’s view.</strong>{" "}
          {insights.focus.story}
        </blockquote>
        <FriendScoreRows
          self={data.selfScores}
          other={friend.perceivedScores}
        />
      </div>

      <div className={styles.sectionBlock}>
        <div className="break-inside-avoid">
          <p className={styles.sectionEyebrow}>LOVE &amp; ATTRACTION</p>
          <h3>How you might show care</h3>
          <figure className={styles.sceneFigure}>
            <Image
              src={scene(typeId, "love")}
              alt=""
              width={1500}
              height={850}
              className={styles.sceneImage}
              loading="eager"
            />
          </figure>
          {loveOpening && <p className={styles.bodyParagraph}>{loveOpening}</p>}
        </div>
        <Paragraphs paragraphs={loveDetails} />
        <p className={styles.bodyParagraph}>{insights.love}</p>
        <h4 className={styles.subheading}>Strengths you bring to a relationship</h4>
        <InsightList items={attraction} />
        <h4 className={styles.subheading}>Ideas for your next conversation</h4>
        <InsightList items={hints} tone="love" />
      </div>

      <div className={`${styles.sectionBlock} ${styles.sectionBreak}`}>
        <p className={styles.sectionEyebrow}>BELOVED QUIRKS</p>
        <h3>The habits {name} may notice</h3>
        <Paragraphs paragraphs={quirks.slice(0, 4)} />
      </div>

      <div className={styles.sectionBlock}>
        <p className={styles.sectionEyebrow}>RELATIONSHIP GUIDE</p>
        <h3>Growing your friendship with {name}</h3>
        <figure className={styles.sceneFigure}>
          <Image
            src={scene(typeId, "normal2")}
            alt=""
            width={1500}
            height={850}
            className={styles.sceneImage}
            loading="eager"
          />
        </figure>
        <div className={styles.compatibilityStatement}>
          <span>How closely your ratings match</span>
          <strong>{friend.mutual}%</strong>
          <em>VIEW</em>
        </div>
        <Paragraphs paragraphs={[insights.compatibility, insights.care]} />
        <h4 className={styles.subheading}>Ways to grow closer</h4>
        <InsightList items={nurture} />
        <h4 className={styles.subheading}>Misunderstandings to watch for</h4>
        <InsightList items={traps} tone="caution" />
      </div>
    </section>
  );
}

export default async function EnglishFriendReportPrintPage({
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
  const source = previewType
    ? mockTakoData(previewType, "en", query.friends === "1" ? 1 : 3)
    : await loadOwnerReportData(token);
  if (
    !source ||
    source.friends.length === 0 ||
    (!previewType && !(await hasTakoAccess(source.user.id)))
  ) {
    notFound();
  }

  const data = friendReportData(source, "en");
  const single = data.friends.length === 1;
  const ownerName = data.ownerName?.trim() || "you";
  const avg = data.friendAvgScores;
  if (!avg) notFound();
  const avgTypeId = classifyThirtyTwoType(avg);
  const avgType = EN_RESULT_TYPES[avgTypeId];
  const avgSelf = buildEnSelfSections(avgTypeId, avg);
  const avgPart = buildEnPartTwo(avgTypeId, avg, true);
  const contents = [
    single ? "Your friend’s view" : "The group view",
    ...data.friends.map((friend) => `${friend.label}'s perspective`),
    "Closing words",
  ];
  const color = thirtyTwoColor(avgTypeId);
  const group = thirtyTwoGroup(avgTypeId);
  const { heroBg: coverBackground, codeTint: coverAccent } =
    heroColorsForGroup(group);
  const { panelBg: coverSoft } = cardColorsForGroup(group);
  const reportStyle = {
    "--report-accent": color,
    "--report-accent-soft": `${color}2B`,
    "--report-accent-wash": `${color}12`,
    "--cover-background": coverBackground,
    "--cover-accent": coverAccent,
    "--cover-accent-soft": `${coverAccent}38`,
    "--cover-soft": coverSoft,
  } as CSSProperties;
  const coverImage =
    data.coverImage ??
    data.friends[0].perceivedImageSrc ??
    scene(avgTypeId, "normal1");
  const generatedAt = new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date());
  const groupView = enFriendInsights(data.selfScores, avg);
  const avgAxisCards = [groupView.focus, groupView.comparisons[1], groupView.comparisons[4]];

  return (
    <main className={styles.reportRoot} style={reportStyle} lang="en">
      <div className={styles.screenToolbar}>
        <p>Friend report preview</p>
        <ReportPrintButton locale="en" />
      </div>

      <article className={styles.reportDocument} data-tako-report-document="ready">
        <ReportCover
          locale="en"
          profileLabel="SOCIAL MIRROR REPORT"
          imageSrc={coverImage}
          imageAlt={avgType.essence}
          characterName={avgType.essence}
          title={avgType.essence}
          subtitle={single ? "How your friend sees you" : "How your friends see you"}
          quote={single ? "Based on one friend’s perspective." : `Based on ${data.friends.length} perspectives from friends.`}
          readerLabel={ownerName === "you" ? "Your report" : `${ownerName}’s report`}
          reportLabel="SOCIAL MIRROR REPORT"
          coverTitle={single ? "Through Your Friend’s Eyes" : "Through Your Friends' Eyes"}
          storyTitle={`${avgType.essence}'s Story`}
          storyImageSrc={friendReportStoryImagePath(coverImage) ?? undefined}
          fullBleed
        />

        <section className={styles.overviewPage}>
          <p className={styles.pageEyebrow}>ABOUT THIS REPORT</p>
          <h2 className={styles.overviewTitle}>
            How to read this report
          </h2>
          <p className={styles.leadText}>
            {single
              ? "You know how you felt. Your friend saw what you did. If your ratings differ, think about a time you spent together. What might each of you remember about it?"
              : "You know what you were thinking and feeling. Friends see what you say and do. When your descriptions differ, think about where you spend time together and which parts of your life your friends rarely see."}
          </p>
          <div className={styles.profileStatement}>
            <p>{single ? "Your personality through your friend’s eyes" : "Your personality through your friends’ eyes"}</p>
            <strong>{avgType.essence}</strong>
            <span>
              {data.friends.length}{" "}
              {data.friends.length === 1 ? "perspective" : "perspectives"}
            </span>
          </div>
          <div className={styles.scoreSection}>
            <div className={styles.sectionHeadingRow}>
              <h3>How your ratings compare across five traits</h3>
              <span>● Friend view　◆ Self-view</span>
            </div>
            <ScoreRows self={data.selfScores} other={avg} single={single} />
          </div>
          <nav className={styles.contents} aria-label="Contents">
            <p className={styles.contentsLabel}>CONTENTS</p>
            <ol>
              {contents.map((item, index) => (
                <li key={`${index}-${item}`}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <span>{item}</span>
                </li>
              ))}
            </ol>
          </nav>
        </section>

        <section className={styles.chapter}>
          <ChapterHeader
            number={1}
            eyebrow="SOCIAL MIRROR"
            title={
              <>
                The person your
                <br />
                {single ? "friend sees" : "friends see"}
              </>
            }
          />
          <figure className={styles.sceneFigure}>
            <Image
              src={scene(avgTypeId, "normal1")}
              alt=""
              width={1500}
              height={850}
              className={styles.sceneImage}
              loading="eager"
            />
          </figure>
          <div className={styles.profileStatement}>
            <p>{single ? "What your friend sees in you" : "What your friends see in you"}</p>
            <strong>You appear as {avgType.essence}</strong>
          </div>
          <div className={styles.sectionBlock}>
            <h3>{single ? "A side of you your friend may notice" : "A side of you your friends may notice"}</h3>
            <Paragraphs paragraphs={paras(avgSelf[0].body)} />
          </div>
          <div className={styles.axisInsightGrid}>
            {avgAxisCards.map((axis) => (
              <div className={styles.axisInsightCard} key={axis.key}>
                <p>
                  {axis.direction === "match"
                    ? "Similar views"
                    : axis.direction === "self_lower"
                      ? single ? "Your friend rated you higher" : "Higher in the group view"
                      : "Higher in your self-view"}
                </p>
                <strong>{axis.title}</strong>
                <span>{axis.diffPoints === 0 ? "Same rating" : `${axis.diffPoints} ${axis.diffPoints === 1 ? "point" : "points"} apart`}</span>
              </div>
            ))}
          </div>
          <div className={styles.sectionBlock}>
            <h3>{single ? "How your ratings compare with your friend’s" : "How your self-view compares with the average"}</h3>
            <Paragraphs paragraphs={[
              single
                ? "Pick one trait and ask your friend which moment came to mind when they rated you. What did you notice about that same moment?"
                : "An average can hide differences between friends. Try sharing one of these questions with a friend and asking what comes to mind.",
              ...groupView.comparisons.map((item) =>
                single
                  ? `${item.title} — your rating ${item.selfPercent}%, your friend’s rating ${item.otherPercent}%. ${item.observer}`
                  : `${item.title} — self-rating ${item.selfPercent}%, average ${item.otherPercent}%. ${item.observer}`
              ),
            ]} />
          </div>
          <div className={styles.sectionBlock}>
            <h3>{single ? "Strengths your friend may notice" : "Strengths your friends may notice"}</h3>
            <InsightList items={(avgPart.weapons ?? []).slice(0, 4)} />
          </div>
          <div className={styles.sectionBlock}>
            <p className={styles.sectionEyebrow}>WHAT THEY NOTICE</p>
            <h3>Habits you may overlook</h3>
            <InsightList
              items={(avgPart.dislikable ?? []).slice(0, 4)}
              tone="caution"
            />
          </div>
        </section>

        {data.friends.map((friend, index) => (
          <FriendChapter
            data={data}
            friend={friend}
            index={index}
            key={friend.label}
          />
        ))}

        <footer className={styles.endPage}>
          <p className={styles.pageEyebrow}>KEEP THIS CLOSE</p>
          <h2>When you want a fresh perspective</h2>
          <p>
            A friend may remember a time you made a difficult day easier, even if you barely noticed it yourself. Come back to these stories when you want a reminder of what others see in you.
          </p>
          <div className={styles.endMark}>
            THEIR VIEW OF YOU
            <br />
            IS PART OF YOUR STORY
          </div>
          <p className={styles.generatedAt}>Issued {generatedAt}</p>
          <Link
            className={styles.backLink}
            href={`/en/tako/${encodeURIComponent(previewType ? "preview" : token)}`}
          >
            Back to friend results
          </Link>
        </footer>
      </article>
      <style>{`@media print {
        @page { @bottom-left { content: "ALICE PERSONALITIES"; } }
      }`}</style>
    </main>
  );
}
