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

// v24 (kịch bản mới theo yêu cầu người dùng): chốt cứng 4 câu (kịch bản
// gửi có đúng 4 mục QUESTION 01-04, dù ghi chú ban đầu nói "5 câu" — xem
// tin nhắn trả lời). Không đụng logic isLastRound/onAllSolved trong
// EvidenceChat.tsx — logic đó vẫn y hệt, chỉ đổi SỐ LƯỢNG câu
// (evidenceRounds.length) nên tự động áp dụng.
const MAX_ROUNDS = 4;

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
// v24 (theo yêu cầu người dùng — "intro sửa ngắn 4 câu"): rút intro về
// đúng 4 dòng kịch bản gửi, bỏ hẳn bước choices 2 lựa chọn (không có trong
// kịch bản mới) — vào thẳng CTA sau dòng cuối. Thêm lại 1 ảnh nhỏ (reveal,
// .flatPhoto đã có sẵn chỉ rộng 50%/tối đa 160px — đúng ý "cho nhỏ nhỏ
// thôi") ngay sau câu đầu, dùng ảnh ryan_checkin có sẵn (anh ta tự chụp
// trong phòng gym) để minh hoạ đúng câu "rushed off to the gym".
const hire: HireStep[] = [
  { type: "msgs", text: "Hey... I think my boyfriend is hiding something from me. 🥺" },
  { type: "reveal", text: "This morning, he rushed off to the gym and left his phone behind.", src: img("ryan_checkin"), label: "Ryan at the gym" },
  { type: "msgs", text: "I heard a woman calling his name from a car outside." },
  { type: "msgs", text: "I'm scared of what I might find. Can you check his phone for me?" },
  { type: "cta", label: "Check his phone" },
];

// v24 (kịch bản mới theo yêu cầu người dùng): 4 câu, nội dung bám sát kịch
// bản video gửi — DELETE LATER (Messages) → số tiền gym ($340, Gmail) →
// món quà $500 (đồ lót ren đỏ, Gmail) → phòng khách sạn (608, Notes).
// Tên người thứ ba (Laura) KHÔNG còn là 1 câu hỏi riêng nữa (kịch bản mới
// bỏ câu "tên thật là gì") — chỉ lộ ra ở chính note của câu 4 như 1 cú twist
// cuối, ăn khớp với EndCard "Who is Laura?".
const QUESTIONS: {
  prompt: string;
  answer: string;
  decoys: string[];
  hint: string;
  hintApp: AppKey;
  target?: string;
  reply: string;
}[] = [
  {
    prompt: "Someone's been texting him every night, and I bet he saved her number under a fake name. What name did Ryan use to hide her identity?",
    answer: "DELETE LATER",
    decoys: ["Gym Buddy", "Mike from Work", "Unknown"],
    hint: "Open Messages and look at the list of chats — one contact name looks off.",
    hintApp: "messages",
    target: "DELETE LATER",
    reply: "DELETE LATER?! He's been hiding their conversations on purpose... Wait... he's paying for her gym membership?",
  },
  {
    prompt: "Last month he told me we couldn't afford to renew MY gym membership. How much did he spend on her?",
    answer: "$340",
    decoys: ["$120", "$580", "$245"],
    hint: "Open Bank and look through the recent card transactions.",
    hintApp: "revolut",
    target: "Premium Fitness Club",
    reply: "$340?! For another woman's gym membership?! Wait... there's another receipt for $500!",
  },
  {
    prompt: "That was the money we'd saved for our anniversary trip! What did he spend it on?",
    answer: "A red lace lingerie set",
    decoys: ["A diamond necklace", "Designer perfume", "A silk robe"],
    hint: "Open Mail and look for an order confirmation from a lingerie store.",
    hintApp: "gmail",
    target: "Velvet Intimates",
    reply: "Red lingerie?! 💔 He's never bought me anything like that... And that's not even our address!",
  },
  {
    prompt: "I found a note about his plans for tonight — he's meeting her somewhere! Where is he taking her?",
    answer: "Grand Palace Hotel",
    decoys: ["The Regency Inn", "Lakeside Resort", "Sunset Motel"],
    hint: "Open Notes and read tonight's reminder.",
    hintApp: "notes",
    target: "Tonight — Don't Forget",
    reply: "Laura...? Why does that name sound so familiar? It's already 7:50 PM! I still have time to catch them together!",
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
}));

const deleteLaterThread: MessageThread = {
  id: "t1",
  title: "DELETE LATER",
  time: "Yesterday",
  unread: false,
  msgs: [
    { me: false, text: "Can't stop thinking about last night 😘" },
    { me: true, text: "Me neither. Same time again soon?" },
    { me: false, text: "Thanks for paying for my gym membership, babe. ❤️" },
    { me: true, text: "Anything for you. Don't forget to delete our messages." },
    { me: false, text: "Can't wait ❤️" },
  ],
};

const messages: MessageThread[] = [
  deleteLaterThread,
  {
    id: "t2",
    title: "Abby",
    time: "Fri",
    unread: false,
    msgs: [
      { me: false, text: "Pancakes are getting cold, Callahan" },
      { me: true, text: "Team dinner ran late, heading to bed 😴" },
      { me: false, text: "Night, Ryan" },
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
    {
      title: "Tonight — Don't Forget",
      body: "📍 Grand Palace Hotel\n🕗 8:00 PM\n🚪 Room 608\n\nPick up the red lingerie package at the front desk.\n\nTell the receptionist:\n\"I'm here to see Laura.\"\n\nMake sure Abby never finds out.",
      bodyHighlight: ["Grand Palace Hotel"],
    },
    { title: "Codes", body: "Photos: 481207\nWiFi: ryanhome2021" },
    { title: "Grocery", body: "Coffee, eggs, Pickles' food" },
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
      sender: "Premium Fitness Club",
      subject: "Payment Successful",
      preview: "Membership: Premium Plan · Paid by: Ryan · Total: $340",
      body: "Hi Ryan,\n\nYour payment was successful.\n\nMembership: Premium Plan\nPaid by: Ryan\nTotal: $340\n\nThank you,\nPremium Fitness Club",
      time: "Wed",
    },
    {
      sender: "Velvet Intimates",
      subject: "Order Confirmed",
      preview: "Item: Red Lace Lingerie Set · Total: $500",
      body: "Hi Ryan,\n\nYour order is confirmed.\n\nItem: Red Lace Lingerie Set\nTotal: $500\nDelivery: Special instructions provided by customer.\n\nThank you,\nVelvet Intimates",
      bodyBold: ["Red Lace Lingerie Set"],
      time: "Thu",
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
      { name: "Premium Fitness Club", amount: "-$340.00", date: "Wed", note: "Membership payment" },
      { name: "Seaside Cottage", amount: "-$230.00", date: "Fri", note: "Airbnb · 1 night" },
      { name: "Velvet Intimates", amount: "-$500.00", date: "Thu", note: "Online order" },
      { name: "Ironworks Gym", amount: "-$39.99", date: "Sun", note: "Membership renewal" },
      { name: "Capitol Auto Care", amount: "-$89.40", date: "Mon", note: "Brake pads" },
      { name: "Payroll · Brightline", amount: "+$3,120.00", date: "Fri" },
    ],
  },
  maps: {
    locations: [
      { name: "Ironworks Gym", subtitle: "Sacramento · visited often" },
      { name: "Grand Palace Hotel", subtitle: "Sacramento" },
    ],
    sectionLabel: "Saved places",
  },
  // v24 (kịch bản mới): EndCard khớp đúng 4 điều người chơi thực sự khám
  // phá ra (tên lưu giả, số tiền gym, món quà, phòng khách sạn) + 2 câu hỏi
  // cliffhanger đúng nguyên văn kịch bản gửi ("WHO IS LAURA?" / "WHAT'S
  // REALLY HAPPENING IN ROOM 608?").
  endCard: {
    headline: "Who is Laura?",
    subhead: "A contact saved as \"DELETE LATER,\" a stranger's gym membership, red lingerie sent to someone else's address, and a hotel room booked for tonight. What's really happening in Room 608?",
    ctaLabel: "Uncover the truth",
  },
};

export default { id: "07_abby_ryan_full", label: config.caseTitle, config };
