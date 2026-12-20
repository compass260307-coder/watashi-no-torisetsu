import type { BigFiveDimension } from "@/lib/types";
import type { ThirtyTwoTypeId } from "@/lib/thirty-two-types";

export const EN_RESULT_COPY = {
  metadataTitle: "My Personality Result | Alice Personalities",
  metadataDescription:
    "Your free Big Five personality result, explained through one of 32 character types.",
  heroLabel: "My personality type is",
  axesTitle: "My personality across five dimensions",
  axesDescription:
    "Each scale shows which side feels more natural to you right now. Neither side is better or worse.",
  restart: "Take the test again",
  allTypes: "Explore all 32 types",
  home: "Home",
} as const;

export type EnResultTypeCopy = {
  name: string;
  animal: string;
  essence: string;
  oneLiner: string;
};

export const EN_RESULT_TYPES: Record<ThirtyTwoTypeId, EnResultTypeCopy> = {
  "quiet-owl__N": { name: "Radiant Parakeet", animal: "Parakeet", essence: "Poet", oneLiner: "You find words for feelings that are hard to express." },
  "quiet-owl__R": { name: "Steady Eagle", animal: "Eagle", essence: "Sage", oneLiner: "A few calm words from you can help someone see what matters." },
  "seeker-wolf__N": { name: "Swift Swallow", animal: "Swallow", essence: "Theorist", oneLiner: "One good question can keep you happily exploring an idea for hours." },
  "seeker-wolf__R": { name: "Cool Hawk", animal: "Hawk", essence: "Strategist", oneLiner: "You think several steps ahead before choosing your next move." },
  "dreamer-rabbit__N": { name: "Friendly Penguin", animal: "Penguin", essence: "Dreamer", oneLiner: "You can picture a kinder way for a story to end." },
  "dreamer-rabbit__R": { name: "Graceful Swan", animal: "Swan", essence: "Expressive Soul", oneLiner: "You have a style of your own, down to the smallest details." },
  "fantasy-cat__N": { name: "Curious Crow", animal: "Crow", essence: "Collector", oneLiner: "You spot treasures in places other people walk right past." },
  "fantasy-cat__R": { name: "Easygoing Pelican", animal: "Pelican", essence: "Artisan", oneLiner: "You’ll take the time to get a detail just right, even if only you will notice." },
  "caretaker-dog__N": { name: "Caring Rabbit", animal: "Rabbit", essence: "Attendant", oneLiner: "You notice small changes in people and offer support before they ask." },
  "caretaker-dog__R": { name: "Dependable Dog", animal: "Dog", essence: "Coordinator", oneLiner: "People learn they can count on you because you keep showing up." },
  "brisk-tiger__N": { name: "Driven Elephant", animal: "Elephant", essence: "Coach", oneLiner: "You help turn a big goal into something people can practice every day." },
  "brisk-tiger__R": { name: "Grounded Bear", animal: "Bear", essence: "Manager", oneLiner: "When the pressure builds, you help the group stay calm and get back on track." },
  "smiley-panda__N": { name: "Cheerful Fox", animal: "Fox", essence: "Director", oneLiner: "You know how to break the tension and put people at ease." },
  "smiley-panda__R": { name: "Relaxed Squirrel", animal: "Squirrel", essence: "Optimist", oneLiner: "Even after a rough day, you can usually think of something to look forward to." },
  "playful-raccoon__N": { name: "Playful Cheetah", animal: "Cheetah", essence: "Pioneer", oneLiner: "You’re often the first to try something new, and you make it look like fun." },
  "playful-raccoon__R": { name: "Bold Tiger", animal: "Tiger", essence: "Challenger", oneLiner: "When others hesitate, you’re willing to take the first step." },
  "sparkle-dolphin__N": { name: "Shimmering Jellyfish", animal: "Jellyfish", essence: "Companion", oneLiner: "You notice when a friend wants to try something new but could use some company." },
  "sparkle-dolphin__R": { name: "Cool-Headed Dolphin", animal: "Dolphin", essence: "Leader", oneLiner: "You listen to what each person wants and find a goal people can share." },
  "ambition-lion__N": { name: "Gentle Swordfish", animal: "Swordfish", essence: "Conductor", oneLiner: "You see how the pieces fit together and who would enjoy each part." },
  "ambition-lion__R": { name: "Majestic Orca", animal: "Orca", essence: "General", oneLiner: "You keep the bigger picture in mind when the group needs a decision." },
  "idea-monkey__N": { name: "Dreamy Clownfish", animal: "Clownfish", essence: "Journalist", oneLiner: "You find the detail that makes someone else’s story feel personal." },
  "idea-monkey__R": { name: "Easygoing Seal", animal: "Seal", essence: "Festival Star", oneLiner: "You can turn an ordinary get-together into a celebration." },
  "whim-fox__N": { name: "Free-Spirited Octopus", animal: "Octopus", essence: "Rhetorician", oneLiner: "You have a way of making people curious about a view they don’t share." },
  "whim-fox__R": { name: "Independent Shark", animal: "Shark", essence: "Revolutionary", oneLiner: "You question old habits and show people a different way to do things." },
  "earnest-elephant__N": { name: "Pure-Hearted Unicorn", animal: "Unicorn", essence: "Idealist", oneLiner: "You keep asking how things could be a little fairer or kinder." },
  "earnest-elephant__R": { name: "Steadfast Dragon", animal: "Dragon", essence: "Guardian", oneLiner: "You stand up for what matters to you, even when it’s difficult." },
  "steady-turtle__N": { name: "Aspiring Pegasus", animal: "Pegasus", essence: "High-Flyer", oneLiner: "You quietly set your sights a little higher each time you reach a goal." },
  "steady-turtle__R": { name: "Resilient Phoenix", animal: "Phoenix", essence: "Survivor", oneLiner: "After a setback, you find a way to try again." },
  "gentle-koala__N": { name: "Thoughtful Angel", animal: "Angel", essence: "Aesthete", oneLiner: "Few things make you happier than seeing someone you care about happy." },
  "gentle-koala__R": { name: "Immovable Golem", animal: "Golem", essence: "Connoisseur", oneLiner: "You like to take your time and savor the details of what you love." },
  "solo-hedgehog__N": { name: "Shy Ghost", animal: "Ghost", essence: "Detective", oneLiner: "You often catch the one detail no one else has mentioned." },
  "solo-hedgehog__R": { name: "Carefree Skeleton", animal: "Skeleton", essence: "Maverick", oneLiner: "You’re comfortable choosing your own path, even when it surprises people." },
};

export type EnResultAxis = {
  dim: BigFiveDimension;
  title: string;
  left: string;
  right: string;
  color: string;
  lowDescription: string;
  highDescription: string;
};

export const EN_RESULT_AXES: readonly EnResultAxis[] = [
  { dim: "O", title: "Openness", left: "Practical", right: "Exploratory", color: "#E4AE3A", lowDescription: "You tend to trust familiar ideas and methods you’ve seen work firsthand.", highDescription: "You are drawn to new ideas, experiences, and different ways of seeing things." },
  { dim: "C", title: "Conscientiousness", left: "Flexible", right: "Organized", color: "#88619A", lowDescription: "You adapt to the moment instead of forcing everything into a fixed plan.", highDescription: "You like to structure your goals and feel satisfied when you follow through." },
  { dim: "E", title: "Extraversion", left: "Reserved", right: "Outgoing", color: "#4298B4", lowDescription: "You recharge through quiet time and prefer a few deeper relationships.", highDescription: "Conversation and shared activity energize you and sharpen your thinking." },
  { dim: "A", title: "Agreeableness", left: "Independent", right: "Cooperative", color: "#33A474", lowDescription: "You care about others and feel comfortable making up your own mind.", highDescription: "You notice how people feel and look for a solution everyone can live with." },
  { dim: "N", title: "Emotional sensitivity", left: "Steady", right: "Sensitive", color: "#F25E62", lowDescription: "You tend to regain your balance quickly when something unexpected happens.", highDescription: "You notice subtle emotional changes and think deeply about what matters." },
];
