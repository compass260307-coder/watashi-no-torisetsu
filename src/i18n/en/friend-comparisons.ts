import type { BigFiveDimension } from "@/lib/types";

type Comparison = {
  story: string;
  tip: string;
  caution: string;
  observer: string;
};

type Perspective = "friendHigher" | "friendLower" | "bothHigh" | "bothLow" | "middle";

export const friendComparisons = {
  E: {
    friendHigher: {
      story: "You might be the one who introduces two friends at a party and gets them talking. On the way home, you’re already looking forward to a quiet evening tomorrow. Your friend may remember how easily you started the conversation. You may remember how much energy it took. If you’re curious, try asking, “When do I seem most at ease around other people?”",
      tip: "Tell a friend which part of a night out you enjoy most. “I’d love to come for dinner. I’ll probably head home before the dancing.”",
      caution: "Being good at bringing people together can make you the unofficial host every time. Ask someone else to welcome newcomers occasionally.",
      observer: "Think of a time they got a conversation going. What happened once the room was full?",
    },
    friendLower: {
      story: "Your friend might picture you listening quietly at a crowded dinner. You might picture the hour you spent talking on the walk home. A busy table and a long stretch of pavement can bring out different sides of the same person. “Where have you seen me get really carried away telling a story?”",
      tip: "Invite a friend into a setting where you tend to speak up, perhaps a small group discussing a subject you love.",
      caution: "A quiet first hour can become the whole story of an evening. Ask what changed once you knew a few more names.",
      observer: "Which setting gave them the most room to talk? A walk together might offer a different picture from a party.",
    },
    bothHigh: {
      story: "A friend suggests a concert and you’re already asking who else might like to come. You may enjoy the growing group as much as the music. Your friend might remember how a spare ticket turned into a night out for six. “Which of our adventures started with a conversation like that?”",
      tip: "Use that ease with introductions to connect two friends over a specific interest, then give them room to take it from there.",
      caution: "Enjoying company leaves room for private conversations too. Check before turning a catch-up for two into a group outing.",
      observer: "Which invitation of theirs helped people meet who might otherwise have stayed strangers?",
    },
    bothLow: {
      story: "Two seats at the quiet end of a café might be your idea of a good afternoon. Your friend may recognize the moment you settle in and start telling the longer version of a story. “What do we end up talking about when it’s just the two of us?”",
      tip: "Suggest a familiar, quiet spot when you want time for a conversation that might take a while to unfold.",
      caution: "A preference for small gatherings can be mistaken for a wish to be left out. Mention the invitations you’d still like to receive.",
      observer: "Think of a quiet moment together. What made it comfortable to stay a little longer?",
    },
    middle: {
      story: "You might spend the first half of a picnic moving between groups and the second half talking to one person on a blanket. Both parts may feel natural. Your friend may have seen you switch between them many times. “When do you notice me settling into a smaller conversation?”",
      tip: "Give a gathering two easy stages, such as a group meal followed by a short walk with one friend.",
      caution: "Your appetite for company can change over an evening. Say when you’re ready to slow down so nobody has to guess.",
      observer: "At what point during a gathering do they seem to find their own pace?",
    },
  },
  A: {
    friendHigher: {
      story: "When a group can’t agree on dinner, you might find a place everyone can enjoy. Your friend sees you making room for each person. You remember how strongly you wanted the little place around the corner. “When we make plans, can you usually tell what I’d pick for myself?”",
      tip: "Offer your own preference alongside the compromise. “I’d choose Thai food, and I’m also happy with the café near the station.”",
      caution: "Repeatedly making the final compromise can hide your effort. Before volunteering again, see who else has an option to offer.",
      observer: "When they helped everyone agree, did you get to hear which option they personally liked?",
    },
    friendLower: {
      story: "You might tell a friend plainly that a plan looks expensive. They hear the objection. You may be thinking about the person who would quietly skip the trip rather than ask for a cheaper option. “When I speak up like that, what comes across first?”",
      tip: "Make the concern behind a suggestion audible. “I’d love everyone to come. Could we look at a less expensive weekend?”",
      caution: "A quick objection may be the most memorable part of a thoughtful response. Leave time to hear what made the original idea appealing.",
      observer: "What might they have been trying to protect by raising a difficult point? Give them space to explain it in their own words.",
    },
    bothHigh: {
      story: "You may both remember the dinner when a new guest hardly spoke. You asked about a subject they knew well, and the conversation opened up. For you it may have been a small courtesy. Your friend got to see the whole table change. “Who helped you feel welcome when you first joined us?”",
      tip: "Share the work of including people. Ask a friend to introduce a newcomer while you find a place for everyone to sit.",
      caution: "Being quick to notice discomfort can lead to stepping in too soon. Give the other person a chance to choose whether they want help.",
      observer: "What small gesture of theirs helped someone join in? Mention the moment as specifically as you can.",
    },
    bothLow: {
      story: "A friend asks for an honest opinion on two designs. You point to the one that’s easier to read and explain why. You may value the freedom to disagree, and your friend may know exactly where to come for a second opinion. “When has a straight answer from me been useful?”",
      tip: "Before giving feedback, ask what decision the other person is trying to make. That keeps a candid answer useful.",
      caution: "A request for an opinion can be narrower than it sounds. Check whether your friend wants feedback on one detail or on the whole project.",
      observer: "Which decision became clearer after they gave you a candid answer?",
    },
    middle: {
      story: "You might happily switch seats so two people can sit together and still push back when the bill is split unfairly. Your friend may recognize both responses. Some choices cost very little to change, while others matter enough to discuss. “What have you noticed I tend to stand my ground on?”",
      tip: "Explain why this choice matters today. A short reason can make a firm preference easier to understand after several easy compromises.",
      caution: "Being flexible yesterday doesn’t settle today’s decision. Ask again before assuming either person is happy with the usual arrangement.",
      observer: "What was different about a time they compromised and a time they held their ground?",
    },
  },
  O: {
    friendHigher: {
      story: "You might suggest a night class in ceramics after quietly watching tutorials for months. Your friend remembers a sudden leap into something new. You remember all the familiar steps that made it feel possible. “Which of the things I’ve tried surprised you most?”",
      tip: "Show a friend how an interest grew. Send the first picture or recording that made you want to try it yourself.",
      caution: "A reputation for trying new things can bring a stream of ambitious invitations. Say which kinds of novelty appeal to you and which need more time.",
      observer: "What looked spontaneous from outside? Ask how long the idea had been growing before you heard about it.",
    },
    friendLower: {
      story: "You may order the same lunch together every Friday, then go home to a dozen open tabs about a subject you discovered yesterday. Your friend sees the reliable ritual. You know how far your curiosity wanders between visits. “What’s something you’d never guess I’ve been reading about?”",
      tip: "Bring one small discovery into a familiar routine. A song on the drive home can open up a whole new conversation.",
      caution: "A private interest can be easy to miss. Give someone a glimpse of what excites you before assuming they wouldn’t be interested.",
      observer: "What do they explore in their own time that rarely comes up when you meet?",
    },
    bothHigh: {
      story: "A shortcut past an open studio might turn a routine walk into an hour watching someone make glass. You remember the questions that kept occurring to you. Your friend may remember the two of you missing the bus. “Which unexpected detour of ours would you take again?”",
      tip: "Set aside an afternoon with one destination and enough time to follow an interesting side street together.",
      caution: "Curiosity can make the next stop feel irresistible. Check how much time your friend has before adding another discovery to the day.",
      observer: "Which unfamiliar experience did they help you try, and what caught their attention first?",
    },
    bothLow: {
      story: "When friends come to town, you might take them straight to the bakery that has never let you down. You know exactly when the bread comes out. Your friend may value getting to share something you’ve taken time to know well. “Which place would you trust me to choose every time?”",
      tip: "Introduce someone to the detail that keeps you coming back, such as the corner table with a view of the kitchen.",
      caution: "A reliable favorite can become the default before anyone has a say. Invite a friend to choose the next place when they feel like exploring.",
      observer: "What have they come to know especially well through going back to it over time?",
    },
    middle: {
      story: "You might pick a familiar route for a weekend trip and stop at a village neither of you knows. You remember the comfort of knowing how to get home. Your friend may remember how quickly you agreed to the detour. “Which part of a plan do I usually leave open?”",
      tip: "Keep one piece of a shared plan familiar and let the other person surprise you with a small addition.",
      caution: "A willingness to experiment in one area may say little about another. Check which parts of a new experience feel inviting today.",
      observer: "When did a familiar starting point make it easier for them to try something different?",
    },
  },
  C: {
    friendHigher: {
      story: "Your friend gets a clear message with the address, train time and booking reference. You remember searching three inboxes for the confirmation five minutes earlier. They see a smooth handoff. You know what went into it. “Which details do you usually count on me to remember?”",
      tip: "Let a friend take charge of one whole task, including the follow-up. “Could you book the table and let us know when it’s confirmed?”",
      caution: "A polished result can hide a last-minute scramble. Mention the lead time you need before taking on the next booking.",
      observer: "Which detail did they remember that made your day easier? Ask what it took to arrange.",
    },
    friendLower: {
      story: "A rainy forecast comes in and you suggest a different route without missing a beat. Your friend may remember how readily you changed plans. You may remember comparing three alternatives the night before. “When have I made a change of plan look easier than it was?”",
      tip: "Share a backup option while you’re making plans. It gives your friend a chance to help with the preparation that usually happens quietly.",
      caution: "Waiting until everything is settled to share a plan can make the work invisible. Show an early draft when someone offers to help.",
      observer: "Have you seen them change course smoothly? What might they have prepared before that moment?",
    },
    bothHigh: {
      story: "A friend mentions a deadline in passing. A week later, you send the document they need before they ask again. You may remember a reminder popping up on your phone. They may remember the relief of having one less thing to chase. “Which of my little routines has helped you?”",
      tip: "Share a useful routine by showing one example, such as a reminder that leaves enough time to change a booking.",
      caution: "A personal checklist can quietly become a shared expectation. Agree on which dates really matter to both people.",
      observer: "Which promise did they follow through on that you still remember?",
    },
    bothLow: {
      story: "You might arrive at a market with a shopping bag and no menu. Your friend knows dinner will depend on what looks good. You may enjoy the freedom to change your mind halfway down the first aisle. “When has leaving things open worked out especially well for us?”",
      tip: "Agree on a meeting time and a budget, then leave the rest of the outing open for discoveries.",
      caution: "An open afternoon can feel very different to someone arranging a ride home. Set one time when you’ll check in about the return trip.",
      observer: "Which unexpected change did they turn into something enjoyable or useful?",
    },
    middle: {
      story: "You may book the train a month ahead and choose what to do only after you arrive. Your friend has seen the tickets appear early and the afternoon unfold by chance. “What do I tend to plan carefully, and what do I happily leave until later?”",
      tip: "Compare the one thing each person wants settled before a trip. Confirm those details first and see how much actually needs scheduling.",
      caution: "The boundary between fixed and flexible plans can be hard to see. Mark an idea as tentative when you send it.",
      observer: "Which detail do they like to settle early even on a mostly spontaneous day?",
    },
  },
  N: {
    friendHigher: {
      story: "A friend might remember how quickly you noticed the mood change during dinner. You might remember feeling settled again by the time dessert arrived. Spotting a small shift and carrying it for hours are different experiences. “What do you notice first when something seems to be on my mind?”",
      tip: "Tell a friend how a difficult moment ended for you. “I was rattled earlier. A walk helped and I’m feeling better now.”",
      caution: "A visible reaction can outlast the feeling in someone else’s memory. Check what they took away before guessing how they see you.",
      observer: "What did you notice in the moment, and what would you need to ask to know how they felt later?",
    },
    friendLower: {
      story: "You might calmly rearrange a canceled trip, then lie awake going over the phone call. Your friend remembers that you found another train. You remember the effort it took to settle down afterward. “When I look like I’ve got things covered, what would help you know I could use some company?”",
      tip: "Give a small update after the practical problem is solved. “The tickets are sorted. I’d still love a call on the way home.”",
      caution: "A calm voice can make a request sound optional. Say when company would be especially welcome and what would help.",
      observer: "After they handled a difficult moment, did you get a chance to ask how it felt for them?",
    },
    bothHigh: {
      story: "A change in a familiar voice may stay with you long after a call. Your friend might recognize the careful message you send afterward. You may remember trying to find words that leave room for an honest reply. “When I check in, what helps you feel comfortable talking?”",
      tip: "Agree on a low-pressure way to reconnect. “I’ll be around after dinner if you feel like talking” gives the other person a choice.",
      caution: "A short reply leaves plenty of room for interpretation. Ask one open question before deciding you know what the silence means.",
      observer: "When they noticed a small change in the mood, what did they do that helped you feel heard?",
    },
    bothLow: {
      story: "After a tense meeting, you may be ready to talk about lunch by the time you reach the door. Your friend might remember how quickly you found your usual rhythm again. “When we’ve had a rough day, what helps us get back to normal together?”",
      tip: "Let a friend choose the pace of the conversation. “Would you like to talk it through first, or take a break together?”",
      caution: "Recovering quickly can make the end of a disagreement seem obvious. Check whether anything still needs attention before changing the subject.",
      observer: "What helped them find their footing after an unexpected change?",
    },
    middle: {
      story: "You might shrug off a delayed train and spend much longer thinking about an awkward goodbye. Your friend may have seen both reactions. What happened and who was involved can matter as much as the size of the disruption. “Which situations do you notice tend to stay with me?”",
      tip: "Explain what made a particular moment important. “The delay was fine. I was disappointed to miss saying goodbye.”",
      caution: "Two similar setbacks can land differently on different days. Ask what would be useful this time rather than relying on the previous response.",
      observer: "What kinds of setbacks seem to pass quickly for them, and which ones might merit a check-in later?",
    },
  },
} satisfies Record<BigFiveDimension, Record<Perspective, Comparison>>;

export const friendSummary = {
  same: "Your ratings match on all five traits.",
  close: "Your ratings are within ten points of each other on all five traits.",
  tie: "Several traits share the largest gap. Here’s one to explore.",
  difference: "Here’s where your perspectives differ most.",
  overlap: "You describe similar patterns, though you may have different memories in mind. Each of you could pick a moment that sums up the friendship and see where your stories overlap.",
  partial: "Some parts of your self-description come through clearly to this friend. Others may be easier to see in a different setting. Try comparing a day you spent together with a day you spent apart.",
  different: "You may be drawing on very different parts of your life. Pick a day you both remember. Tell each other what stood out before comparing how you interpreted it.",
  cooperative: "Care can show up in an invitation that leaves room to say no. Think of the last time you changed a plan for someone. Did they know what you wanted, too? Try offering two options you’d genuinely enjoy.",
  independent: "Care can show up in an honest answer when someone is weighing a difficult choice. Before sharing a strong opinion, try asking, “Would a second opinion help, or do you want to talk it through first?”",
  sensitive: "When a conversation stays with you, a small follow-up can help. “I’ve been thinking about what we said yesterday. Is there anything you’d like to come back to?”",
  steady: "If you seem settled before you feel ready to move on, a friend may miss the pause you need. “I’m okay, and I’d still like a little time together” makes both parts clear.",
};
