// 相性解説・シーン別コピー (ルールベース・LLM不使用＝B-1思想)
//
// compat() の % / ★ / サマリーはそのまま。詳細ブロックを「4シーン23パターン」に拡張する。
// ランタイムはテーブル直引きのみ (静的維持)。軸状態は既存 parseAxes を再利用して導出。
//
// シーンと主役2軸:
//   love   恋愛では   ... A × N
//   friend 友情では   ... O × E
//   work   一緒に働くと ... C × E
//   clash  すれ違うとき ... N × O
//
// 軸状態:
//   A/N (3値): 両＋=both / 片＋=one / 両−=none  (2タイプの当該boolの合計 count∈{2,1,0})
//   O/C/E (2値): 一致=match / 不一致=diff

import type { AppResultLocale } from "@/i18n/result";
import { thirtyTwoType, type ThirtyTwoTypeId } from "./thirty-two-types";
import { parseAxes, type AxisKey } from "./aisho-compat";

export type SceneKey = "love" | "friend" | "work" | "clash";

export interface SceneLine {
  key: SceneKey;
  label: string;
  text: string;
}

type Tri = "both" | "one" | "none";
type Bi = "match" | "diff";

function tri(a: boolean, b: boolean): Tri {
  const c = (a ? 1 : 0) + (b ? 1 : 0);
  return c === 2 ? "both" : c === 1 ? "one" : "none";
}
function bi(a: boolean, b: boolean): Bi {
  return a === b ? "match" : "diff";
}

// love: キー = A状態_N状態
// 日本語は、自己診断・友達診断の結果ページと同じ説明書調 (です・ますで短く言い切る)。表記は「ふたり」。
const LOVE: Record<string, string> = {
  both_none:
    "ふたりとも思いやりが深く、情緒も安定しています。「言わなくても察してくれる」と「言えばちゃんと聞いてくれる」が両方そろった、安心して寄りかかれる関係です。ドラマのような波乱は少なめですが、そのぶんずっと居心地がいいふたりです。",
  both_one:
    "やさしさは申し分ないふたりです。片方の気持ちが揺れた日も、もう片方がどっしり受け止めるので、大きくこじれにくいバランスです。「今日ちょっと無理」を素直に言えるようになると、さらに安定します。",
  both_both:
    "お互いを想う気持ちは満点です。ただ、ふたりとも繊細なので、「嫌われたかも」という不安が同時に膨らむと、やさしさが空回りします。モヤモヤは一人で抱えず、その日のうちに言葉にするのが長続きのコツです。",
  one_none:
    "片方のまめなやさしさが、この関係の土台です。受け取る側も情緒が安定しているので、重くならず穏やかに続きます。ただ、「やってもらって当たり前」になると土台が痩せます。「ありがとう」はこまめに伝えてください。",
  one_one:
    "片方のやさしさと安定感が、もう片方の揺れをそっと包む関係です。守る側と守られる側がはっきりしているので、落ち着きます。ときどき役割を交代して、支える側を甘えさせると絆が深まります。",
  one_both:
    "やさしさの担当が一人に集中しやすく、しかもふたりとも繊細です。不安が重なる前に「今こう感じてる」を小出しにする練習をしておくと、ぐっと安定します。頼るのは弱さではなく、信頼の証です。",
  none_none:
    "お互い率直で、情緒も安定しています。ベタベタしない、さっぱりした距離感が心地いい、大人な関係です。ロマンチックな演出は少なめでも、居心地は抜群です。記念日だけはカレンダーに入れておいてください。",
  none_one:
    "遠慮なくものを言い合える、気楽なふたりです。ただ、片方が落ち込んでいる日は、正論より先に「おつかれ」の一言をかけてください。それだけで空気が一気にやわらぎます。",
  none_both:
    "率直さと繊細さが同居する組み合わせです。悪気のない一言が思った以上に刺さることがあるので、言葉選びは丁寧にしてください。そこさえ守れば、率直に話せる貴重な相手です。",
};

// friend: キー = O状態_E状態
const FRIEND: Record<string, string> = {
  match_diff:
    "見ている世界が近く、片方は場を回す側、もう片方はじっくり深める側です。役割がきれいに分かれるので、グループにいてもふたりでいてもうまく回る名コンビです。飽きがこない、長く続くタイプの友情です。",
  match_match:
    "興味の方向がそっくりで、テンションの上がるポイントも同じです。「それな」が止まらない、一緒にいていちばんラクな友達です。新しい遊びも「とりあえずふたりでやってみる?」で即決できます。",
  diff_diff:
    "価値観も社交スタイルも違う、正反対に見えるふたりです。だからこそ、自分ひとりでは行かない場所や、出会わない考えに連れて行ってくれます。世界を広げてくれる、刺激型の友情です。",
  diff_match:
    "ノリとテンションはばっちり合い、興味の方向だけが違うふたりです。「一緒にいると楽しいけれど、深い話はまだ」という距離感になりやすい組み合わせです。共通の趣味をひとつ見つけると、一気に親友になります。",
};

// work: キー = C状態_E状態
const WORK: Record<string, string> = {
  match_diff:
    "段取りの感覚が近く、外に出て回す人と中で詰める人が自然に決まる、安定したチームです。お互いの持ち場を信頼して任せられるので、グループワークでも文化祭でも力を発揮します。",
  match_match:
    "計画のペースもテンションも近く、息を合わせて一気に進められるふたりです。会議が雑談にならず、雑談が企画になります。似た者同士なので、抜けやすい視点だけ外から借りると完璧です。",
  diff_diff:
    "片方はきっちり計画派、片方はまず動く勢い派です。放っておくとイライラの種になりますが、「考える担当」と「動く担当」に分けると、お互いの弱点を消し合う凸凹コンビになります。",
  diff_match:
    "ノリは合い、作業ペースだけがずれるふたりです。楽しく始まって締め切り前に焦るパターンになりやすいので、最初に締め切りと段取りだけ決めてください。それさえあれば、楽しくて速いコンビです。",
};

// clash: キー = N状態_O状態
const CLASH: Record<string, string> = {
  none_match:
    "ふたりとも動じにくく、価値観の根っこも同じです。もめても感情のぶつけ合いにならず、「で、どうする?」とすぐ前向きな話し合いに戻れます。ケンカが長引かない、修復力の高い組み合わせです。",
  none_diff:
    "意見はぶつかっても、ふたりとも冷静さを失わないタイプです。価値観の違いも「そういう考えもあるか」と擦り合わせられます。大崩れしにくいので、違いをむしろ面白がってください。",
  one_match:
    "片方がカッとなったり落ち込んだりしても、根っこの価値観は共有しているふたりです。揺れている間は正論をぶつけず、落ち着くのを待ってから話してください。それで元どおりになれます。",
  one_diff:
    "片方の感情の揺れと価値観の違いが同時に来ると、こじれやすい組み合わせです。熱いうちに決着をつけようとせず、一度離れて頭を冷やしてください。時間を置けば、あっさり仲直りできます。",
  both_match:
    "どちらも傷つきやすいですが、根っこは同じ方向を向いています。感情が高ぶった夜に長文を送るのは我慢して、一晩おいてから話してください。翌朝には、怒っていた理由が小さく見えます。",
  both_diff:
    "感情が揺れやすいふたりが違う価値観でぶつかると、長引きます。平和なうちに「ケンカしたら1日おいてから話す」をルールにしておくと効きます。ルールがあるだけで、安心感が変わります。",
};

const LOVE_KO: Record<string, string> = {
  both_none:
    "두 사람 모두 배려가 깊고 정서도 안정적이에요. “말하지 않아도 알아줘요”와 “말하면 제대로 들어줘요”를 모두 갖춘, 안심하고 기댈 수 있는 관계예요. 드라마 같은 굴곡은 적지만 그만큼 오래도록 편안해요.",
  both_one:
    "다정함은 흠잡을 데 없는 두 사람이에요. 한 사람의 마음이 흔들리는 날에도 다른 한 사람이 든든하게 받아 줘 크게 꼬이기 어려운 균형이에요. “오늘은 조금 힘들어”라고 솔직히 말할 수 있게 되면 더없이 강한 사이가 돼요.",
  both_both:
    "서로를 아끼는 마음은 만점이에요. 다만 두 사람 모두 섬세해서 “혹시 나를 싫어하나?”라는 불안이 동시에 커지면 다정함이 헛돌 수 있어요. 답답함을 혼자 품지 않고 그날 안에 말하는 것이 오래가는 비결이에요.",
  one_none:
    "한 사람의 세심한 다정함이 이 관계의 토대예요. 받는 사람도 정서가 안정적이라 부담스럽지 않고 잔잔하게 이어져요. 다만 호의를 당연하게 여기면 토대가 약해지니 고맙다는 말은 자주 건네 주세요.",
  one_one:
    "한 사람의 다정함과 안정감이 다른 사람의 흔들림을 포근히 감싸는 관계예요. 지키는 사람과 기대는 사람의 역할이 분명해 오히려 편안해요. 가끔 역할을 바꿔 늘 지지하던 사람도 마음껏 기대게 해 주면 유대가 깊어져요.",
  one_both:
    "상대를 배려하는 역할이 한 사람에게 쏠리기 쉬운데, 두 사람 모두 섬세한 편이에요. 불안이 겹치기 전에 “지금 나는 이렇게 느껴”라고 조금씩 말하는 연습을 하면 관계가 훨씬 안정돼요. 기대는 건 약함이 아니라 신뢰의 증거예요.",
  none_none:
    "서로 솔직하고 정서도 안정적이에요. 지나치게 달라붙지 않는 담백한 거리가 편안한 어른스러운 관계예요. 로맨틱한 연출은 적어도 함께 있는 느낌은 최고예요. 기념일만큼은 달력에 적어 두세요.",
  none_one:
    "거리낌 없이 말할 수 있어 편한 두 사람이에요. 다만 한 사람이 지친 날에는 정답보다 먼저 “오늘 고생했어”라고 말해 주세요. 그 한마디만으로 분위기가 단숨에 부드러워져요.",
  none_both:
    "솔직함과 섬세함이 함께 있는 조합이에요. 악의 없는 말도 생각보다 깊이 꽂힐 수 있으니 표현만은 신중하게 골라 주세요. 반대로 이것만 지키면 마음을 숨기지 않고 이야기할 수 있는 소중한 상대예요.",
};

const FRIEND_KO: Record<string, string> = {
  match_diff:
    "바라보는 세계는 비슷하지만 한 사람은 분위기를 이끌고 다른 사람은 이야기를 깊게 만들어요. 역할이 자연스럽게 나뉘어 여럿이 있을 때도 둘만 있을 때도 잘 맞는 명콤비예요. 쉽게 질리지 않고 오래 이어지는 우정이에요.",
  match_match:
    "관심의 방향도, 신나는 지점도 꼭 닮았어요. 공감이 끊이지 않아 함께 있을 때 가장 편한 친구예요. 새로운 놀이도 “일단 우리 둘이 해 볼까?”라는 말 한마디로 바로 시작할 수 있어요.",
  diff_diff:
    "가치관도 사교 방식도 달라 정반대로 보이는 두 사람이에요. 하지만 그래서 혼자였다면 가지 않았을 곳과 만나지 못했을 생각으로 서로를 데려가요. 각자의 세계를 넓혀 주는 자극적인 우정이에요.",
  diff_match:
    "분위기와 텐션은 잘 맞는데 관심의 방향만 다른 두 사람이에요. 지금은 “함께 있으면 즐겁지만 깊은 이야기는 아직”일 수 있어요. 공통 취미 하나를 찾는 순간 단숨에 가장 가까운 친구가 돼요.",
};

const WORK_KO: Record<string, string> = {
  match_diff:
    "일을 꾸리는 감각은 비슷하고, 밖에서 이끄는 사람과 안에서 다듬는 사람이 자연스럽게 정해지는 안정적인 팀이에요. 서로의 역할을 믿고 맡길 수 있어 팀 과제에서도 행사 준비에서도 강해요.",
  match_match:
    "계획을 세우는 속도와 텐션이 비슷해 호흡을 맞춰 단숨에 나아갈 수 있는 두 사람이에요. 회의가 잡담으로 흐르지 않고 잡담이 곧 기획이 되는 유형이에요. 닮은 만큼 놓치기 쉬운 관점만 밖에서 빌리면 완벽해요.",
  diff_diff:
    "한 사람은 꼼꼼한 계획형, 다른 한 사람은 일단 움직이는 추진형이에요. 그대로 두면 답답함이 쌓이지만 “생각하는 역할”과 “움직이는 역할”로 나누는 순간 서로의 약점을 지워 주는 최고의 보완형 조합이 돼요.",
  diff_match:
    "호흡은 잘 맞는데 작업 속도만 어긋나는 두 사람이에요. 즐겁게 시작했다가 마감 직전에 급해지기 쉬우니 처음에 마감과 순서만 정해 두세요. 그것만 있으면 즐겁고 빠르게 해내는 팀이에요.",
};

const CLASH_KO: Record<string, string> = {
  none_match:
    "두 사람 모두 쉽게 흔들리지 않고 가치관의 뿌리도 같아요. 다퉈도 감정싸움으로 번지지 않고 “그래서 이제 어떻게 할까?”라는 해결 모드로 금방 돌아와요. 싸움이 길어지지 않고 회복력이 높은 조합이에요.",
  none_diff:
    "의견이 부딪혀도 두 사람 모두 침착함을 잃지 않는 유형이에요. 가치관 차이도 “그렇게 생각할 수도 있구나”라며 조율할 수 있어요. 크게 무너지기 어려우니 서로의 다름을 오히려 재미있게 바라보세요.",
  one_match:
    "한 사람이 욱하거나 가라앉아도 가치관의 뿌리는 공유하는 두 사람이에요. 감정이 흔들릴 때 정답을 밀어붙이지 말고 진정된 뒤 이야기하면 제대로 원래 자리로 돌아올 수 있어요.",
  one_diff:
    "한 사람의 감정 기복과 가치관 차이가 동시에 나타나면 꼬이기 쉬운 조합이에요. 뜨거울 때 결론을 내리려 하지 말고 잠시 떨어져 머리를 식히는 게 정답이에요. 시간을 두면 의외로 금방 화해할 수 있어요.",
  both_match:
    "두 사람 모두 섬세하지만 마음 깊은 곳에서는 같은 방향을 바라봐요. 감정이 격해진 밤에 긴 메시지를 보내는 것만은 참았다가 하룻밤 뒤 이야기하세요. 다음 날이면 “내가 왜 그렇게 화났지?” 싶을 때가 많아요.",
  both_diff:
    "감정이 쉽게 흔들리는 두 사람이 서로 다른 가치관으로 부딪히면 오래가기 쉬워요. 그래서 평소에 “싸우면 하루 뒤에 이야기하기”를 규칙으로 정해 두는 게 효과적이에요. 규칙 하나만 있어도 안심되는 정도가 달라져요.",
};

const LOVE_EN: Record<string, string> = {
  both_none: "You both tend to notice when the other could use a hand. On a busy evening, one of you might start dinner while the other takes care of the dishes.",
  both_one: "You’re both considerate. When one of you is worried, the other can help by asking whether they’d like to talk or just have some company.",
  both_both: "You may both sense a change in mood and wonder what it means. Saying “I’m tired from work” can spare a partner an evening of guessing.",
  one_none: "One of you may be quicker to notice the little things that make a day easier. A specific thank-you lets them know their effort matters.",
  one_one: "One of you may be quick to offer help, while the other may feel stress more intensely. Make a habit of asking how the person offering support is doing, too.",
  one_both: "You can both take a difficult day to heart, even if one of you usually starts the conversation. Take turns asking what each of you needs.",
  none_none: "You both tend to say what you mean and take everyday setbacks in stride. You may feel close even when you spend an evening doing separate things.",
  none_one: "You can often speak frankly with each other. When one of you is upset, a few reassuring words may help more than an immediate solution.",
  none_both: "You both value honesty and may feel criticism deeply. Before bringing up a concern, ask whether it’s a good time to talk.",
};

const FRIEND_EN: Record<string, string> = {
  match_diff: "You may enjoy the same activities in different ways. At a party, one of you might introduce new friends while the other settles into a long conversation.",
  match_match: "You may find it easy to agree on what to do together and when to call it a night. Try taking turns planning your next outing.",
  diff_diff: "You may have different ideas about what makes a good weekend. Joining each other for a favorite activity can lead to a new discovery for both of you.",
  diff_match: "Even if your interests differ, you may enjoy a similar pace when you’re together. A regular walk can give you time to catch up on what you’ve each been doing.",
};

const WORK_EN: Record<string, string> = {
  match_diff: "You like a similar amount of planning but may prefer different roles. One of you might lead a client call while the other works through the details afterward.",
  match_match: "You tend to agree on how much to plan and how often to talk things over. Ask someone else to review the first draft in case you’ve both missed the same thing.",
  diff_diff: "One of you may want a schedule while the other is ready to try things out. Decide who will map out the deadlines and who will test the first idea.",
  diff_match: "You may agree on how often to check in but differ on how much to plan. Pick a few dates to compare progress and let each person organize their own work.",
};

const CLASH_EN: Record<string, string> = {
  none_match: "You may both be ready to look for a solution fairly quickly. Start by naming the outcome you both want, then decide what to do next.",
  none_diff: "You may stay calm even when your priorities differ. Ask what matters most to each of you before you settle on a compromise.",
  one_match: "You may agree on what matters and still need different amounts of time to cool down. Pick a time to come back to the conversation.",
  one_diff: "When your priorities differ, one of you may need a break sooner. Agree on when to pick up the discussion so neither person feels left waiting.",
  both_match: "You may both take a sharp message to heart. Rereading it the next morning can make it easier to see where you still agree.",
  both_diff: "When you both feel strongly and want different things, it can be hard to hear each other. Take a break, then give each person a turn to explain what matters most.",
};

const LOVE_ID: Record<string, string> = {
  both_none: "Kalian sama-sama penuh perhatian dan stabil secara emosional. Dukungan terasa alami, tenang, dan dapat diandalkan.",
  both_one: "Kehangatan kalian kuat, dan pihak yang lebih tenang dapat membantu pasangannya kembali seimbang tanpa memperbesar masalah.",
  both_both: "Kalian sangat peduli dan sama-sama merasakan emosi dengan dalam. Membicarakan ketidakpastian sejak awal mencegah kecemasan saling membesar.",
  one_none: "Salah satu sering menunjukkan perhatian, sementara yang lain menerimanya dengan tenang. Ucapan terima kasih menjaga keseimbangan ini tetap sehat.",
  one_one: "Kehangatan dan kestabilan salah satu pihak dapat melembutkan gejolak emosi pihak lain. Bergantian menerima dukungan akan memperdalam kepercayaan.",
  one_both: "Beban merawat hubungan mudah terkumpul pada satu orang ketika kalian sama-sama sensitif. Percakapan kecil dan jujur mencegah kecemasan menumpuk.",
  none_none: "Kalian sama-sama terus terang dan stabil secara emosional. Kedekatan yang mandiri dan tidak rumit terasa sangat nyaman.",
  none_one: "Kalian dapat berbicara dengan bebas. Pada hari yang berat, ketenangan dan penguatan akan lebih membantu daripada langsung memberi solusi.",
  none_both: "Keterusterangan bertemu dengan kepekaan. Memilih kata dengan hati-hati membuat kejujuran menjadi kekuatan, bukan sumber luka yang tidak disengaja.",
};

const FRIEND_ID: Record<string, string> = {
  match_diff: "Minat kalian serupa, sementara peran sosial kalian berbeda secara alami. Persahabatan ini bekerja baik dalam kelompok maupun saat berdua.",
  match_match: "Minat dan energi kalian menyala pada hal yang sama, sehingga mudah bersantai, membuat rencana, dan mencoba sesuatu yang baru bersama.",
  diff_diff: "Nilai dan gaya sosial yang berbeda dapat memperluas dunia kalian dengan memperkenalkan tempat serta gagasan yang tidak akan ditemui sendirian.",
  diff_match: "Energi kalian selaras meskipun minatnya berbeda. Satu hobi bersama dapat dengan cepat mengubah hubungan yang nyaman menjadi persahabatan dekat.",
};

const WORK_ID: Record<string, string> = {
  match_diff: "Cara kalian menyusun rencana serupa, sementara peran ke luar dan ke dalam saling melengkapi. Kalian mudah mempercayai bagian kerja masing-masing.",
  match_match: "Kecepatan dan energi kalian selaras, sehingga diskusi cepat berubah menjadi tindakan. Sudut pandang dari luar membantu menangkap titik buta yang sama.",
  diff_diff: "Seorang perencana dan seorang penggerak cepat dapat saling frustrasi sampai perannya jelas. Setelah itu, perbedaan menjadi pembagian kekuatan yang sangat efektif.",
  diff_match: "Suasana kerja terasa mudah walau ritmenya berbeda. Menyepakati tahapan sejak awal menjaga kerja sama tetap menyenangkan dan cepat.",
};

const CLASH_ID: Record<string, string> = {
  none_match: "Kalian tetap tenang dan berbagi nilai dasar yang sama. Perbedaan pendapat biasanya cepat kembali menjadi upaya mencari solusi.",
  none_diff: "Pendapat kalian mungkin berbeda, tetapi kestabilan emosi membantu melihat perbedaan sebagai sesuatu untuk dipahami, bukan dikalahkan.",
  one_match: "Saat salah satu pihak sedang emosional, nilai yang sama tetap memberi jalan untuk kembali. Tunggu sampai suasana tenang sebelum mencari solusi.",
  one_diff: "Perbedaan nilai dan gejolak emosi salah satu pihak dapat saling kusut. Jeda singkat sering membuat perdamaian jauh lebih mudah.",
  both_match: "Kalian sama-sama sensitif tetapi memiliki dasar yang sama. Menunda pesan panjang sampai esok hari dapat memperlihatkan kembali titik temu kalian.",
  both_diff: "Kepekaan dan nilai yang berbeda dapat membuat konflik bertahan lama. Kesepakatan untuk berhenti sejenak sebelum melanjutkan percakapan sulit akan menciptakan rasa aman.",
};

// 4シーン分のコピーを引く。主役2軸の状態キーで辞書直引き。
export function sceneLines(
  aId: ThirtyTwoTypeId,
  bId: ThirtyTwoTypeId,
  locale: AppResultLocale = "ja",
): SceneLine[] {
  const x = parseAxes(thirtyTwoType(aId).code);
  const y = parseAxes(thirtyTwoType(bId).code);
  const st = (k: AxisKey) => tri(x[k], y[k]);
  const eq = (k: AxisKey) => bi(x[k], y[k]);
  const isKorean = locale === "ko";
  const isEnglish = locale === "en";
  const isIndonesian = locale === "id";
  const love = isKorean ? LOVE_KO : isEnglish ? LOVE_EN : isIndonesian ? LOVE_ID : LOVE;
  const friend = isKorean ? FRIEND_KO : isEnglish ? FRIEND_EN : isIndonesian ? FRIEND_ID : FRIEND;
  const work = isKorean ? WORK_KO : isEnglish ? WORK_EN : isIndonesian ? WORK_ID : WORK;
  const clash = isKorean ? CLASH_KO : isEnglish ? CLASH_EN : isIndonesian ? CLASH_ID : CLASH;

  return [
    {
      key: "love",
      label: isKorean ? "연애에서는" : isEnglish ? "In love" : isIndonesian ? "Dalam cinta" : "恋愛では",
      text: love[`${st("A")}_${st("N")}`],
    },
    {
      key: "friend",
      label: isKorean ? "우정에서는" : isEnglish ? "As friends" : isIndonesian ? "Sebagai teman" : "友情では",
      text: friend[`${eq("O")}_${eq("E")}`],
    },
    {
      key: "work",
      label: isKorean ? "함께 일하면" : isEnglish ? "At work" : isIndonesian ? "Saat bekerja bersama" : "一緒に働くと",
      text: work[`${eq("C")}_${eq("E")}`],
    },
    {
      key: "clash",
      label: isKorean ? "엇갈릴 때" : isEnglish ? "When you clash" : isIndonesian ? "Saat terjadi benturan" : "すれ違うとき",
      text: clash[`${st("N")}_${eq("O")}`],
    },
  ];
}
