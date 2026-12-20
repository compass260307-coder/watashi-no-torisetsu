import { sceneStories, type SceneKey } from "./scene-stories";
import { socialExamples } from "./social-examples";
import { paidInsights } from "./paid-insights";
import { profiles } from "./profiles";
import type { SixteenTypeId } from "@/lib/sixteen-types";
import { baseIdOf, classifyThirtyTwoType, nAxisOf, type ThirtyTwoTypeId } from "@/lib/thirty-two-types";
import type { BigFiveDimension } from "@/lib/types";
import type { SelfSection } from "@/lib/self-result-content";
import type { ResolvedDeepDiveSection } from "@/lib/deep-dive-resolve";
import type { ResolvedPartTwo } from "@/lib/part-two-resolve";
import type { MoshimoScene } from "@/lib/moshimo-resolve";

type BaseProfile = {
  strength: string;
  love: string;
  career: string;
  growth: string;
  caution: string;
  connection: string;
};

const BASE_PROFILES: Record<SixteenTypeId, BaseProfile> = {
  "sparkle-dolphin": {
    strength: "You’re good at helping a group get started. You notice what each person has to offer and show how their contributions fit together.",
    love: "You often show your feelings openly and put real effort into a relationship. It helps when your partner is just as willing to plan a date or start a difficult conversation.",
    career: "You may enjoy leading a project, mentoring a new colleague, or bringing neighbors together. You’re good at turning a promising idea into a plan people can get behind.",
    growth: "Before organizing the next step, ask what everyone wants to accomplish. You may find someone has a better route in mind or would love a turn at leading.",
    caution: "When you spot a good opportunity and know someone who could use a hand, it’s easy to volunteer. Check your calendar before saying yes.",
    connection: "You tend to click with people who appreciate your encouragement, tell you what they really think, and take the initiative themselves.",
  },
  "ambition-lion": {
    strength: "You can pick out the decision that matters most when several things need attention. Once you’ve chosen a direction, you keep the work on track even when it gets difficult.",
    love: "You may feel close to someone who speaks frankly and shares your ambitions. When your partner brings up a worry, give them a chance to tell the whole story before offering a solution.",
    career: "You may enjoy running a business, leading a product team, or negotiating an agreement. It helps to have the authority to make decisions and a way to see how they turn out.",
    growth: "When someone hesitates, ask what’s giving them pause. You may spot a problem with the plan while there’s still time to fix it. People are also more likely to follow through when they’ve had a say.",
    caution: "You may reach a conclusion while others are still weighing the options. Under pressure, a quick answer can leave someone wondering whether you heard their concern.",
    connection: "You tend to enjoy the company of people who know their own minds and can disagree with you without turning the conversation into a contest.",
  },
  "quiet-owl": {
    strength: "You notice details that make life a little easier for someone else, then follow through. You might turn a confusing set of instructions into a guide a newcomer can use on day one.",
    love: "You may take your time opening up. A partner who keeps small promises and enjoys long conversations can help you feel at home.",
    career: "You may enjoy work that gives you time to think and a clear sense of who will benefit. Research, writing, design, counseling, teaching, and planning can all offer that combination.",
    growth: "Share an idea while it’s still taking shape. An early sketch or a paragraph of notes gives someone else a chance to help when it matters most.",
    caution: "You may keep taking on responsibilities without mentioning what’s getting harder. When you seem composed, even people close to you can miss the moment you need support.",
    connection: "You tend to feel at ease with people who keep their word, respect your time alone, and let you open up at your own pace.",
  },
  "seeker-wolf": {
    strength: "You notice when two explanations don’t quite fit together. You’re often willing to keep looking after everyone else has settled on the first plausible answer.",
    love: "In love, you value trust, intellectual respect, and plenty of breathing room. You tend to show devotion through loyalty and practical attention rather than frequent declarations.",
    career: "You may enjoy work that rewards close attention and gives you room to choose your own methods. Research, engineering, investigation, and skilled crafts can all offer that freedom.",
    growth: "Explain why a detail matters to you. A teammate who understands what could go wrong is more likely to appreciate the extra check you’re asking for.",
    caution: "When your work gets interrupted or others seem careless, you may take the whole task back. That protects your concentration for now, but it can leave you working alone on a problem someone could help solve.",
    connection: "You tend to feel comfortable with people who say what they mean and respect a closed door. You can feel close to someone without being available all day.",
  },
  "idea-monkey": {
    strength: "You make it easy for others to try out ideas. You might hear two suggestions that sound unrelated and spot a way to make them work together.",
    love: "A playful partner who shares your curiosity can make an ordinary day interesting. Remembering the plans you’ve already made helps both of you enjoy the next spontaneous adventure.",
    career: "You may enjoy brainstorming a campaign, leading a workshop, or helping a group test a new idea. You often do your best thinking when someone can build on a suggestion right away.",
    growth: "Keep a list of ideas and pick one to finish first. When something more exciting comes along, write it down so you can return to the task at hand.",
    caution: "A new idea can catch your attention just as a project needs its final checks. Agree on who will finish those details before moving on.",
    connection: "You connect best with curious people who enjoy spontaneity but are comfortable naming expectations and returning together to what still needs to be completed.",
  },
  "whim-fox": {
    strength: "You’re willing to go first when an opportunity comes up. Trying something on a small scale can teach you enough to decide whether it’s worth pursuing.",
    love: "You may enjoy a partner who takes the initiative and has interests of their own. Leaving some evenings open gives you both room for a change of plan.",
    career: "You may enjoy starting a business, testing a product, or working toward a competitive goal. Quick feedback helps you decide what to try next.",
    growth: "A few simple routines can leave you more freedom. Set reminders for bills and deadlines so an unexpected invitation is easier to accept.",
    caution: "A new rule can feel restrictive before you know why it’s there. Asking what problem it solves may reveal more room to maneuver than you expected.",
    connection: "You connect best with confident people who speak plainly, keep their own life, and can negotiate space without using distance as punishment.",
  },
  "dreamer-rabbit": {
    strength: "You can turn a feeling that’s hard to describe into a story, an image, or a gesture that helps someone feel understood.",
    love: "A partner who remembers a detail from a conversation weeks ago may make you feel especially close. Small signs that someone has been listening can mean a great deal to you.",
    career: "You may enjoy telling stories, designing something people use, teaching, or caring for others. It helps to see how your imagination makes someone’s day a little easier.",
    growth: "Give an idea a first deadline. You could promise a friend a rough sketch by Friday, leaving plenty of time to decide how the finished piece should look.",
    caution: "When a choice feels difficult, imagining several possible futures can be more appealing than choosing one. Trying a small part of an idea can help you decide.",
    connection: "You connect best with kind, grounded people who enjoy your imagination, communicate consistently, and never use realism as an excuse for cynicism.",
  },
  "fantasy-cat": {
    strength: "You notice details that others pass over and trust your own judgment about which ones matter. That gives your work a point of view people can recognize.",
    love: "You can feel deeply connected to a partner and still want parts of your day to yourself. A little privacy may make it easier to share what matters when you’re ready.",
    career: "You may enjoy writing, design, research, or a skilled trade that lets you develop your own methods. Time to experiment on your own can be especially valuable.",
    growth: "Let people in on one part of your reasoning. Explaining why you chose a particular material or method can make your work easier to appreciate without giving up your privacy.",
    caution: "If you expect someone to misunderstand, you may pull back before they’ve had a chance to ask. Try sharing one detail and see how they respond.",
    connection: "You connect best with observant, nonjudgmental people who respect silence, are curious about your world, and do not treat individuality as a problem to solve.",
  },
  "caretaker-dog": {
    strength: "You notice what needs doing and make sure it gets done. A guest who arrives late may find you’ve saved a seat and kept a plate warm.",
    love: "You often show affection by taking part in your partner’s daily life. It means a lot when they notice what you need and take a turn making the arrangements.",
    career: "You may enjoy coordinating a busy service, welcoming guests, or supporting a care team. You’re likely to appreciate a job where you can see the difference good preparation makes.",
    growth: "Ask what help would be welcome, then mention one thing that would help you too. Sharing the work gives both of you a chance to show you care.",
    caution: "You may solve small problems so early that nobody realizes there was a problem at all. Mention what you handled so others know where to pitch in next time.",
    connection: "You connect best with appreciative, dependable people who contribute without being managed and who care for you before a crisis makes the need obvious.",
  },
  "brisk-tiger": {
    strength: "When a problem interrupts a busy day, you can decide what needs attention first and give everyone a clear next step.",
    love: "You often show commitment by making plans and doing what you promised. A partner may also appreciate hearing why those plans matter to you.",
    career: "You may enjoy managing a team, coordinating deliveries, or keeping a budget on track. Clear responsibilities help you make decisions when time is short.",
    growth: "If someone misses a deadline, ask what got in the way. An unclear assignment calls for a different response than a task that turned out to be harder than expected.",
    caution: "When you can see the next step clearly, waiting for others may be frustrating. A moment to check what they’re still considering can prevent a second round of work.",
    connection: "You connect best with straightforward, competent people who honor agreements, tolerate healthy friction, and can remind you to rest without becoming another task.",
  },
  "earnest-elephant": {
    strength: "You take small commitments seriously. When a plan changes, you’re often the one who remembers to tell the person who would otherwise be left waiting.",
    love: "You may come to trust someone through ordinary routines and promises kept. A quiet evening together can mean as much as a special occasion.",
    career: "You may enjoy work where accuracy and continuity matter, such as keeping records, coordinating care, or maintaining a service people rely on every day.",
    growth: "Say what would suit you while the plan is still open. “I’d prefer Saturday morning” is easier to act on than a last-minute change to an arrangement you never really wanted.",
    caution: "People may underestimate the effort a commitment takes when you rarely complain. Let them know which part of the job takes the most time.",
    connection: "You connect best with sincere, patient people who respect tradition without fearing change and who value the dependable forms your affection naturally takes.",
  },
  "steady-turtle": {
    strength: "You can work through a practical problem on your own, catch small errors, and leave the next person with something they can rely on.",
    love: "In love, you value honesty, stability, and personal space. You are more likely to prove commitment through dependable behavior than through spontaneous emotional performance.",
    career: "You may enjoy a skilled trade, engineering, accounting, or technical support. You often do well when you can concentrate on a clearly defined problem and check the result yourself.",
    growth: "Give a brief update while the work is underway. Someone waiting on the result may only need to know what’s finished and when to expect the rest.",
    caution: "A familiar job can feel reassuring even after you’ve stopped learning from it. Ask to try one new responsibility before deciding whether to take on a larger role.",
    connection: "You connect best with calm, capable people who respect routines and boundaries, communicate clearly, and do not manufacture urgency to create closeness.",
  },
  "smiley-panda": {
    strength: "You help people feel welcome. You might introduce two guests who share an interest or bring a quieter person back into a conversation after an interruption.",
    love: "You often show affection by spending time together and sharing the small pleasures of the day. A partner who enjoys your company on an ordinary evening can feel like a good fit.",
    career: "You may enjoy hosting events, working with customers, or bringing a community together. You’re often quick to notice when a group needs a change of pace.",
    growth: "Give a difficult subject a little time before trying to lighten the mood. “Is there more you wanted to say about that?” can help a friend finish a thought.",
    caution: "You may say yes to preserve a pleasant atmosphere, then discover that your real preference has vanished from the plan. Humor can also hide fatigue from both others and yourself.",
    connection: "You connect best with warm, emotionally responsible people who enjoy your lightness and are willing to hold serious conversations without making them punishing.",
  },
  "playful-raccoon": {
    strength: "You’re quick to find another way forward when a plan falls through. People may remember how much fun you made an afternoon that almost didn’t happen.",
    love: "You may feel closest to a partner who enjoys a change of plan and says what they mean. It helps to agree on which commitments matter most to each of you.",
    career: "You may enjoy sales, live events, production, or fieldwork. The chance to make a decision and see its effect right away can keep you engaged.",
    growth: "Before saying yes, check the time, cost, and who else is counting on you. A brief pause can save you from having to cancel another plan later.",
    caution: "A dull task can slip your mind until the deadline is close. Set a reminder for the first small step while you still have time to finish comfortably.",
    connection: "You tend to enjoy people who have their own plans, speak openly, and can laugh with you when an outing takes an unexpected turn.",
  },
  "gentle-koala": {
    strength: "You give people time to find their words. A friend may leave a quiet afternoon with you feeling a little lighter, even if neither of you found a solution.",
    love: "You may feel close to a partner through familiar routines, quiet company, and small gestures of affection. Trust often grows as you see how they handle an ordinary day together.",
    career: "You may enjoy hands-on work, caring for others, or helping a small team stay organized. A steady pace can give you time to notice what would make someone more comfortable.",
    growth: "Try choosing one detail of the next outing, even if either option sounds fine. People who care about you may be glad to learn what you enjoy.",
    caution: "You can get so used to adjusting to other people’s wishes that it’s hard to tell when you’ve had enough. Take a moment to check in with yourself before agreeing.",
    connection: "You connect best with steady, considerate people who do not rush intimacy, appreciate peaceful companionship, and invite your opinion with genuine room for the answer.",
  },
  "solo-hedgehog": {
    strength: "You trust your own judgment about what will work. When a plan stalls, you can often find a simple solution using what’s already available.",
    love: "You may want plenty of time to yourself even in a close relationship. Knowing when you’ll next spend time together can help both of you enjoy that independence.",
    career: "You may enjoy technical work, repairs, or a specialized craft that gives you a clear goal and freedom to choose how to reach it.",
    growth: "Tell someone close to you when you’d welcome company. “I need an hour on my own, then I’d love to have dinner together” makes a boundary easy to understand.",
    caution: "When you feel crowded, you may pull back abruptly. Others might notice the irritation before they realize you need some time alone.",
    connection: "You connect best with independent, unpretentious people who respect silence, mean what they say, and do not require you to perform closeness on demand.",
  },
};

const TEMPERAMENT = {
  N: {
    label: "emotionally receptive",
    core: "You often pick up on small changes in tone or mood and spend time thinking about what they might mean.",
    strength: "You may notice early how a decision could affect someone. That gives you time to ask about a concern before plans are final.",
    growth: "Try separating what you noticed from what you guessed. “The reply was short” is an observation. “They’re upset with me” is one possible explanation.",
    caution: "When you’re under pressure, you may keep replaying an uncertain moment long after everyone else has moved on.",
  },
  R: {
    label: "emotionally steady",
    core: "You often regain your composure soon after a setback. Even when the outcome is uncertain, you may find it easy to focus on what needs doing next.",
    strength: "When plans fall apart, your steady response can help others pause and decide what to do next.",
    growth: "Before moving on, ask whether anything still feels unresolved. Someone who was quiet during the discussion may have more to say.",
    caution: "You may be ready to move on while someone else is still thinking about what happened. It can help to ask how the situation looks to them now.",
  },
} as const;

const SCENARIOS: Record<BigFiveDimension, { high: string; low: string }> = {
  O: { high: "When plans change, you’re often quick to spot a new possibility.", low: "When plans change, you tend to start by working out which parts of the original plan still make sense." },
  C: { high: "With a distant deadline, you naturally map the stages and feel better once progress is visible.", low: "With a distant deadline, you keep options open and often find your strongest burst once the task becomes concrete." },
  E: { high: "In a new group, you often get a feel for the room by joining the conversation.", low: "In a new group, you observe first and usually prefer one meaningful exchange to broad circulation." },
  A: { high: "When you disagree, you often look for a way to make your point without putting the other person on the defensive.", low: "During disagreement, you protect honesty and independence, even when the clearest answer creates temporary friction." },
  N: { high: "After an ambiguous message, you notice several possible meanings and may keep thinking until the tone feels resolved.", low: "When a message is hard to interpret, you may be comfortable waiting for more context before drawing a conclusion." },
};

type AxisInsight = {
  core: string;
  strength: string;
  love: string;
  career: string;
  growth: string;
  caution: string;
};

const AXIS_INSIGHTS: Record<
  BigFiveDimension,
  { high: AxisInsight; low: AxisInsight }
> = {
  O: {
    high: {
      core: "They often compare several interpretations before settling on an explanation.",
      strength: "When a familiar approach stops working, you often see another way to tackle the problem. That can be especially helpful when a group is trying to figure out where to start.",
      love: "You enjoy discovering things together. Trying a new recipe or hearing a story you’ve never heard from your partner can make an ordinary evening feel special.",
      career: "You do your best work when you can question how things are done and try a different approach. Even routine tasks can hold your interest when you see how they fit into a bigger project.",
      growth: "Pick one idea and give it a small test. Showing someone a rough draft can tell you more about what works than another hour of weighing the options.",
      caution: "Once you’ve solved the interesting part of a problem, a new idea may catch your attention. Someone else may still be waiting for the instructions they need to use what you made.",
    },
    low: {
      core: "They tend to give the most weight to examples they have seen firsthand.",
      strength: "You tend to ask how a new idea would work on a busy day. A question as simple as “Who would have time to do that every morning?” can save everyone a lot of effort.",
      love: "Familiar routines can mean a lot to you. A partner who makes time for your usual Sunday walk may make you feel especially loved.",
      career: "You like knowing what a good result looks like and how to check your progress. You’re happy to keep using a familiar method as long as it works.",
      growth: "Try changing one part of a routine for a week. Keep the rest the same so you can tell whether the change helped.",
      caution: "A new idea may sound impractical at first. Asking to see how it would work in one familiar situation can help you spot a benefit you missed.",
    },
  },
  C: {
    high: {
      core: "They usually decide in advance how to tell whether a task is complete.",
      strength: "When you agree to take something on, you tend to stick with it. People know they can count on you long after the initial excitement wears off.",
      love: "You might show affection by booking the appointment your partner keeps putting off or packing a snack for their early train. It means a lot when they notice the thought behind those gestures.",
      career: "You often catch a missing step before it causes trouble. Colleagues may come to you to check a plan because you’re good at thinking through who needs to do what.",
      growth: "Leave a little time between commitments. If one errand runs long, you’ll still have a chance to catch your breath before the next one.",
      caution: "You may have a clear idea of what “finished” means even when others have a different one. Agreeing on the essentials early can save everyone a frustrating round of revisions.",
    },
    low: {
      core: "They often refine their approach as they discover what the task requires.",
      strength: "When plans fall through, you’re often quick to find another option. If a venue cancels, you may already have a short list of places to call.",
      love: "You like having room to change plans together. Picking up dinner and spending a quiet evening at home can feel especially thoughtful after a long day.",
      career: "You’re good at adapting when a familiar process stops working. If a tool goes down, you can often find a way to keep the team moving until it’s back online.",
      growth: "Before you stop for the day, jot down the first thing you’ll do when you come back. That leaves you free to decide the rest as you go.",
      caution: "A small promise can slip your mind when there’s no deadline. The person waiting for a call may have set aside the evening for it.",
    },
  },
  E: {
    high: {
      core: "Conversation tends to help them clarify a first impression.",
      strength: "You’re often willing to share an idea while you’re still working it out. Once you get the conversation going, others may feel more comfortable offering suggestions of their own.",
      love: "You often feel close to a partner when you’re doing something together. Hearing them say what they enjoyed about the day can mean as much as the outing itself.",
      career: "You often think best when you can talk through a task with someone. Even on a project you love, going days without feedback can wear you out.",
      growth: "After you ask a question, give people a few seconds to think. Someone who has been quiet may be getting ready to speak.",
      caution: "When you’re excited, you may follow one question with another. Someone who’s still thinking about the first one may feel rushed.",
    },
    low: {
      core: "They often sort through their impressions privately before sharing them.",
      strength: "You often catch details that get lost in a lively conversation. You may be the one who remembers a point someone started to make before they were interrupted.",
      love: "You may feel closest to someone when you have time to talk without watching the clock. One long conversation over dinner can mean more to you than a week full of plans.",
      career: "You tend to do your best thinking when you can focus at your own pace. You especially value meetings that settle a question the team has been going back and forth on.",
      growth: "Let someone know when you need time to think. “I’m interested. Can I give you a better answer tomorrow?” tells them where you stand while you work out the details.",
      caution: "Going quiet may help you concentrate. If you leave a conversation right after a disagreement, though, the other person may wonder whether you’re upset with them.",
    },
  },
  A: {
    high: {
      core: "When a choice affects several people, they tend to look for an outcome everyone can accept.",
      strength: "You often notice when someone starts to feel defensive. Asking what they meant before responding can clear up a misunderstanding while it’s still small.",
      love: "You’re often willing to change your plans to make life easier for a partner. You feel cared for when they make room for your preferences, too.",
      career: "Colleagues may tell you privately about a concern they hesitate to raise in a meeting. You can often help them find a way to bring it up with the team.",
      growth: "Say what you’d like while plans are still open. “I’d love to see you, but could we meet closer to home?” gives you both a chance to find something that works.",
      caution: "You may be so quick to accommodate others that they rarely hear what you want. Over time, always being the one to adjust can leave you feeling worn out or overlooked.",
    },
    low: {
      core: "In a disagreement, they are usually willing to express a view that differs from the group’s.",
      strength: "You’re often willing to ask the question everyone else has been avoiding. That can give someone who shares your doubts a chance to speak up.",
      love: "You value a partner who says what they think and gives you room to do the same. You can disagree about something important and still feel close.",
      career: "You can stick to an agreed standard even when there’s pressure to make an exception. You may be the one who asks for one more safety check when everyone is eager to finish.",
      growth: "Before you explain a decision, acknowledge what it means for the other person. “I know you spent all week on this” can make it easier to hear why you’re asking for a change.",
      caution: "You may go straight to the one thing that needs fixing. Someone who worked hard on the rest may come away wondering whether you noticed what went well.",
    },
  },
  N: {
    high: {
      core: "Uncertainty may hold their attention well after an event has ended. A specific answer to an open question can make it easier to move on.",
      strength: "You often pick up on a shift in someone’s tone before they say what’s bothering them. That can help you choose a good moment to check in.",
      love: "You pay attention to whether a partner’s actions match their words. A promise to call after work may be especially reassuring when the phone rings right on time.",
      career: "You often notice early signs of trouble, such as a teammate missing a routine check-in. Clear expectations and time to recharge after a busy stretch can help you stay focused.",
      growth: "Write down what happened, what you think it might mean, and what you could ask. A late reply, for example, tells you very little about how someone felt about your message.",
      caution: "You may replay a conversation long after it ends. Going over it again can feel productive even when you’ve run out of new clues about what happened.",
    },
    low: {
      core: "Once an immediate difficulty passes, their attention usually returns to the next task. Others involved may still need time to discuss what happened.",
      strength: "Under pressure, you can often see what needs to happen next. Hearing you suggest one manageable step may help others feel calmer, too.",
      love: "A partner may appreciate how calm you stay when plans go wrong. They may also want to hear that you understand why they’re disappointed before you suggest another plan.",
      career: "You can usually keep working through a change of plans or a tough round of feedback. Colleagues may count on you to help them decide what still needs to get done.",
      growth: "If someone goes quiet after a decision, check in before moving on. “How does that plan sound to you?” gives them a chance to raise a concern.",
      caution: "You may feel ready to move on soon after a disagreement. If the other person is still upset, changing the subject can leave them wondering whether you took their concern seriously.",
    },
  },
};

function axisInsight(
  scores: Partial<Record<BigFiveDimension, number>>,
  dimension: BigFiveDimension,
): AxisInsight {
  return AXIS_INSIGHTS[dimension][(scores[dimension] ?? 5) >= 5 ? "high" : "low"];
}

type PairKey = "HH" | "HL" | "LH" | "LL";

function pairKey(
  scores: Partial<Record<BigFiveDimension, number>>,
  first: BigFiveDimension,
  second: BigFiveDimension,
): PairKey {
  return `${(scores[first] ?? 5) >= 5 ? "H" : "L"}${(scores[second] ?? 5) >= 5 ? "H" : "L"}` as PairKey;
}

const WORK_RHYTHM: Record<PairKey, string> = {
  HH: "You like coming up with new ideas and working out how to put them into practice. You might sketch out a new process and write instructions so others can try it. Decide in advance when the first version will be ready to share.",
  HL: "You’re quick to spot connections and try an unexpected approach. When an experiment goes well, leave yourself a note about what to try next. It’ll be easier to pick up where you left off.",
  LH: "You like to know what a good result looks like. Once you find a method that works, you tend to refine it over time, catching small problems that others might miss.",
  LL: "You often start with what’s on hand and adjust as you go. If you find a shortcut that works, jot down the steps so someone else can try it, too.",
};

const SOCIAL_RHYTHM: Record<PairKey, string> = {
  HH: "You often start conversations and draw newcomers into the group. If the room goes quiet, you may feel responsible for getting everyone talking again. It’s okay to let someone else take the lead.",
  HL: "You tend to say what you think, especially when a discussion gets lively. You often feel closest to people who enjoy a good debate and still listen carefully when you disagree.",
  LH: "You often listen without interrupting and check in later about something a friend mentioned in passing. Letting them know when you could use a listening ear gives them a chance to return the favor.",
  LL: "You value clear boundaries and friendships that leave room for time apart. A friend may go weeks without hearing from you and still know they can count on an honest answer when they call.",
};

const PRESSURE_RHYTHM: Record<PairKey, string> = {
  HH: "Under pressure, they may respond to uncertainty by checking work they have already finished. That can leave less time for the parts that still need attention.",
  HL: "During a demanding period, they often keep to the schedule they set earlier. The effort required to maintain that pace may be difficult for others to see.",
  LH: "When several requests come in at once, they may tackle the one that sounds most urgent, even if another task is due sooner.",
  LL: "They tend to stay flexible when a plan falls through. Someone waiting for an update may find it difficult to tell which parts of the plan still stand.",
};

const INTIMACY_RHYTHM: Record<PairKey, string> = {
  HH: "You may notice a change in your partner’s tone and be quick to ask if something’s wrong. It can be a relief when your partner sometimes starts that conversation, too.",
  HL: "You can often stay calm when a partner is upset. Taking a moment to ask which part of the day was hardest can help them feel heard before you start looking for a solution.",
  LH: "You may need time alone to sort through feelings that run deeper than a partner realizes. Agreeing on when to talk again can give you some space and let them know the conversation matters to you.",
  LL: "You may feel secure in a relationship even when you go a while without talking about it. A partner may appreciate hearing what you still look forward to doing together.",
};

const CHANGE_RHYTHM: Record<PairKey, string> = {
  HH: "They may describe several possibilities aloud while deciding what they think. A listener can mistake an early suggestion for a firm proposal.",
  HL: "They often explore a new direction privately before discussing it. By the time others hear the idea, much of the thinking may already be done.",
  LH: "A short demonstration or a chance to try a new routine with others often helps them decide whether a change is worthwhile.",
  LL: "They tend to test a change in one familiar setting before adopting it elsewhere. The results of that first trial often matter more to them than an enthusiastic recommendation.",
};

function pairedInsights(scores: Partial<Record<BigFiveDimension, number>>) {
  return {
    work: WORK_RHYTHM[pairKey(scores, "O", "C")],
    social: SOCIAL_RHYTHM[pairKey(scores, "E", "A")],
    pressure: PRESSURE_RHYTHM[pairKey(scores, "C", "N")],
    intimacy: INTIMACY_RHYTHM[pairKey(scores, "A", "N")],
    change: CHANGE_RHYTHM[pairKey(scores, "O", "E")],
  };
}

export type EnDetailedProfile = BaseProfile & {
  core: string;
  temperamentLabel: string;
  temperamentCore: string;
  temperamentStrength: string;
  temperamentGrowth: string;
  temperamentCaution: string;
};

export function enDetailedProfile(typeId: ThirtyTwoTypeId): EnDetailedProfile {
  const base = BASE_PROFILES[baseIdOf(typeId)];
  const temperament = TEMPERAMENT[nAxisOf(typeId)];
  return {
    ...base,
    core: profiles[typeId].observation,
    temperamentLabel: temperament.label,
    temperamentCore: temperament.core,
    temperamentStrength: temperament.strength,
    temperamentGrowth: temperament.growth,
    temperamentCaution: temperament.caution,
  };
}

export function enScenarioLines(scores: Partial<Record<BigFiveDimension, number>>): string[] {
  return (["O", "C", "E", "A", "N"] as BigFiveDimension[]).map((dim) =>
    (scores[dim] ?? 5) >= 5 ? SCENARIOS[dim].high : SCENARIOS[dim].low,
  );
}

export function buildEnSelfSections(
  typeId: ThirtyTwoTypeId,
  scores: Partial<Record<BigFiveDimension, number>>,
): SelfSection[] {
  const profile = profiles[typeId];
  const paired = pairedInsights(scores);
  const trait = (dim: BigFiveDimension) => axisInsight(scores, dim).core;
  const cooperative = (scores.A ?? 5) >= 5;
  const structured = (scores.C ?? 5) >= 5;
  return [
    {
      title: "Personality profile",
      heading: "Patterns in everyday life",
      body: [
        profile.observation,
        profile.effect,
        trait("O") + " " + trait("C"),
        trait("E") + " " + trait("A") + " " + paired.change,
      ].join("\n\n"),
    },
    {
      title: "Points to consider",
      heading: "When familiar habits start to get in the way",
      body: [
        profile.caution,
        paired.pressure,
        trait("N"),
        profile.adjustment,
      ].join("\n\n"),
    },
    {
      title: "Compatibility",
      heading: "What supports a close relationship",
      body: [
        profile.connection,
        (cooperative
          ? "In a close relationship, a direct invitation to express a different preference can make disagreement easier."
          : "A difference of opinion is often easier to resolve when both people can explain their reasons without having to agree immediately.") +
        " " + (structured
          ? "Early notice of a change in plans gives both people time to adjust their commitments."
          : "Agreeing on a few essentials can leave both people free to decide the details later."),
      ].join("\n\n"),
    },
  ];
}

export function buildEnDeepDiveSections(
  typeId: ThirtyTwoTypeId,
  scores: Partial<Record<BigFiveDimension, number>>,
  unlocked: boolean,
): ResolvedDeepDiveSection[] {
  const profile = enDetailedProfile(typeId);
  const openness = axisInsight(scores, "O");
  const conscientiousness = axisInsight(scores, "C");
  const extraversion = axisInsight(scores, "E");
  const agreeableness = axisInsight(scores, "A");
  const sensitivity = axisInsight(scores, "N");
  const paired = pairedInsights(scores);
  const gatedBlock = (heading: string, body: string, example: string) =>
    unlocked ? { heading, body: body + "\n\n" + example } : { heading, body: "", locked: true };
  const loveBlocks = [
    {
      heading: "What draws a partner to you",
      body: `${profile.love}\n\n${agreeableness.love}\n\n${extraversion.love}`,
      locked: false,
    },
    gatedBlock(
      "A guide for someone who’s falling for you",
      `${profile.connection}\n\n${conscientiousness.love}\n\n${paired.intimacy}`,
      paidInsights[typeId].closeness,
    ),
    gatedBlock(
      "What a partner may find hard to say",
      `${sensitivity.caution}\n\n${agreeableness.caution} ${extraversion.caution}\n\n${profile.temperamentCaution} ${agreeableness.growth}`,
      paidInsights[typeId].repair,
    ),
  ];
  const careerBlocks = [
    {
      heading: "How you work",
      body: `${profile.career}\n\n${conscientiousness.career}`,
      locked: false,
    },
    gatedBlock(
      "Where you work best and what can get in the way",
      `${openness.career}\n\n${paired.work}\n\n${profile.growth}`,
      paidInsights[typeId].fit,
    ),
    gatedBlock(
      "Relationships at work",
      `${extraversion.career}\n\n${agreeableness.career}\n\n${sensitivity.career}\n\n${conscientiousness.growth}`,
      paidInsights[typeId].team,
    ),
  ];
  return [
    {
      key: "love",
      tab: "How you tend to love",
      note: "How you build trust and decide when to open up.",
      body: loveBlocks
        .filter((block) => !block.locked)
        .map((block) => block.body)
        .join("\n\n"),
      blocks: loveBlocks,
      locked: false,
    },
    {
      key: "career",
      tab: "Work, purpose, and growth",
      note: "Where you’re likely to do your best work.",
      body: careerBlocks
        .filter((block) => !block.locked)
        .map((block) => block.body)
        .join("\n\n"),
      blocks: careerBlocks,
      locked: false,
    },
  ];
}

const socialTraits = [
  {
    dimension: "O",
    strength: "How you spot opportunities",
    caution: "When approaches differ",
    high: {
      strength: "People who enjoy exploring ideas often find a useful connection between seemingly unrelated experiences.",
      caution: "They may be ready to explore a second idea while others are still discussing the first.",
    },
    low: {
      strength: "A preference for firsthand experience often directs attention to practical details others take for granted.",
      caution: "A familiar approach may feel so natural that the reasons for trying something different get less attention.",
    },
  },
  {
    dimension: "C",
    strength: "How you get things done",
    caution: "When expectations differ",
    high: {
      strength: "People who think ahead often make the next step easier for everyone involved in a task.",
      caution: "A personal standard for doing something well can gradually become an expectation that others never agreed to.",
    },
    low: {
      strength: "People who leave room to improvise can respond to information that only becomes available along the way.",
      caution: "The freedom to decide as things unfold can depend on someone else leaving their own plans open.",
    },
  },
  {
    dimension: "E",
    strength: "Where your energy helps",
    caution: "When social rhythms differ",
    high: {
      strength: "People who start conversations often make it easier for newcomers to join in.",
      caution: "An invitation that feels encouraging to an outgoing person can feel quite different to someone who needs more time.",
    },
    low: {
      strength: "People who prefer time to themselves can often sustain attention through the quieter stages of a task.",
      caution: "People who do much of their thinking privately may give others few clues about their level of interest.",
    },
  },
  {
    dimension: "A",
    strength: "How you work with others",
    caution: "When preferences clash",
    high: {
      strength: "People who consider everyone’s needs may spot a small change, like moving a meeting back half an hour, that lets more people take part.",
      caution: "When someone usually goes along with the group, even close friends may have trouble guessing what they’d choose for themselves.",
    },
    low: {
      strength: "Someone willing to ask a hard question can help the group see what a decision would mean in practice.",
      caution: "People who speak their minds may be surprised by how differently the same comment comes across in a meeting and in private.",
    },
  },
  {
    dimension: "N",
    strength: "How you respond to uncertainty",
    caution: "Under emotional pressure",
    high: {
      strength: "People who pick up on subtle changes often notice early signs that something deserves a closer look.",
      caution: "When a question goes unanswered, they may keep turning it over in their minds long after they’ve considered every clue.",
    },
    low: {
      strength: "People who regain their composure quickly can often see which options remain available after a setback.",
      caution: "People who recover quickly may find that others still need time or reassurance after the same experience.",
    },
  },
] as const;

export function buildEnPartTwo(
  typeId: ThirtyTwoTypeId,
  scores: Partial<Record<BigFiveDimension, number>>,
  unlocked: boolean,
): ResolvedPartTwo {
  const profile = enDetailedProfile(typeId);
  const openness = axisInsight(scores, "O");
  const conscientiousness = axisInsight(scores, "C");
  const extraversion = axisInsight(scores, "E");
  const agreeableness = axisInsight(scores, "A");
  const sensitivity = axisInsight(scores, "N");
  const examples = socialExamples[typeId];
  const traits = socialTraits.map((trait, i) => {
    const level = (scores[trait.dimension] ?? 5) >= 5 ? trait.high : trait.low;
    return {
      strength: { title: trait.strength, body: `${level.strength} ${examples.strengths[i + 1]}` },
      caution: { title: trait.caution, body: `${level.caution} ${examples.cautions[i + 1]}` },
    };
  });
  return {
    likable: [...examples.likable],
    weapons: [
      { title: "Your signature strength", body: examples.strengths[0] },
      ...traits.map((trait) => trait.strength),
    ],
    dislikable: unlocked
      ? [
          { title: "A pattern others may misread", body: examples.cautions[0] },
          ...traits.map((trait) => trait.caution),
        ]
      : null,
    relations: unlocked
      ? [
          { relation: "With friends", body: `${profile.connection} ${extraversion.love} ${paidInsights[typeId].friends.view}` },
          { relation: "With a partner", body: `${profile.love} ${sensitivity.love} ${paidInsights[typeId].partner.view}` },
          { relation: "With family", body: `${agreeableness.love} ${conscientiousness.love} ${paidInsights[typeId].family.view}` },
          { relation: "At work", body: `${profile.career} ${openness.career} ${paidInsights[typeId].work.view}` },
        ]
      : null,
    sceneCautions: unlocked
      ? [
          { scene: "With friends", body: `${extraversion.caution} ${profile.growth} ${paidInsights[typeId].friends.action}` },
          { scene: "With a partner", body: `${sensitivity.caution} ${agreeableness.growth} ${paidInsights[typeId].partner.action}` },
          { scene: "In your career", body: `${conscientiousness.caution} ${openness.growth} ${paidInsights[typeId].work.action}` },
          { scene: "With family", body: `${agreeableness.caution} ${profile.temperamentGrowth} ${paidInsights[typeId].family.action}` },
        ]
      : null,
    gapTeaser:
      "Your friends may notice strengths and habits that feel completely ordinary to you.",
    locked: !unlocked,
  };
}

type EnSceneRule = {
  key: SceneKey;
  title: string;
  chipLabel: string;
  color: string;
  gated: boolean;
};

const EN_SCENES: readonly EnSceneRule[] = [
  {
    key: "groupPhoto",
    title: "When it is time for a group photo",
    chipLabel: "A group photo",
    color: "#F48BAE",
    gated: true,
  },
  {
    key: "bee",
    title: "When a bee flies into the room",
    chipLabel: "A bee appears",
    color: "#4CAF7D",
    gated: false,
  },
  {
    key: "elevator",
    title: "When an elevator suddenly stops",
    chipLabel: "A stopped elevator",
    color: "#56BFE8",
    gated: false,
  },
  {
    key: "store",
    title: "When something feels wrong in a convenience store",
    chipLabel: "Something feels wrong",
    color: "#F2C14E",
    gated: false,
  },
  {
    key: "blackout",
    title: "When the lights go out unexpectedly",
    chipLabel: "A sudden blackout",
    color: "#56BFE8",
    gated: false,
  },
  {
    key: "confrontation",
    title: "When an aggressive stranger confronts you",
    chipLabel: "A tense encounter",
    color: "#F48BAE",
    gated: true,
  },
  {
    key: "cancellation",
    title: "When someone cancels at the last minute",
    chipLabel: "Last-minute cancellation",
    color: "#4CAF7D",
    gated: true,
  },
  {
    key: "island",
    title: "If you found yourself on a deserted island",
    chipLabel: "A deserted island",
    color: "#F2C14E",
    gated: true,
  },
  {
    key: "lottery",
    title: "When you win a life-changing amount of money",
    chipLabel: "A lottery win",
    color: "#4CAF7D",
    gated: true,
  },
  {
    key: "intruder",
    title: "When an intruder enters your school or workplace",
    chipLabel: "An unexpected intruder",
    color: "#F48BAE",
    gated: true,
  },
  {
    key: "exam",
    title: "One week before an important exam",
    chipLabel: "A week before an exam",
    color: "#4CAF7D",
    gated: true,
  },
  {
    key: "lastTrain",
    title: "When you miss the last train home",
    chipLabel: "The last train is gone",
    color: "#F2C14E",
    gated: true,
  },
];

export function buildEnMoshimoScenes(
  scores: Partial<Record<BigFiveDimension, number>>,
  unlocked: boolean,
): MoshimoScene[] {
  const stories = sceneStories[classifyThirtyTwoType(scores)];
  return EN_SCENES.map((scene) => {
    const locked = scene.gated && !unlocked;
    return {
      title: scene.title,
      chipLabel: scene.chipLabel,
      color: scene.color,
      body: locked ? "" : stories[scene.key],
      locked,
    };
  });
}
