import type { ThirtyTwoTypeId } from "@/lib/thirty-two-types";

type Relationship = { view: string; action: string };

type PaidInsight = {
  closeness: string;
  repair: string;
  fit: string;
  team: string;
  friends: Relationship;
  partner: Relationship;
  family: Relationship;
  work: Relationship;
};

export const paidInsights = {
  "sparkle-dolphin__N": {
    closeness: "A Companion may remember a partner’s interview date, research the commute and make dinner afterward. The care is easy to see. Their own hopes can be harder to spot. Setting aside a separate evening for something they want gives both people a chance to offer support.",
    repair: "When a partner grows quiet after work, a Companion may check in several times. Even a well-meant question can leave a tired partner feeling responsible for offering reassurance. A single choice can help. “Would you like to talk, or would some quiet time together feel better?”",
    fit: "On a new team, a Companion may notice that a capable newcomer has stopped asking questions. Pairing them with someone who knows the unwritten routines can prevent a small misunderstanding from becoming a week of lost work. This contribution is easier to sustain when mentoring time is part of the job.",
    team: "A coworker may get used to talking things over in private after every meeting. It helps to say how much time is available up front. “I have fifteen minutes now. What would you most like to talk through?”",
    friends: {
      view: "A friend who confides in them may appreciate that they remember the details days later.",
      action: "A follow-up can also reopen a subject the friend has put aside. “Would an update help, or shall we talk about something else?”",
    },
    partner: {
      view: "A partner’s ambitions can become a shared project before the couple has discussed what kind of involvement feels welcome.",
      action: "Before sending another listing, ask, “Would you like me to keep an eye out, or would you prefer to look on your own?”",
    },
    family: {
      view: "Relatives may turn to them for reassurance and rarely hear about their own difficult days.",
      action: "A small request can change that pattern. “I had a rough afternoon. Could I tell you about it over dinner?”",
    },
    work: {
      view: "A manager may rely on their sense of how a decision will affect quieter members of the team.",
      action: "When agreement is incomplete, separate the recommendation from the reservation. “I’d proceed on Monday, with extra support for the new starters.”",
    },
  },
  "sparkle-dolphin__R": {
    closeness: "A Leader often turns a vague wish into a shared plan. A partner who mentions wanting more time together might find a whole weekend organized by breakfast. Leaving one meaningful choice open gives the other person a hand in shaping what that time feels like.",
    repair: "A quick agreement may mean that the plan sounds reasonable, while enthusiasm is still uncertain. Before committing money or time, a Leader can ask, “Which part would you keep if we only had one afternoon?” The answer may change the center of the plan.",
    fit: "A project with several interested groups can suit a Leader who enjoys finding a common aim. On a community launch, they might turn three different requests into a pilot everyone can evaluate. They need enough authority to settle priorities and a clear way for objections to reach them.",
    team: "A meeting can feel settled because the person leading it speaks with confidence. Asking for a written objection before announcing a preference helps surface practical constraints. “What would make this plan difficult for your team to deliver?”",
    friends: {
      view: "Friends may count on them to turn a suggestion into a gathering people actually attend.",
      action: "A recurring organizer can offer a real handoff. “Would you choose the next outing? I’ll come along and handle the ride.”",
    },
    partner: {
      view: "A partner may enjoy their initiative and still want the occasional chance to surprise them.",
      action: "Agree on a budget and a date, then let the other person arrange the evening without checking each step.",
    },
    family: {
      view: "Family members may look to them to coordinate care across several households.",
      action: "Before assigning tasks, ask each person what they can reliably do for the next month. A smaller promise may last longer.",
    },
    work: {
      view: "Coworkers often know where a project is going after a conversation with them.",
      action: "To check whether the plan belongs to the team, ask a colleague to describe the next decision in their own words.",
    },
  },
  "ambition-lion__N": {
    closeness: "A Conductor may narrow a long list of possibilities to two choices that fit a partner’s schedule and budget. Explaining which constraints mattered gives the partner a chance to correct an assumption, such as a preference for an easy journey over an exciting destination.",
    repair: "After a disappointing evening, they may review every choice they made. A partner trying to describe one uncomfortable moment can end up reassuring them about the entire night. “Was there one thing we could change next time?” keeps the discussion specific.",
    fit: "A Conductor can be particularly useful when a late change affects several deadlines. They may spot that moving a rehearsal also changes transport and staffing. A role with visible dependencies and clear decision rights lets them act before the costs spread.",
    team: "When every contingency comes back to one person, preparation can continue long after the team has enough information. “If the delivery slips past noon, call me. Otherwise, use the agreed schedule.” A threshold makes responsibility easier to share.",
    friends: {
      view: "Friends may appreciate how quickly they find a place that suits several competing needs.",
      action: "When the list is down to two choices, give the quietest person a chance to name a preference before booking.",
    },
    partner: {
      view: "A partner may experience a carefully arranged day as a sign that small requests were remembered.",
      action: "If the plan falls through, ask what still matters to the other person before rebuilding the entire day.",
    },
    family: {
      view: "They may become the family member who anticipates travel problems and keeps a backup ready.",
      action: "A shared note with addresses and booking details lets someone else take the first call if plans change.",
    },
    work: {
      view: "A supervisor may value their ability to flag a problem before it becomes urgent.",
      action: "Mark the difference between a possibility and a decision. “This is a risk to monitor. No schedule change is needed today.”",
    },
  },
  "ambition-lion__R": {
    closeness: "A General may approach a shared decision by looking several years ahead. When discussing a move, they might compare career options before a partner has pictured an ordinary day in the new neighborhood. Walking through a typical Tuesday can bring both time frames into view.",
    repair: "A proposal can sound like an announcement when the reasoning has happened privately. “I have a preference, but I haven’t committed to anything. What would you miss most if we moved?” makes the remaining choice explicit.",
    fit: "A General often works well where short-term demands compete with a longer goal. They might protect time for preventive maintenance during a busy season by showing what a breakdown would cost. A useful role gives them responsibility for the consequences as well as the choice.",
    team: "A concise recommendation may leave experts unsure whether contrary evidence is welcome. “What fact would make us reverse this decision?” invites a test of the plan before people begin defending positions.",
    friends: {
      view: "Friends may seek their judgment when a decision has lasting consequences.",
      action: "Before comparing options, ask whether the friend wants a recommendation or a sounding board.",
    },
    partner: {
      view: "A partner may rely on their steadiness during a major transition.",
      action: "Leave room for a concern that has no immediate solution. “Which part of this change feels hardest to leave behind?”",
    },
    family: {
      view: "They may take the lead when relatives disagree about a long-term commitment.",
      action: "Ask each household to describe one limit privately before presenting a shared proposal.",
    },
    work: {
      view: "Colleagues may appreciate that they can explain why a tempting request has to wait.",
      action: "Pair a refusal with a review point. “We’ll reconsider this after the trial closes and we know the cost.”",
    },
  },
  "quiet-owl__N": {
    closeness: "A Poet may remember the exact phrase a partner used to describe a difficult day. Returning to those words later can make the person feel heard, especially when the Poet leaves room for the meaning to have changed.",
    repair: "A Poet may read a lot into a short reply. By the time they see their partner, they may be bracing for an argument. “I thought you sounded disappointed. Did I read that right?” gives their partner a chance to explain.",
    fit: "A Poet may excel at turning an interview into a clear account of what a customer is struggling to express. Time to compare notes and work privately supports that strength. A schedule of uninterrupted interviews can leave too little room to distinguish a recurring concern from one vivid story.",
    team: "A carefully worded draft can hide a question that still needs a decision. Labeling the uncertainty makes feedback easier. “The account is accurate as I understand it. Could you check whether the last paragraph reflects your experience?”",
    friends: {
      view: "A friend may remember how precisely they put a confusing feeling into words.",
      action: "Leave room for the other person to correct you. “Does that sound close, or is there a better way to describe it?”",
    },
    partner: {
      view: "A partner may value the care they put into a written message after a difficult conversation.",
      action: "A brief acknowledgment before taking time to write can prevent the pause from feeling like withdrawal.",
    },
    family: {
      view: "Family members may confide in them separately when a subject feels delicate.",
      action: "Before carrying a message between relatives, check which details the speaker wants shared and which should stay private.",
    },
    work: {
      view: "Their written summaries can preserve concerns that were easy to miss in a busy meeting.",
      action: "Separate a direct observation from an inference. “Two people asked about training. I’m wondering whether the timeline feels tight.”",
    },
  },
  "quiet-owl__R": {
    closeness: "A Sage may show commitment by keeping small promises through an unsettled period. Their partner can often count on the usual evening call or shared meal. Saying why that routine matters can make the affection behind it easier to recognize.",
    repair: "During a disagreement, a Sage may wait until they can offer a considered answer. Silence can leave a partner unsure whether the issue registered. “I hear why that hurt. Can we come back to it after dinner?” gives the pause a purpose and an endpoint.",
    fit: "A Sage can help when several teams use the same term to mean different things. A short decision record that identifies the unresolved question can save another meeting. This work benefits from access to the original discussion and time to check a summary with its participants.",
    team: "A reliable reviewer can gradually become the last stop for every difficult document. “I can review the argument today. Who can check the figures?” makes the division of labor visible before a deadline.",
    friends: {
      view: "Friends may return to them for a measured perspective after an argument.",
      action: "Ask what the friend has already decided before offering another interpretation. They may need help with only one part.",
    },
    partner: {
      view: "A partner may trust their consistency but have trouble recognizing when they would like support.",
      action: "Name the effort behind a routine. “I can handle tomorrow, but I’d appreciate a quiet evening together afterward.”",
    },
    family: {
      view: "Relatives may assume that the person keeping the family calendar also has time to handle every appointment.",
      action: "Assign a contact person for each appointment so that maintaining the calendar remains a separate task.",
    },
    work: {
      view: "They often give a stalled group a precise account of where opinions differ.",
      action: "Check the summary with both sides before recording it as an agreement. A shared definition may still leave a real disagreement.",
    },
  },
  "seeker-wolf__N": {
    closeness: "A Theorist may show affection by researching a problem their partner mentioned in passing. The most useful discovery may be a single comparison that makes a choice easier. Asking which decision is still open helps direct that effort.",
    repair: "An evening spent investigating a concern can feel like care to one person and absence to the other. “I found two options. Would you like to see them now, or would you rather leave this until tomorrow?” lets the couple recover some shared time.",
    fit: "A Theorist often enjoys tracking down the cause of an unexpected result. They might discover that a report leaves out orders placed just before midnight. Agreeing on what needs to be fixed today can help them decide which questions can wait.",
    team: "A colleague may need a provisional answer before the investigation is complete. “Here’s what we can act on today, and here’s the one assumption I’m still checking.” This preserves uncertainty without leaving the team waiting for every detail.",
    friends: {
      view: "Friends may enjoy how far a casual question can take a conversation with them.",
      action: "Ask whether the friend wants the short answer or the reasoning behind it before opening a long explanation.",
    },
    partner: {
      view: "A partner may appreciate their effort to understand an unfamiliar interest in depth.",
      action: "Leave room for the partner to introduce the subject themselves. “What would you show me first?”",
    },
    family: {
      view: "Family members may rely on them to compare complicated options before a purchase.",
      action: "Agree on the two criteria that matter most before comparing products. A long technical comparison can hide a simple preference.",
    },
    work: {
      view: "Their questions may expose an exception that changes a recommendation.",
      action: "Explain how often the exception occurs and what it would change before asking the team to delay a decision.",
    },
  },
  "seeker-wolf__R": {
    closeness: "A Strategist may notice a recurring inconvenience and quietly redesign a routine around it. Changing the morning schedule can free up time for both people. Checking which parts of the old routine a partner enjoyed helps protect what was working.",
    repair: "When a partner suggests an option the Strategist has already ruled out, a quick dismissal can end a useful conversation. “I set that aside because of the commute. What makes it appealing to you?” may reveal a benefit missing from the comparison.",
    fit: "A Strategist often contributes most when a team has several plausible routes and limited resources. They may identify a requirement that rules out half the options. This judgment improves when they can speak to the people who will use the final result.",
    team: "Taking a difficult task back can save an hour today and create a recurring dependency. “I’ll walk through the first case with you. Which criteria would you use for the second?” turns one solution into a skill the team can reuse.",
    friends: {
      view: "Friends may ask them to simplify a choice that has become overwhelming.",
      action: "Before narrowing the options, ask which possibility the friend would regret losing. Efficiency may be only one consideration.",
    },
    partner: {
      view: "A partner may appreciate how they protect time for a shared goal.",
      action: "Make the trade visible. “If we save this much each month, which small pleasures should we still keep?”",
    },
    family: {
      view: "Relatives may trust them to spot long-term costs in a seemingly easy arrangement.",
      action: "Explain one consequence at a time and leave space for family members to weigh it differently.",
    },
    work: {
      view: "Coworkers may see a clear route through a complicated problem once the constraints are named.",
      action: "Make a note of the options you set aside and what would make each one worth another look.",
    },
  },
  "idea-monkey__N": {
    closeness: "A Journalist may come home with a story that connects two things a partner mentioned weeks apart. Sharing the discovery can feel intimate because it shows what they remembered. Leaving a pause after the first detail gives the partner a chance to take the conversation somewhere unexpected.",
    repair: "Several interesting messages in a row may bury the one that needs a reply. “The only thing we need to decide tonight is Saturday’s train. The rest can wait.” Separating curiosity from a request reduces the pressure to respond to everything.",
    fit: "A Journalist can spot a useful connection between a customer complaint and a change another department is testing. A role that lets them interview people and publish short findings can turn frequent discoveries into something colleagues can use.",
    team: "A promising new lead can interrupt work another person is waiting for. “I’ll send the agreed summary by three and keep this new question for tomorrow.” A visible place to save ideas protects both curiosity and delivery.",
    friends: {
      view: "A friend may appreciate receiving an article that answers a question they had nearly forgotten.",
      action: "When sharing several links, point to the one relevant passage so that the gift does not become homework.",
    },
    partner: {
      view: "A partner may enjoy how readily an ordinary errand turns into a shared discovery.",
      action: "Agree on one part of the evening that will stay free of new invitations and messages.",
    },
    family: {
      view: "They may connect relatives who have different pieces of the same family story.",
      action: "Ask permission before forwarding a personal detail. An interesting connection may involve something told in confidence.",
    },
    work: {
      view: "Colleagues often learn about work outside their own team through these informal conversations.",
      action: "Close the loop with the original source. “Is this ready to share, and how should I credit your team?”",
    },
  },
  "idea-monkey__R": {
    closeness: "A Festival Star may create a sense of belonging by bringing a partner into a lively circle of friends. An introduction built around a genuine shared interest gives the newcomer a way into the conversation without requiring them to entertain the group.",
    repair: "A busy social calendar can leave little time for a conversation that needs privacy. “Which night should we keep for just us this week?” gives the relationship a place in the calendar before another invitation arrives.",
    fit: "A Festival Star often helps a new initiative attract its first participants. They can turn a formal launch into a session where people meet, try something and leave with a reason to return. A named person for follow-up helps preserve the energy after the event.",
    team: "Enthusiasm in a room can be mistaken for agreement to do the work. Before the meeting ends, ask, “Who actually has time for the first session, and what can we leave out?” A smaller commitment is easier to honor.",
    friends: {
      view: "Friends may appreciate how readily they introduce people who would otherwise remain strangers.",
      action: "Check before expanding an invitation. A friend who expected a private dinner may have something personal to discuss.",
    },
    partner: {
      view: "A partner may enjoy the way they celebrate small milestones with others.",
      action: "Ask how public a celebration should be before announcing the news. A private acknowledgment may mean more on this occasion.",
    },
    family: {
      view: "They may help distant relatives reconnect by organizing an informal gathering.",
      action: "Offer a shorter way to participate for anyone who cannot spend a full day with the group.",
    },
    work: {
      view: "Coworkers may feel more comfortable trying a new process after seeing them demonstrate it informally.",
      action: "Send a brief written recap for people who could not attend, including the date of the next opportunity.",
    },
  },
  "whim-fox__N": {
    closeness: "A Rhetorician often enjoys exploring a question from several angles with a partner. A playful disagreement can bring out ideas neither person had considered alone. The exchange works best when both people have chosen to debate the topic.",
    repair: "A quick counterexample can land differently when a partner is describing a painful experience. “Would it help to look at another explanation, or would you like me to listen first?” gives the speaker a say in the kind of conversation that follows.",
    fit: "A Rhetorician can make a technical disagreement understandable to people outside the field. Trying two versions of a proposal with different audiences may reveal which concern has gone unanswered. A role that allows live questions gives them material for a stronger revision.",
    team: "An argument presented with fluency may win support before the evidence has caught up. “What would we need to see before treating this as more than a possibility?” gives a skeptical colleague a useful role.",
    friends: {
      view: "Friends may enjoy the unexpected comparisons they bring to a familiar topic.",
      action: "If laughter stops after a sharp remark, check its effect privately rather than trying to repair it with another joke.",
    },
    partner: {
      view: "A partner may appreciate their ability to put a difficult subject into words.",
      action: "Let the partner finish describing their own experience before offering a more precise phrase for it.",
    },
    family: {
      view: "A family discussion may become lively as they explore several sides of an issue.",
      action: "State which position they actually support before the conversation ends. A hypothetical argument can sound like a firm objection.",
    },
    work: {
      view: "Colleagues may rely on them to voice a concern others have struggled to explain.",
      action: "Give the person who raised the concern first a chance to present it. A polished restatement can unintentionally shift credit.",
    },
  },
  "whim-fox__R": {
    closeness: "A Revolutionary may question a routine that neither partner remembers choosing. Trying a different way to divide weekends or household work can reveal a better arrangement. A short trial gives both people a way to compare the change with what came before.",
    repair: "A familiar tradition may matter to a partner for reasons that have never been discussed. “What would you miss if we stopped doing this?” can reveal a sense of continuity worth preserving even when the practical arrangement changes.",
    fit: "A Revolutionary can be effective when a repeated delay has become accepted as inevitable. They might test a simpler approval process on a low-risk request and record what happens. Access to the people doing the work is essential to finding out which checks serve a real purpose.",
    team: "An experiment may create extra work for people outside the room. “Who would have to fix this if the trial failed?” identifies colleagues who should help set the limits and agree on a way back.",
    friends: {
      view: "Friends may welcome their willingness to suggest an outing nobody has tried before.",
      action: "Explain what would change before announcing a replacement for an established plan. Some people may already have made arrangements.",
    },
    partner: {
      view: "A partner may find it easy to question expectations that feel unnatural to the couple.",
      action: "Make space for a familiar choice too. “Which part of the tradition would you like to keep exactly as it is?”",
    },
    family: {
      view: "They may be the first to question a family responsibility that always falls to the same person.",
      action: "Ask the person carrying it what would actually help before proposing a new arrangement on their behalf.",
    },
    work: {
      view: "Coworkers may value their willingness to test whether an old restriction is still useful.",
      action: "Document the result of the trial, including what got worse. That makes the next decision easier for people who were skeptical.",
    },
  },
  "dreamer-rabbit__N": {
    closeness: "A Dreamer may attach lasting meaning to a small shared detail, such as a song heard on an ordinary walk. Explaining why the moment stayed with them can give a partner a clearer sense of what makes time together feel close.",
    repair: "After an awkward conversation, they may spend hours imagining what they should have said. “I’ve been thinking about yesterday. What stayed with you?” gives the partner a chance to describe a different experience before the imagined one becomes the basis for an apology.",
    fit: "A Dreamer can draw attention to how a design might feel to someone using it for the first time. A quiet period to sketch a possible experience before a review helps them turn an impression into a sequence the team can examine.",
    team: "An idea may stay private while they search for the right words. “This is an early sketch. Could you tell me where the story becomes hard to follow?” invites useful feedback without asking colleagues to judge a finished proposal.",
    friends: {
      view: "Friends may be touched by a message that recalls a detail from a conversation long ago.",
      action: "If a reply takes time, send a brief acknowledgment first. A friend may otherwise wonder whether their message arrived.",
    },
    partner: {
      view: "They may notice the emotional significance of a date that their partner remembers more casually.",
      action: "Share what the occasion means before it arrives and suggest one simple way to mark it.",
    },
    family: {
      view: "Relatives may know little about a hope they have been considering for months.",
      action: "Introduce the idea as a possibility. “I’m still thinking about this, and I’d like to tell you what draws me to it.”",
    },
    work: {
      view: "A team may benefit from the alternative endings they imagine for a customer journey.",
      action: "Bring one example of a person affected by the design and identify the decision that would change that person’s experience.",
    },
  },
  "dreamer-rabbit__R": {
    closeness: "An Expressive Soul may communicate affection through something they choose or make. A playlist can carry a private history that the recipient hears only partly. Sharing the memory behind one selection gives the partner a way to respond in their own language.",
    repair: "A personal decision can feel settled internally long before it reaches the conversation. “I’ve been imagining a change, and I’d like to hear what it would mean for us” brings a partner into the process while the outcome is still open.",
    fit: "An Expressive Soul often works well with a clear purpose and freedom over the form of the result. Developing two contrasting versions of a design can help a client describe a preference that was difficult to express in a brief.",
    team: "A request to revise a piece can sound like a judgment of taste. “Which part makes it harder for the audience to understand the message?” moves the discussion toward the effect of the work and leaves room for a creative solution.",
    friends: {
      view: "Friends may feel known when they receive something chosen specifically for them.",
      action: "A friend who responds quietly may express appreciation later. Let the gift stand without asking for an immediate reaction.",
    },
    partner: {
      view: "A partner may enjoy being introduced to a highly personal interest.",
      action: "Ask a friend, “What caught your eye first?” Even if you like different things, you may each notice something the other missed.",
    },
    family: {
      view: "Family members may discover an important preference only when a decision is nearly final.",
      action: "Offer an early indication of direction even if the details are unfinished. This is especially helpful for plans involving travel.",
    },
    work: {
      view: "Colleagues may welcome their willingness to offer an alternative to the usual presentation.",
      action: "Explain which audience need the alternative serves so the team can judge more than its visual appeal.",
    },
  },
  "fantasy-cat__N": {
    closeness: "A Collector might show a partner a rare find with a casual “Look what I picked up.” Their partner may have no idea how much it means to them until they add, “I’ve been looking for this one for three years.”",
    repair: "Time spent absorbed in a search can pass unnoticed while someone else waits. “I’d like twenty minutes to finish comparing these. Can we start dinner at seven?” gives the other person a dependable expectation without cutting the activity short.",
    fit: "A Collector can become the person who recognizes an unusual case because they remember a similar example from years earlier. Research, archives and specialist support can reward this attention when there is also time to organize what they find.",
    team: "A collection that makes perfect sense to its creator can be hard for a colleague to navigate. Asking a newcomer to locate one example without help reveals where a label or short explanation would make the collection useful to others.",
    friends: {
      view: "Friends may rely on them for a recommendation that fits a very particular taste.",
      action: "Start with one suggestion and the reason for it. A full history of the subject can wait for a second question.",
    },
    partner: {
      view: "A partner may appreciate quiet time spent pursuing different interests in the same room.",
      action: "Agree on a point to reconnect so that companionable silence does not accidentally replace a conversation someone expected.",
    },
    family: {
      view: "Relatives may underestimate the significance of objects that look ordinary to them.",
      action: "Explain which few items have a personal history before a shared space is reorganized.",
    },
    work: {
      view: "Colleagues may seek their help when a familiar explanation fails.",
      action: "Record how the unusual example differs from the current case as well as what the two have in common.",
    },
  },
  "fantasy-cat__R": {
    closeness: "An Artisan may express care by fixing an inconvenience a partner has lived with for months. Before changing a familiar object, asking how the person actually uses it can reveal a small feature they would be sorry to lose.",
    repair: "An extra adjustment that feels worthwhile to the Artisan may mean another evening of waiting for their partner. “It works now. Would you rather use it this weekend or wait for the finish I had in mind?” makes the tradeoff a shared choice.",
    fit: "An Artisan can thrive when they can inspect the result of their work directly. Watching a customer use a prototype often reveals more than a general request for improvement. A clear standard for acceptance helps reserve attention for details that matter in use.",
    team: "A colleague may need a usable version while the Artisan is refining the final one. “This version is ready for testing. Please leave the alignment to me until Friday.” Separating those milestones can prevent unnecessary delay.",
    friends: {
      view: "Friends may value an offer to repair something that would otherwise be discarded.",
      action: "Ask whether the friend wants a quick fix or would like to learn the technique. The answer changes how much time to set aside.",
    },
    partner: {
      view: "A partner may notice the reliability of small improvements around the home.",
      action: "Occasionally explain the intention behind a repair. The other person may otherwise see only a task that needed doing.",
    },
    family: {
      view: "Family members may assume that a skilled person enjoys taking on every repair.",
      action: "Name a realistic limit. “I can look at it on Sunday, but I can’t promise to finish it that day.”",
    },
    work: {
      view: "Teammates may rely on their eye for a flaw that is difficult to describe.",
      action: "Show two versions side by side and identify the difference a user would notice. That makes the standard teachable.",
    },
  },
  "caretaker-dog__N": {
    closeness: "An Attendant may keep a partner’s favorite breakfast on hand for overnight visits. Small preparations can make a place feel like home. Leaving the morning plans open also gives the guest a chance to do something thoughtful in return.",
    repair: "When dinner guests leave, an Attendant may start clearing the table while a partner sees friends to the door. By the time the partner returns, most of the work is done. A request before dinner makes the split clearer. “Could you handle the kitchen tonight?”",
    fit: "An Attendant may spot a missing step by walking through a visitor’s first appointment. A sign at the right entrance can save dozens of phone calls. Roles that allow staff to change the process give those observations lasting value.",
    team: "When someone forgets to prepare a meeting room, an Attendant may quietly step in. The organizer may never discover the gap. “I set up today. Can you put room setup on the host’s checklist for next week?”",
    friends: {
      view: "Friends may remember how easily a gathering runs and have little idea how early the host started.",
      action: "Give a willing friend a whole task. “Could you bring lunch for everyone? I’ll take care of drinks.”",
    },
    partner: {
      view: "A partner may know exactly how the Attendant takes care of others and still be unsure what makes them feel cared for.",
      action: "Name a welcome gesture. “I love it when you make coffee before I get up.”",
    },
    family: {
      view: "Relatives may assume the usual holiday arrangements still suit the person who makes them.",
      action: "Before invitations go out, say which tradition to keep and which job someone else can take.",
    },
    work: {
      view: "Coworkers often bring last-minute requests to the person who already knows what supplies are available.",
      action: "Offer a time that fits the day. “I can check after lunch. The inventory list is here if you need it sooner.”",
    },
  },
  "caretaker-dog__R": {
    closeness: "A Coordinator may turn a passing wish to see a band into tickets, a train reservation and a dinner booking. A surprise can be especially welcome when the couple has already agreed which nights and expenses are open to spontaneity.",
    repair: "A partner who changes the plan on Saturday may see a free afternoon ahead. A Coordinator may be thinking about three reservations to cancel. Making the work visible helps. “I’d enjoy staying in. Could you call the restaurant while I change the tickets?”",
    fit: "A Coordinator may notice that two teams are counting on the same designer for Friday. A shared schedule can expose the conflict while both deadlines are still negotiable. The role works best with access to the people who can change priorities.",
    team: "A colleague asked to organize a workshop may receive a stream of reminders. Agreeing on one checkpoint leaves room for a different method. “Can you confirm the venue by Tuesday? I’ll leave the arrangements to you.”",
    friends: {
      view: "Friends may wait for a proposed itinerary even when they have strong preferences of their own.",
      action: "Collect one suggestion from each person before working out the route.",
    },
    partner: {
      view: "A partner may love having a date on the calendar and miss getting to choose what happens on it.",
      action: "Reserve the evening together and alternate who plans it, including the option of staying home.",
    },
    family: {
      view: "Family members may rely on one person to remember appointments across several households.",
      action: "Ask each household to enter its own dates and flag changes in a shared calendar.",
    },
    work: {
      view: "A team may mistake a detailed schedule for a decision that every deadline is fixed.",
      action: "Mark the dates that can move and explain which handoff depends on the others.",
    },
  },
  "brisk-tiger__N": {
    closeness: "A Coach may remember a partner’s first nervous driving lesson and offer regular practice before the test. Progress can become a source of closeness when the learner gets to choose the pace and celebrate small wins along the way.",
    repair: "After a difficult rehearsal, a Coach may suggest running through the piece again. A partner may have been hoping for a sympathetic ear. “That sounded frustrating. Would you like company on the way home or another try before we go?”",
    fit: "A Coach can thrive when the results of practice are visible. Listening to a trainee’s first and fifth customer calls together can reveal a change in timing that a weekly performance score would miss.",
    team: "A Coach may stay late polishing a demonstration after the team has learned the technique. Naming a stopping point protects preparation time. “Once everyone can do the handoff unaided, we’ll call it a day.”",
    friends: {
      view: "Friends who share a hobby may appreciate a steady practice partner and still want an occasional day off.",
      action: "Ask whether today’s run is for pace or for catching up.",
    },
    partner: {
      view: "A partner may hear the next suggestion more clearly than the praise that came before it.",
      action: "Let a compliment stand on its own. “I loved the way you opened that speech.”",
    },
    family: {
      view: "Relatives may bring up a new skill in passing and find themselves signed up for a lesson.",
      action: "Wait for an invitation before setting a practice schedule or buying equipment.",
    },
    work: {
      view: "New colleagues may copy the Coach’s long hours as closely as they copy the technique.",
      action: "Describe when to stop practicing and show what an acceptable first attempt looks like.",
    },
  },
  "brisk-tiger__R": {
    closeness: "When a trip falls apart, a Manager may find a room and arrange transport before anyone has unpacked. Once the immediate problem is settled, a pause gives both partners a chance to say what they still want from the weekend.",
    repair: "A partner describing a dispute with a landlord may hear a plan for tomorrow’s phone call before finishing the story. A Manager can return the decision to them. “What outcome would you like? I can sit with you while you call.”",
    fit: "A Manager may be at ease running a busy shift where a late delivery affects several departments. Clear authority to reassign staff helps. A short review afterward can reveal why the same emergency keeps landing on one desk.",
    team: "Stepping in midway through a colleague’s difficult call may resolve the issue and leave the colleague unsure who owns the account. “Would you like me to join for the pricing question and then hand back to you?”",
    friends: {
      view: "Friends may look to the Manager when plans break down, even on a day the Manager hoped to relax.",
      action: "Ask someone else to choose the backup plan before the group sets off.",
    },
    partner: {
      view: "A partner may see calm coordination during a move and miss how much effort it takes.",
      action: "Once the boxes arrive, share one worry and ask for a specific kind of help.",
    },
    family: {
      view: "Relatives may accept a quick decision in a crisis and want more say in the longer arrangement.",
      action: "Set a time to revisit temporary decisions when everyone can take part.",
    },
    work: {
      view: "A team may keep routing routine problems to the person who handled the last emergency.",
      action: "Write down one decision colleagues can make independently and when to bring it back.",
    },
  },
  "earnest-elephant__N": {
    closeness: "An Idealist may notice that one partner always travels farther to meet. Suggesting a place halfway can signal care. Asking which journey actually feels easier may reveal that a longer direct train is preferable to a short trip with two changes.",
    repair: "A missed turn at cooking dinner can feel like a larger failure to an Idealist who values fairness. A specific repair keeps the conversation manageable. “I forgot tonight. I’ll order dinner now. Would swapping our Thursday shifts help?”",
    fit: "An Idealist may question why a useful training session is always held when part-time staff are away. A trial at a second time gives the team a way to see whose participation changes before revising the whole program.",
    team: "When a proposal falls short of an important principle, an Idealist may keep revising it alone. Sharing the unresolved choice can bring in useful perspectives. “We can cover two locations this month. How should we choose them?”",
    friends: {
      view: "A friend who cannot afford the usual night out may appreciate an inexpensive invitation that needs no explanation.",
      action: "Suggest a picnic from the start so nobody has to request a cheaper option.",
    },
    partner: {
      view: "A partner may agree with a shared goal and have a different idea of what counts as a fair contribution.",
      action: "Ask which task felt heaviest this week before dividing the next round.",
    },
    family: {
      view: "Family members may hear criticism in a suggestion intended to make a tradition more inclusive.",
      action: "Start with what everyone enjoys, then ask about one adjustment for the next gathering.",
    },
    work: {
      view: "Coworkers may support the Idealist’s aim while wondering how much change is possible this quarter.",
      action: "Give the first step a date and name the question it will answer.",
    },
  },
  "earnest-elephant__R": {
    closeness: "A Guardian may meet a partner’s late train every week without mentioning it. Familiar rituals can carry a great deal of affection. Saying “I like those ten minutes walking home together” gives the gesture a meaning a partner can hear.",
    repair: "When a promise becomes difficult to keep, a Guardian may spend hours looking for a solution before saying anything. An early update gives a partner options. “My shift may run over. I’ll know by four. Shall we keep dinner flexible?”",
    fit: "A Guardian may enjoy maintaining a service that people count on every morning. A careful record of small changes helps colleagues trace a problem quickly. Teams that review preventive work can recognize the value of a quiet week.",
    team: "A Guardian may accept a recurring duty until it quietly becomes permanent. A clear review date can make the commitment sustainable. “I can cover Fridays through May. Let’s agree on the summer rotation next week.”",
    friends: {
      view: "Friends may take a dependable weekly call as a sign that the Guardian always has time to listen.",
      action: "On a busy day, offer a shorter call and a definite time to catch up.",
    },
    partner: {
      view: "A partner may recognize acts of loyalty yet still wonder what the Guardian enjoyed about a day together.",
      action: "Mention one moment worth repeating on the way home.",
    },
    family: {
      view: "Relatives may expect a longstanding promise to hold even after circumstances change.",
      action: "Let people know as soon as plans change and offer something smaller you can follow through on.",
    },
    work: {
      view: "Colleagues may see a reliable routine without knowing which details keep it running.",
      action: "Walk a backup through one ordinary shift and let them run the next one.",
    },
  },
  "steady-turtle__N": {
    closeness: "A High-Flyer may start browsing longer hiking routes on the train home from a couple’s first summit. A partner may still be savoring the view. Choosing a favorite photo together gives the day a place of its own.",
    repair: "When a shared savings goal comes within reach, a High-Flyer may suggest increasing it. A partner may have made plans around the original amount. “We’re nearly there. What were you looking forward to doing once we hit it?”",
    fit: "A High-Flyer may thrive on a series of measurable challenges, such as shortening the wait for a first appointment. Keeping the original target visible helps the team recognize success even as more ambitious improvements come into view.",
    team: "A stretch goal mentioned casually by a High-Flyer may sound like a new deadline to colleagues. A distinction helps. “Friday is our commitment. Wednesday would give us time for an extra trial if things go smoothly.”",
    friends: {
      view: "Friends may enjoy an ambitious group project and have different amounts of time to give it.",
      action: "Offer a one-day role alongside the longer commitment.",
    },
    partner: {
      view: "A partner may be proud of a promotion and curious about what the new pace means for evenings together.",
      action: "Discuss one routine to protect before accepting extra responsibilities.",
    },
    family: {
      view: "Relatives who ask about an achievement may hear mostly about the next challenge.",
      action: "Share one detail about what it took to get here before describing the next step.",
    },
    work: {
      view: "Teammates may struggle to tell when a piece of work is ready if the standard keeps rising.",
      action: "Agree on the conditions for delivery and record later improvements separately.",
    },
  },
  "steady-turtle__R": {
    closeness: "A Survivor may turn a canceled anniversary trip into dinner at home within minutes. A partner can appreciate the rescue and still feel disappointed. Acknowledging what both had looked forward to can make room for enjoyment of the new plan.",
    repair: "After an argument, a Survivor may resume ordinary conversation quickly. A partner may wonder whether the issue is settled. “I’m glad we’re talking again. I still want to work out what we’ll do next time. Can we talk after dinner?”",
    fit: "A Survivor may be effective when a supplier withdraws days before an event. Finding a workable substitute keeps the project moving. A lighter assignment afterward gives the person who carried the disruption time to recover.",
    team: "A quick recovery can make an expensive workaround look easy to repeat. A Survivor can give colleagues a fuller picture. “We met the deadline, but two people lost a day of other work. What could we arrange in advance?”",
    friends: {
      view: "Friends may see a joke about a tough week as a sign that the strain has passed.",
      action: "Ask for company directly. “I’m getting through it. A walk together would still help.”",
    },
    partner: {
      view: "A partner may learn about a setback only after the Survivor has already handled it.",
      action: "Share a brief update while things are unsettled, including whether advice would be useful.",
    },
    family: {
      view: "Relatives may call on the same person whenever a plan falls through.",
      action: "Suggest a backup person for the next occasion while everyone remembers what was involved.",
    },
    work: {
      view: "Managers may remember the successful recovery more readily than the work it displaced.",
      action: "Bring the postponed tasks to the next planning meeting and agree on new dates.",
    },
  },
  "smiley-panda__N": {
    closeness: "A Director may draw a new partner into a crowded gathering by telling a story they can finish together. A quiet check afterward can reveal whether the partner enjoyed the attention or would prefer a smaller introduction next time.",
    repair: "When a difficult conversation goes quiet, a Director may reach for a joke. A partner may be gathering the courage to say more. “I got nervous and changed the subject. What were you about to say?”",
    fit: "A Director may notice a workshop losing energy and switch from a presentation to a live demonstration. Room to adapt helps, especially when a colleague can handle timing and notes while the Director follows the audience.",
    team: "When laughter follows a tense exchange, a Director may assume the disagreement has passed. A brief return to the decision can surface unresolved concerns. “Before we move on, which part of the proposal still worries you?”",
    friends: {
      view: "Friends may rely on the Director to get everyone talking at the start of a party.",
      action: "Ask another regular to welcome arrivals so there is time for a longer conversation with one friend.",
    },
    partner: {
      view: "A partner may see an animated host all evening and be surprised by the silence on the way home.",
      action: "Mention the need to unwind. “I had fun. I’d love a quiet ride back.”",
    },
    family: {
      view: "Family members may welcome a lighter mood while still wanting an awkward subject addressed.",
      action: "Ask the person who raised it whether to continue now or return to it privately.",
    },
    work: {
      view: "Coworkers may remember an engaging discussion and leave with different ideas about what was decided.",
      action: "Close by inviting someone else to summarize the decision in their own words.",
    },
  },
  "smiley-panda__R": {
    closeness: "An Optimist may turn a rainy beach day into a tour of neighborhood cafés. A partner who likes a little certainty can enjoy the detour more easily when the two have agreed on a time to head home.",
    repair: "A casual “We’ll figure it out” may sound reassuring to an Optimist and leave a partner wondering who will book the last train. Taking responsibility for one detail can help. “I’ll check the return times and send you our options before lunch.”",
    fit: "An Optimist may be comfortable guiding customers through a last-minute change of venue. Keeping a short list of confirmed details nearby allows a warm, flexible response without promising a seat or a service that may be unavailable.",
    team: "A colleague who points out a delay may want help revising the schedule. An Optimist can acknowledge the cost before offering alternatives. “That leaves you a day short. Which task could I take over?”",
    friends: {
      view: "Friends may enjoy an open invitation yet hesitate to set out without a meeting point.",
      action: "Send one firm detail early. “I’ll be at the south gate at noon, rain or shine.”",
    },
    partner: {
      view: "A partner may welcome a change of plans more readily when the reason for the original plan is understood.",
      action: "Ask what mattered most about the evening before suggesting a substitute.",
    },
    family: {
      view: "Relatives may take an enthusiastic response to an invitation as confirmation of attendance.",
      action: "Check the calendar and give a definite answer by an agreed time.",
    },
    work: {
      view: "A team may find the Optimist’s confidence encouraging while still needing to know which risks remain.",
      action: "Pair the encouraging update with one unresolved question and the name of the person checking it.",
    },
  },
  "playful-raccoon__N": {
    closeness: "A Pioneer may suggest taking a pottery class after passing a studio on a walk. Trying one session together gives a partner a chance to discover what they enjoy before either person commits to a whole term.",
    repair: "A new invitation can catch a Pioneer’s interest just as a familiar date approaches. A partner may have been counting on that time. “I’d like to try this. Is there another evening we could go without moving our plans?”",
    fit: "A Pioneer may learn more from testing a rough idea with three customers than from another planning session. A role with short trials and a clear path for promising results can keep useful discoveries alive after the novelty fades.",
    team: "A teammate may inherit a promising experiment without knowing what has already failed. A Pioneer can make the handoff useful with a brief demonstration. “Here’s the version that worked, the one we dropped and the question I’d test next.”",
    friends: {
      view: "Friends may enjoy unexpected invitations and feel less comfortable making a decision on the spot.",
      action: "Share the booking deadline and give friends room to decline without holding up the plan.",
    },
    partner: {
      view: "A partner may remember the half-finished garden each time a new weekend project comes up.",
      action: "Choose one small piece to finish together before buying supplies for another project.",
    },
    family: {
      view: "Family members may need advance notice to join a spontaneous outing, especially when travel is involved.",
      action: "Set aside a date early and keep the destination open until closer to the day.",
    },
    work: {
      view: "Colleagues may struggle to distinguish an interesting possibility from a project the Pioneer has agreed to lead.",
      action: "State how much time the trial gets and who decides whether it continues.",
    },
  },
  "playful-raccoon__R": {
    closeness: "A Challenger may be the first to suggest moving in together and arrive with several apartments to view. A partner may still be considering the idea itself. Talking about what each person wants from a shared home can come before the search.",
    repair: "During a disagreement, a Challenger may ask for a decision while the other person is still sorting out a reaction. A pause with a clear return time can suit both. “Can we think it over tonight and talk tomorrow after breakfast?”",
    fit: "A Challenger may excel when a stalled project needs someone to make a difficult call. Knowing which decisions are reversible helps them act promptly on a trial and allow more time for choices that affect the whole team.",
    team: "In a meeting, a Challenger’s early preference may become the default before others speak. Asking for objections can be easier after a moment of individual thought. “Take a minute to write down what could go wrong with this option.”",
    friends: {
      view: "Friends may follow a confident suggestion even when someone would prefer an easier route.",
      action: "Ask everyone about distance and pace before picking the trail.",
    },
    partner: {
      view: "A partner may hear a firm preference as the end of a conversation the Challenger considers open.",
      action: "Add an explicit invitation. “I’m leaning toward Sunday. What would work better for you?”",
    },
    family: {
      view: "Relatives may defer to the quickest decision maker and raise concerns later in private.",
      action: "Give everyone affected by the choice a chance to answer before confirming it.",
    },
    work: {
      view: "A colleague who asks for more time may have information that could change the decision.",
      action: "Ask what they expect to learn and when it will be available.",
    },
  },
  "gentle-koala__N": {
    closeness: "An Aesthete may choose a quiet corner table because a partner enjoys long conversations. If the room feels uncomfortably cold, asking to move gives both people a chance to find a place where they can settle in.",
    repair: "An Aesthete may agree to a busy evening and grow quieter as the noise builds. A partner could read the change as disappointment in the date. “I’m enjoying being with you. Could we take dessert somewhere quieter?”",
    fit: "An Aesthete may notice that glare makes a beautifully printed menu difficult to read. Testing materials under ordinary lighting can turn that sensitivity into a useful design decision, especially when there is time to compare samples in the actual space.",
    team: "A colleague may hear “It feels a little off” and be unsure what to change. An Aesthete can point to the exact moment of discomfort. “I lose my place where these lines crowd together. Could we try wider spacing?”",
    friends: {
      view: "Friends may assume a familiar venue suits everyone when the Aesthete rarely suggests a change.",
      action: "Send a specific alternative with the invitation. “The courtyard is lovely in the afternoon. Shall we meet there?”",
    },
    partner: {
      view: "A partner may notice the care that goes into a shared space and know little about the Aesthete’s own preferences.",
      action: "Choose one feature together and explain why it matters to each person.",
    },
    family: {
      view: "Relatives may plan a full day of visits without realizing how much a short break would help.",
      action: "Build in a walk between visits and tell the hosts when to expect you back.",
    },
    work: {
      view: "Coworkers may overlook the effort involved in catching small inconsistencies before a presentation.",
      action: "Show one example at the start of the review so others can check for the same issue.",
    },
  },
  "gentle-koala__R": {
    closeness: "A Connoisseur who says little over dinner may light up when a favorite song comes on. Playing a partner one particular passage and asking what they hear can turn a private pleasure into a shared conversation.",
    repair: "A partner sharing a favorite film may hear a detailed critique when they hoped to share a memory. A Connoisseur can start with curiosity. “You said you watched this every summer. Who did you usually watch it with?”",
    fit: "A Connoisseur may enjoy comparing several versions of a recording to find the one where the voice carries clearly. Work that rewards close comparison is especially satisfying when the final choice has a real audience and a clear purpose.",
    team: "An experienced Connoisseur may hear a difference that a new colleague struggles to identify. Playing two samples side by side gives the listener a reference. “Listen to the last word in each line. Which version is easier to follow?”",
    friends: {
      view: "Friends may hesitate to recommend something to a person with such well-developed tastes.",
      action: "Tell a friend what made their recommendation interesting, even if it falls outside familiar preferences.",
    },
    partner: {
      view: "A partner may want the story behind a treasured object more than a full account of how it was made.",
      action: "Begin with where it came from and why it has stayed with you.",
    },
    family: {
      view: "Relatives may find it hard to choose a gift for someone with very specific preferences.",
      action: "Suggest a shared visit to a favorite shop or a few items that would be welcome.",
    },
    work: {
      view: "Coworkers may treat a personal preference as a quality requirement when it comes from an experienced reviewer.",
      action: "Explain which difference matters to the customer and where either choice would work.",
    },
  },
  "solo-hedgehog__N": {
    closeness: "A Detective may notice that a partner always takes the longer route past a bookshop. Suggesting a visit can feel personal, especially when the invitation leaves room for a simpler explanation, such as enjoying the shade along that street.",
    repair: "A Detective may replay a brief reply for hours before asking what it meant. By then a small uncertainty can feel significant. A neutral question keeps the possibilities open. “We ended the call quickly. Was there something else you wanted to cover?”",
    fit: "A Detective may enjoy tracing why an order appears twice in one report and only once in another. Uninterrupted time to follow the records helps, along with a clear point at which to share an early finding.",
    team: "A Detective may wait for complete evidence while colleagues continue working from a questionable assumption. A provisional update can prevent wasted effort. “I found two duplicate entries. I’m checking whether the rest of the file is affected.”",
    friends: {
      view: "Friends may appreciate a perceptive listener and wonder about the Detective’s own experiences.",
      action: "Offer one detail from your week before asking the next follow-up question.",
    },
    partner: {
      view: "A partner may read an evening spent alone as a response to something that happened earlier.",
      action: "Explain the need for time to think and suggest when to reconnect.",
    },
    family: {
      view: "Relatives may expect an instant opinion when a complicated family question comes up over dinner.",
      action: "Name the detail you want to check and offer to call once you have it.",
    },
    work: {
      view: "A quiet reviewer may notice an inconsistency just as a meeting ends.",
      action: "Flag the observation in the room and follow up with the supporting example afterward.",
    },
  },
  "solo-hedgehog__R": {
    closeness: "A Maverick may enjoy a Sunday when each partner follows a separate interest and the two meet for dinner. A firm meeting time can make that independence feel comfortable for a partner who likes having something together to look forward to.",
    repair: "A Maverick may wait until the day of a concert to decide whether to go. A partner holding two tickets has fewer options as the evening approaches. “I’ll decide by Wednesday so you have time to invite someone else.”",
    fit: "A Maverick may find an unexpected way to complete a repair using materials already on hand. Work with a clear outcome and freedom over the method can suit that resourcefulness, especially when someone checks the result under normal conditions.",
    team: "A Maverick who works independently may surface with a finished draft just as a colleague starts a backup version. A short update can prevent duplication. “I’ve got the draft covered. I’ll send it at three for your comments.”",
    friends: {
      view: "Friends may assume a slow reply means little interest in joining the group.",
      action: "Acknowledge the invitation early and say when a definite answer will follow.",
    },
    partner: {
      view: "A partner may enjoy an unplanned day and still want a say in how it ends.",
      action: "Agree on one shared activity before heading off in different directions.",
    },
    family: {
      view: "Relatives may interpret a short visit as a sign that the occasion matters less to the Maverick.",
      action: "Tell the host which part you especially want to be there for and when you’ll leave.",
    },
    work: {
      view: "Colleagues may have trouble repeating a successful workaround once the Maverick moves on.",
      action: "Leave a brief example showing what changed and when the original method still works.",
    },
  },
} satisfies Record<ThirtyTwoTypeId, PaidInsight>;
