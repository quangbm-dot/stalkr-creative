import type { AppIcon, AppKey, CaseConfig, HireStep, MessageThread } from "../../types/case";

/**
 * v15 — "Abby & Ryan" (dựa trên story_39_case_1.json, bản đủ 15 câu), dựng
 * trên NỀN v10 (Intro.tsx — đoạn chat tự chạy từ mảng `hire`, không phải
 * NotifStack đen của v13/14 hay CinematicSurveillance của v11). v10 không
 * có Ledger/Trust/VictimReveal/note khoá PIN/coupleIntro/targetPeople —
 * mọi nội dung bên dưới đã lược bớt cho khớp CaseConfig của v10 (xem
 * src/types/case.ts).
 */

const images = import.meta.glob<string>("./img/*.webp", { eager: true, import: "default" });
const img = (name: string) => images[`./img/${name}.webp`] ?? "";

const TODAY = new Date();
const addDays = (n: number) => {
  const d = new Date(TODAY);
  d.setDate(d.getDate() + n);
  return d;
};
const fmtDate = (d: Date) => `${d.getMonth() + 1}/${d.getDate()}`;
const fmtMonthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
const fmtLabel = (d: Date) => d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

const AUSTIN_DATE = addDays(9);

// v24 (final, theo yêu cầu người dùng): chốt cứng còn 3 câu (thay vì lệ
// thuộc biến build __ROUNDS__ dùng chung nhiều case) — câu 3 trả lời đúng
// là vào EndCard luôn, không còn câu 4. Không đụng logic isLastRound/
// onAllSolved trong EvidenceChat.tsx — logic đó vẫn y hệt, chỉ đổi SỐ
// LƯỢNG câu (evidenceRounds.length) nên tự động áp dụng.
const MAX_ROUNDS = 3;

function seededShuffle<T>(items: T[], seed: number): T[] {
  const out = [...items];
  let s = seed * 9301 + 49297;
  for (let i = out.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = Math.floor((s / 233280) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const icon = (app: AppKey, label: string): AppIcon => ({ app, label, icon: img(`appicon_${app === "revolut" ? "revolut" : app}`) });

const dock: AppIcon[] = [icon("phone", "Phone"), icon("messages", "Messages"), icon("gmail", "Mail"), icon("photos", "Photos")];
const page1: AppIcon[] = [
  icon("notes", "Notes"),
  icon("airbnb", "Airbnb"),
  icon("revolut", "Bank"),
  icon("maps", "Maps"),
  icon("calendar", "Calendar"),
  icon("instagram", "Instagram"),
  icon("whatsapp", "WhatsApp"),
  icon("settings", "Settings"),
  icon("clock", "Clock"),
];
const page2: AppIcon[] = [icon("weather", "Weather"), icon("calculator", "Calculator"), icon("wallet", "Wallet")];

// Intro.tsx (v10) tự chạy tuần tự đúng mảng này (gõ chữ rồi mờ dần sang bước
// kế, dừng ở "choices"/"cta") — không có text-matching ẩn như CinematicSurveillance.
const hire: HireStep[] = [
  { type: "msgs", text: "Hey... are you the one who finds out the truth about people? 🥺" },
  { type: "msgs", text: "Ryan and I have been together 4 years. A cat named Pickles, a tiny apartment, Sunday pancakes." },
  { type: "reveal", text: "I thought we were the boring, happy kind.", src: img("abby_ryan_duo"), label: "Abby & Ryan" },
  { type: "msgs", text: "For weeks his phone has lit up past midnight. Every time, he turns it face down." },
  { type: "msgs", text: "He left his phone with me this morning. I can't make myself look." },
  { type: "choices", options: ["I'll check his phone 🔍", "Don't jump to conclusions yet"] },
  { type: "msgs", text: "Thank you. I just need to know, one way or another." },
  { type: "cta", label: "Open Ryan's phone 🔍" },
];

const QUESTIONS: {
  prompt: string;
  answer: string;
  decoys: string[];
  hint: string;
  hintApp: AppKey;
  target?: string;
  steps?: { app: AppKey; target?: string }[];
  reply: string;
}[] = [
  {
    prompt: "Hi, I'm Abby — his girlfriend. His phone's been lighting up past midnight, and he turns it face down every time 😔 What did he save that suspicious contact as in his chats?",
    answer: "DELETE LATER",
    decoys: ["Unknown", "Work - Mike", "Gym Buddy"],
    hint: "Open Messages and look at the list of chats — one contact name looks off.",
    hintApp: "messages",
    target: "DELETE LATER",
    reply: "He always planned to hide this 💔",
  },
  {
    prompt: "So he always planned to hide it. Four years together, and still a secret. What real name does he call her in their chats?",
    answer: "Lauren",
    decoys: ["Megan", "Hannah", "Rachel"],
    hint: "Open that DELETE LATER chat and read what he calls her.",
    hintApp: "messages",
    target: "DELETE LATER",
    reply: "A woman. Of course it's a woman 💔",
  },
  // v24 (theo yêu cầu người dùng — "3 câu đầu đều nằm trong 1 app, câu 3
  // cần sang app khác"): câu 3 (vị trí này) trước là "Hinge" — vẫn hint
  // sang Messages giống hệt câu 1/2. Đổi thành câu hỏi gốc vốn ở vị trí 4
  // (quà tặng, hint sang Gmail) để 3 câu đã build không dồn hết vào 1 app —
  // nối lại lead-in cho khớp reply câu 2 ("A woman. Of course it's a woman
  // 💔") thay vì reply gốc của câu 3 cũ ("Swiping on strangers...").
  {
    prompt: "A woman. Of course it's a woman 💔 He's been spending more than usual lately and blaming work. I bet some of that money went on her. If he bought her a gift, what was it?",
    answer: "Earrings",
    decoys: ["Necklace", "Bracelet", "Perfume"],
    hint: "Open Mail and look for a store email about a gift ready for pickup.",
    hintApp: "gmail",
    reply: "Jewelry for her, nothing for me 💍😤",
  },
  {
    prompt: "A woman. Of course it's a woman 💔 We met at a friend's barbecue. Which dating app did they match on?",
    answer: "Hinge",
    decoys: ["Tinder", "Bumble", "Facebook Dating"],
    hint: "Scroll all the way up in that chat to their very first message.",
    hintApp: "messages",
    target: "DELETE LATER",
    reply: "Swiping on strangers... really? 😡",
  },
  {
    prompt: "He hasn't bought me jewelry since our first anniversary. He told me money was tight this month. How much did he pay for the earrings?",
    answer: "$340",
    decoys: ["$240", "$430", "$310"],
    hint: "Open RevoBank → Current Account → find the jewelry store payment.",
    hintApp: "revolut",
    reply: "More than he's spent on me all year 😤",
  },
  {
    prompt: "Okay. I need to see it with my own eyes, even if it hurts 🥲 Weeks? Months? A whole year? I can't even guess. How long have they been together?",
    answer: "6 months",
    decoys: ["3 months", "1 year", "9 months"],
    hint: "Open Notes → \"Codes\" for the vault PIN, then unlock Photos with it and read the cake.",
    hintApp: "photos",
    steps: [
      { app: "notes", target: "Codes" },
      { app: "photos" },
    ],
    reply: "Six months. Now I have a face to go with it 💔",
  },
  {
    prompt: "Six months, and still a stranger to me. Now I have a face. What's her last name?",
    answer: "Reyes",
    decoys: ["Ramirez", "Rivers", "Romero"],
    hint: "Open Maps — his saved pin near Cedar Street also lists her full name.",
    hintApp: "maps",
    target: "Lauren ❤️",
    reply: "Thank you for showing me. 💔",
  },
];

const evidenceRounds: CaseConfig["evidenceRounds"] = QUESTIONS.slice(0, MAX_ROUNDS).map((q, i) => ({
  informant: { name: "Abby", avatar: img("abby") },
  prompt: q.prompt,
  choices: seededShuffle([q.answer, ...q.decoys], i + 3),
  correct: q.answer,
  correctReply: q.reply,
  wrongReply: ["Not that. Look again.", `Still no — hint: ${q.hint}`],
  reward: 10,
  hint: q.hint,
  hintApp: q.hintApp,
  hintTargetId: q.target,
  hintSteps: q.steps,
}));

const deleteLaterThread: MessageThread = {
  id: "t1",
  title: "DELETE LATER",
  time: "Yesterday",
  unread: false,
  msgs: [
    { me: false, text: "So glad we matched 😅 Never thought Hinge would actually work" },
    { me: true, text: "Well I'm glad you did. So what do you do when you're not on apps?" },
    { me: false, text: "I teach pilates. So basically I yell \"squeeze\" at people for a living 😂" },
    { me: true, text: "Did it arrive okay? 📦" },
    { me: false, text: "Thank you for the gift 🥹 You spoil me ❤️" },
    { me: true, text: "Anything for you. Counting down to Friday." },
    { me: true, text: "Night, Lauren ❤️" },
    { me: false, text: "Miss you already ❤️" },
  ],
};

const messages: MessageThread[] = [
  deleteLaterThread,
  {
    id: "t2",
    title: "Abby ❤️",
    time: "Fri",
    unread: false,
    msgs: [
      { me: false, text: "Pancakes are getting cold, Callahan" },
      { me: true, text: "Team dinner ran late, heading to bed 😴" },
      { me: false, text: "Night, Ryan ❤️" },
    ],
  },
  {
    id: "t3",
    title: "Jake (brother)",
    time: "Mon",
    unread: false,
    msgs: [
      { me: false, text: "When are you telling Abby?" },
      { me: true, text: "After her birthday. I'm not ruining that." },
    ],
  },
  {
    id: "t4",
    title: "Ironworks Gym",
    time: "Sun",
    unread: false,
    msgs: [{ me: false, text: "Your membership renews July 1. Your card on file will be charged $39.99." }],
  },
  {
    id: "t5",
    title: "Mom",
    time: "Sat",
    unread: false,
    msgs: [{ me: false, text: "Did you see the game last night?? Refs robbed us" }],
  },
];

const config: CaseConfig = {
  caseTitle: "Delete Later",
  tagline: "Who is she, really?",
  heroImage: img("hero"),
  evidenceTotal: evidenceRounds.length,
  hintBudget: 4,
  evidenceRounds,
  client: {
    name: "Abby",
    avatar: img("abby"),
    hire,
    matches: [],
    matchThread: { name: "", avatar: "", msgs: [] },
  },
  hint: "Open the apps on the phone to find clues.",
  owner: { first: "Ryan", full: "Ryan Callahan", avatar: img("ryan") },
  wallpaper: img("ryan_checkin"),
  home: { pages: [page1, page2], dock },
  messages,
  whatsapp: [],
  // v24 (theo yêu cầu người dùng — "phone đang không có cuộc gọi nào"):
  // thêm vài cuộc gọi bình thường — KHÔNG lộ tên "Lauren"/"DELETE LATER"
  // (đó là đáp án Q1/Q2 người chơi phải tự tìm trong Messages), cuộc gọi
  // "Unknown" lúc nửa đêm chỉ gợi nhẹ đúng chi tiết "điện thoại sáng lúc
  // nửa đêm" đã nhắc ở câu 1, không nói thẳng ra.
  calls: [
    { name: "Abby ❤️", time: "Today, 7:40 AM", type: "incoming", detail: "2 min" },
    { name: "Unknown", time: "Yesterday, 11:52 PM", type: "missed" },
    { name: "Mom", time: "Yesterday, 6:15 PM", type: "outgoing", detail: "9 min" },
    { name: "Work - Kevin", time: "Yesterday, 2:03 PM", type: "incoming", detail: "Not answered" },
  ],
  notes: [
    { title: "Codes", body: "Photos: 481207\nWiFi: ryanhome2021" },
    { title: "Grocery", body: "Coffee, eggs, Pickles' food" },
    { title: "Conference — Austin", body: "Flight + hotel booked. Don't mention to Abby yet." },
  ],
  calendar: [
    { title: "Conference – Austin · L ❤️", date: fmtDate(AUSTIN_DATE), month: fmtMonthKey(AUSTIN_DATE), dateLabel: fmtLabel(AUSTIN_DATE), time: "All day" },
  ],
  // v24 (theo yêu cầu người dùng — "Instar không có cái ảnh nào"): dùng lại
  // ảnh ĐÃ có sẵn trong case (gaslamp/seaside đã nhúng cho Airbnb, team_photo
  // đã nhúng cho Photos) — import.meta.glob ở đầu file nhúng base64 TẤT CẢ
  // ảnh trong img/ dù có gọi img() hay không, nên dùng lại không tốn thêm
  // 1 byte nào cho dung lượng build (đã chốt phải dưới 5MB).
  instagram: {
    username: "ryan.callahan",
    displayName: "Ryan Callahan",
    avatar: img("ryan"),
    posts: [
      { image: img("team_photo"), location: "Downtown", caption: "Good people, good food 🍻" },
      { image: img("wallpaper"), location: "Overlook Point", caption: "Sunday reset." },
      { image: img("seaside_cottage"), location: "San Diego, CA", caption: "Needed this view." },
    ],
  },
  airbnb: {
    name: "Ryan Callahan",
    img: img("wallpaper"),
    listings: [
      { title: "Gaslamp studio near the convention center - San Diego", img: img("gaslamp_studio"), subtitle: "San Diego · 3 nights · work trip", price: "$540 total", rating: "4.8" },
      { title: "Seaside Cottage", img: img("seaside_cottage"), subtitle: "San Diego · 1 night, inside the same trip", price: "$230/night", rating: "4.9" },
    ],
  },
  gmail: [
    {
      sender: "Kestrel Jewelers",
      subject: "Your gift is ready for pickup",
      preview: "Good news: your order is gift-wrapped and ready",
      body: "Hi Ryan,\n\nGood news: your order is gift-wrapped and ready for pickup at our K Street store.\n\nItem: 14k gold hoop earrings\nGift wrap: Yes, with a card\n\nThank you for shopping with us,\nKestrel Jewelers",
      time: "Tue",
    },
    {
      sender: "Harbor & Pine",
      subject: "Your table is confirmed",
      preview: "Party size: table for 2 · Fri 7:30 PM",
      body: "Hi Ryan,\n\nYour table is confirmed at Harbor & Pine.\n\nParty size: table for 2\nTime: 7:30 PM\nName on reservation: Callahan\n\nSee you soon,\nThe Harbor & Pine team",
      time: "Fri",
    },
    {
      sender: "Brightline HR",
      subject: "Per diem reminder",
      preview: "Per diem for travel days is $65. Keep receipts.",
      time: "Mon",
    },
    {
      sender: "Capitol Auto Care",
      subject: "Your vehicle is ready",
      preview: "Total $89.40. Rear brake pads at 30%.",
      time: "Mon",
    },
  ],
  photos: [
    { src: img("abby_ryan_duo") },
    { src: img("team_photo") },
    { src: img("cake_reveal"), secret: true },
  ],
  vaultCode: "481207",
  weather: { city: "Sacramento", tempC: 24, hi: 27, lo: 16, condition: "Clear" },
  revolut: {
    balance: "$8,420.50",
    transactions: [
      { name: "Kestrel Jewelers", amount: "-$340.00", date: "Tue", note: "Jewelry store" },
      { name: "Seaside Cottage", amount: "-$230.00", date: "Fri", note: "Airbnb · 1 night" },
      { name: "Harbor & Pine", amount: "-$165.00", date: "Fri", note: "Dinner for 2" },
      { name: "Ironworks Gym", amount: "-$39.99", date: "Sun", note: "Membership renewal" },
      { name: "Capitol Auto Care", amount: "-$89.40", date: "Mon", note: "Brake pads" },
      { name: "Payroll · Brightline", amount: "+$3,120.00", date: "Fri" },
    ],
  },
  maps: {
    locations: [
      { name: "Lauren ❤️", subtitle: "Lauren Reyes" },
      { name: "Ironworks Gym", subtitle: "Sacramento · visited often" },
      { name: "Harbor & Pine", subtitle: "San Diego" },
    ],
    sectionLabel: "Saved places",
  },
  // v24 (theo feedback — "đoạn cuối endcard có đúng với cốt truyện không"):
  // subhead gốc nhắc "Six months" + "a cottage by the sea" — chi tiết của
  // câu hỏi 6-7 gốc (đã bị cắt khi case chỉ còn 3 câu, xem MAX_ROUNDS).
  // Người chơi bản 3 câu chỉ biết được: tên lưu "DELETE LATER", tên thật
  // Lauren, và món quà là bông tai — đổi lại subhead cho khớp đúng 3 điều
  // người chơi thực sự khám phá ra, không nhắc chi tiết chưa hề xuất hiện.
  endCard: {
    headline: "I'm not going to wait.",
    subhead: "A contact saved as \"DELETE LATER,\" a girlfriend named Lauren, and earrings he never bought me. I'm sitting him down tonight.",
    ctaLabel: "See what happens next",
  },
};

export default { id: "07_abby_ryan_full", label: config.caseTitle, config };
