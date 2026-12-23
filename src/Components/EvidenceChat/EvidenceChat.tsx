import { useEffect, useRef, useState } from "react";
import type { CaseConfig } from "../../types/case";
import Confetti from "../Confetti/Confetti";
import openLinkApp, { trackPlayableEvent } from "../../services/AdController";
import endLogo from "../../Assets/UI/icon-end-card.webp";
import Icon from "../Icon/Icon";
import { iconHeartFilled } from "../../Assets/Icons/icons";
import styles from "./EvidenceChat.module.scss";

interface EvidenceChatProps {
  caseData: CaseConfig;
  onEvidenceFound: () => void;
  onAllSolved: () => void;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  /** Người chơi CHỦ ĐỘNG đóng hẳn popup (nút X hoặc chạm ra ngoài) — khác với
   * "keep snooping" (cũng thu gọn popup nhưng để họ tiếp tục dò app đang mở
   * tìm manh mối): đóng hẳn thì phải về lại màn hình chính của điện thoại,
   * không kẹt trong mini app đang mở. */
  onDismiss: () => void;
  /** Đã mở đúng app chứa manh mối của câu hiện tại ít nhất 1 lần chưa — false
   * thì 4 lựa chọn hiện khoá (🔒), không bấm được, phải đi "snooping" trước. */
  unlocked: boolean;
  /** QA review (#dev) Back/Skip chỉ đổi roundIndex CỦA POPUP — state "đi tìm
   * manh mối" (hintApp/hintTarget đang sáng, bàn tay trỏ) nằm ở App.tsx, gắn
   * với evidenceFound thật, không tự theo. Không đồng bộ thì nhảy câu lúc
   * review làm bàn tay/vòng sáng trỏ nhầm app/dòng của câu TRƯỚC còn kẹt lại
   * (lỗi "bàn tay chìm" sau nền — xem App.tsx). Gọi callback này mỗi lần
   * Back/Skip để App reset lại đúng câu đang xem. */
  onDevJump?: (roundIndex: number) => void;
}

const NEXT_DELAY_MS = 2500;
const TEASER_AFTER_ROUND = 8;
// v20: không còn ô nhập thật — bấm 1 trong 4 đáp án gợi ý, chữ "chạy" dần
// ra ngay trong bong bóng "mình" (giống đang gõ), rồi mới biết đúng/sai —
// mô phỏng 1 đoạn chat thật đang diễn ra, xem Phase bên dưới.
// idle          : chưa chọn gì — hiện 4 chip, bấm để chọn.
// typingMe      : vừa bấm — bong bóng "mình" đang chạy chữ dần ra.
// sending       : chữ đã chạy xong, đứng 1 nhịp ngắn trước khi biết kết quả.
// correctTyping : đúng — bong bóng informant "đang nhập" (3 chấm).
// correctDone   : đúng — lời đáp thật đã hiện, round coi như xong.
// wrongShown    : sai — bong bóng "mình" chuyển gạch ngang/hồng + ✗.
// wrongReplying : sai — 1 câu nhắc (wrongReply) hiện ra, sắp quay lại idle.
type Phase =
  | "idle"
  | "typingMeDots"
  | "typingMe"
  | "sending"
  | "correctTyping"
  | "correctDone"
  | "wrongShown"
  | "wrongReplying";
const SEND_GAP_MS = 350;
const TYPING_THEM_MS = 900;
const WRONG_HOLD_MS = 1000;
const WRONG_REPLY_MS = 1400;
// Tốc độ chữ "chạy" dần ra trong bong bóng "mình" khi bấm chọn 1 đáp án — ms/ký tự.
const CHIP_TYPE_MS = 55;
// v20: trước khi chữ chạy ra, bong bóng "mình" hiện 3 chấm "..." 1 nhịp
// ngắn trước đã (giống hệt kiểu "đang nhập" của informant), rồi mới gõ chữ.
const TYPING_ME_DOTS_MS = 500;
// v20: câu hỏi giờ cũng "nhắn" vào khung chat như 1 tin nhắn thật — informant
// gõ 1 nhịp rồi câu hỏi mới hiện ra, thay vì nằm sẵn tĩnh trong thẻ trắng.
// round.prompt có thể gồm NHIỀU dòng (ngăn bởi "\n" trong data gốc, vd dòng
// dẫn truyện rồi mới tới câu hỏi thật) — mỗi dòng "nhắn" thành 1 bong bóng
// riêng, lần lượt, cho dễ đọc thay vì nhồi hết vào 1 bong bóng dài.
// v20: thời gian "..." của 1 dòng giờ tỉ lệ theo ĐỘ DÀI dòng đó (dòng dài
// gõ lâu hơn dòng ngắn, giống người thật gõ nhiều chữ hơn thì lâu hơn) —
// trước đây cố định 700ms/dòng bất kể dài ngắn, nên 1 dòng dài tận dụng
// đúng 700ms đó xong hiện ra nhanh y hệt dòng ngắn, có cảm giác "chữ nhiều
// mà hiện nhanh hơn chữ ít" (ngược trực giác). Base + theo ký tự, chặn trần
// để dòng quá dài cũng không bắt chờ quá lâu.
const QUESTION_TYPING_BASE_MS = 400;
const QUESTION_TYPING_PER_CHAR_MS = 12;
const QUESTION_TYPING_MAX_MS = 1500;
function questionTypingDuration(line: string): number {
  return Math.min(QUESTION_TYPING_MAX_MS, QUESTION_TYPING_BASE_MS + line.length * QUESTION_TYPING_PER_CHAR_MS);
}

// v22: so khớp đáp án GÕ TAY khoan dung hơn — chữ hoa/thường, khoảng trắng
// thừa, dấu câu đầu/cuối không còn tính là sai. KHÔNG bỏ ký tự ở giữa chuỗi
// (số, $...) — "$340" vẫn phải gõ đúng "$340", chỉ khoan dung phần thừa ở
// 2 đầu. Áp dụng cho CẢ đáp án gõ tay lẫn chip (chip gửi đúng nguyên văn
// round.correct nên so khớp chuẩn hoá vẫn luôn đúng y như so khớp tuyệt đối
// trước đây, không đổi hành vi của chip).
function normalizeAnswer(text: string): string {
  return text
    // Bàn phím điện thoại tự đổi ' " thành dấu cong (smart quotes) — quy
    // về dấu thẳng trước khi so khớp, không thì đáp án có dấu nháy đúng
    // chính tả (vd "Polly's Diner") vẫn bị tính sai chỉ vì kiểu dấu nháy.
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/^["'.,!?]+|["'.,!?]+$/g, "")
    .trim();
}

// v22 (theo yêu cầu người dùng): "gần đúng" cũng tính đúng luôn, cho dễ —
// gõ tay dễ gõ nhầm/thiếu 1-2 ký tự, bắt phải khớp tuyệt đối (dù đã chuẩn
// hoá hoa/thường ở trên) vẫn quá khắt khe. So khoảng cách Levenshtein (số ký
// tự tối thiểu cần sửa/thêm/xoá để biến chuỗi này thành chuỗi kia) sau khi
// đã chuẩn hoá, ngưỡng co theo độ dài để chuỗi NGẮN không bị khoan dung quá
// đà (sai 1 ký tự của "Lauren" là chấp nhận được, nhưng sai 1 ký tự của 1 mã
// PIN 4 số thì có thể đã là 1 số khác hẳn, không nên tính đúng).
function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

function isCloseEnough(typed: string, correct: string): boolean {
  const a = normalizeAnswer(typed);
  const b = normalizeAnswer(correct);
  if (a === b) return true;
  const maxLen = Math.max(a.length, b.length);
  // Chuỗi quá ngắn (vd 1 số, 1 chữ) — không khoan dung, dễ đổi nghĩa.
  if (maxLen < 4) return false;
  const threshold = maxLen <= 7 ? 1 : 2;
  return levenshtein(a, b) <= threshold;
}

// v22: overlay "Reveal Hint" hiện VÀI định dạng viết thường/hoa khác nhau
// của ĐÚNG 1 đáp án thật (round.correct) — không bịa thêm cách nói khác
// (không có dữ liệu để làm đúng việc đó), chỉ đổi cách viết hoa/thường, nên
// bấm gửi biến thể nào cũng khớp y hệt qua normalizeAnswer() ở trên, không
// có rủi ro 1 biến thể lại bị tính sai. Loại trùng, tối đa 4 dòng — nhiều
// đáp án (vd "$340", "6 months") không có đủ chữ cái để tạo ra 4 biến thể
// khác nhau, lúc đó chỉ hiện bấy nhiêu dòng thật sự khác nhau, không đệm
// thêm cho đủ 4.
function answerFormatVariants(correct: string): string[] {
  const title = correct.replace(/\S+/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
  const sentence = correct.length ? correct[0].toUpperCase() + correct.slice(1).toLowerCase() : correct;
  const candidates = [correct, correct.toLowerCase(), correct.toUpperCase(), title, sentence];
  const out: string[] = [];
  for (const c of candidates) {
    if (!out.includes(c)) out.push(c);
    if (out.length === 4) break;
  }
  return out;
}
// v20: 1 số case viết round.prompt thành 1 khối dài liền (không có "\n" tách
// dòng thủ công, vd câu Q1 của nhiều case) — khi đó promptLines chỉ có ĐÚNG
// 1 "dòng" rất dài, hiện "..." xong là cả khối chữ dài bật ra 1 lúc, mất hẳn
// cảm giác "đang gõ từ từ". Tự động chẻ nhỏ mọi dòng quá dài theo CÂU (dấu
// chấm/hỏi/than) thành nhiều bong bóng liên tiếp — không cần sửa lại data
// từng case, áp dụng chung cho mọi round kể cả Q1.
const LONG_LINE_SPLIT_LEN = 70;
function splitLongLines(lines: string[]): string[] {
  const out: string[] = [];
  for (const line of lines) {
    if (line.length <= LONG_LINE_SPLIT_LEN) {
      out.push(line);
      continue;
    }
    const sentences = line.match(/[^.!?]+[.!?]+(\s+|$)|[^.!?]+$/g) ?? [line];
    let buf = "";
    for (const raw of sentences) {
      const s = raw.trim();
      if (!s) continue;
      if (buf && buf.length + s.length + 1 > LONG_LINE_SPLIT_LEN) {
        out.push(buf);
        buf = s;
      } else {
        buf = buf ? `${buf} ${s}` : s;
      }
    }
    if (buf) out.push(buf);
  }
  return out;
}

// v20: nghỉ 1 nhịp ngắn SAU khi 1 dòng vừa hiện xong, TRƯỚC khi dòng kế bắt
// đầu gõ — trước đây 2 việc này xảy ra chung 1 tick (dòng vừa hiện xong +
// dấu "..." dòng sau bật lên ngay lập tức), nhìn dồn dập/máy móc. Nghỉ 1
// chút cho mắt kịp đọc dòng vừa xong rồi mới thấy dòng kế bắt đầu "gõ".
const QUESTION_GAP_MS = 280;
// v20: 4 đáp án gợi ý hiện LẦN LƯỢT từng cái một (không bật hết 1 lúc cả
// khối) — mỗi đáp án cách nhau nhịp này.
const CHIP_REVEAL_STAGGER_MS = 160;
// v24 (theo yêu cầu người dùng): bật lại khối chip — không còn ô gõ tay
// nữa, người chơi CHỈ bấm chọn 1 trong 4 đáp án hiện thẳng trong khung
// chat. Hằng số giữ lại (thay vì xoá hẳn điều kiện) để còn chỗ bật/tắt
// nhanh nếu sau này cần quay lại ô gõ tay.
const CHIPS_HIDDEN = false;
// v22 (fix theo feedback, bản cuối): 2 cơ chế gợi ý TÁCH RIÊNG hoàn toàn,
// không dùng chung ngân sách:
// - 💡 hint (bong bóng vàng nhỏ): mỗi CÂU chỉ dùng được 1 lần (dùng xong
//   khoá luôn tới câu đó, câu khác lại dùng được) — NGOÀI RA còn 1 ngân
//   sách tổng HINT_BUDGET_TOTAL lần cho CẢ case (dùng ở câu nào mất câu đó,
//   không hồi lại); hết ngân sách tổng thì bấm (ở câu MỚI, chưa khoá) sẽ ra
//   thẳng link store thay vì hiện gợi ý.
// - 👁 Reveal Hint (overlay 4 đáp án): không khoá theo câu, chỉ có ngân
//   sách tổng REVEAL_BUDGET_TOTAL lần cho cả case; hết thì bấm tiếp ra
//   thẳng link store.
const HINT_BUDGET_TOTAL = 3;
const REVEAL_BUDGET_TOTAL = 2;

/**
 * v10: clone y hệt popup câu hỏi của V8 — 1 "thẻ câu hỏi" tĩnh (không phải
 * khung chat cuộn dần như v4/v9): header căn giữa (nút thu gọn, "Question
 * x/y", avatar+icon mắt, tên), rồi tới card trắng (Question x/y + 💡, câu
 * hỏi, 4 lựa chọn khoá), rồi nút "keep snooping his phone" để đóng lại.
 */
export default function EvidenceChat({
  caseData,
  onEvidenceFound,
  onAllSolved,
  expanded,
  onExpandedChange,
  onDismiss,
  unlocked,
  onDevJump,
}: EvidenceChatProps) {
  // Thanh QA nhanh để lướt xem nội dung mọi câu hỏi không cần tìm đúng manh
  // mối trong phone — chỉ hiện khi URL có #dev (cùng điều kiện với DevBar).
  const [devReview] = useState(() => /dev/.test(location.hash));
  const [roundIndex, setRoundIndex] = useState(0);
  // v22 (fix): ngân sách 💡 hint DÙNG CHUNG cho cả case (3 lần tổng) —
  // KHÔNG bị reset trong resetForRound(), giảm dần vĩnh viễn qua các round.
  // Hết ngân sách này thì useHint() sẽ ra link store thay vì hiện gợi ý.
  const [hintUsesLeft, setHintUsesLeft] = useState(HINT_BUDGET_TOTAL);
  // v22: KHOÁ RIÊNG theo từng câu — mỗi câu chỉ dùng 💡 được 1 lần, dùng
  // rồi thì khoá tới hết câu đó (nút disabled), sang câu mới reset lại
  // false (xem resetForRound). Độc lập với hintUsesLeft ở trên.
  const [hintUsedThisRound, setHintUsedThisRound] = useState(false);
  // v22: ngân sách 👁 Reveal Hint — TÁCH RIÊNG hoàn toàn khỏi 💡 hint, chỉ
  // có tổng REVEAL_BUDGET_TOTAL lần cho cả case, không khoá theo câu, không
  // hồi lại khi sang round mới.
  const [revealUsesLeft, setRevealUsesLeft] = useState(REVEAL_BUDGET_TOTAL);
  const [showHint, setShowHint] = useState(false);
  // v24 (theo feedback — "bấm hint sau khi trả lời sai thì nó hiện lên
  // TRÊN cả đáp án sai trước đó, đáng ra phải nối tiếp xuống dưới"): ghi
  // lại wrongLog.length NGAY lúc bấm hint — tức bong bóng hint sẽ chen vào
  // đúng vị trí đó khi gộp chung với wrongLog để render theo đúng thứ tự
  // THỜI GIAN thật, thay vì luôn cố định đứng TRƯỚC mọi wrongLog như cũ.
  const [hintInsertedAt, setHintInsertedAt] = useState(0);
  // v22: overlay "Reveal Hint" toàn màn (mắt/bulb ở thanh gõ mở ra) — gộp
  // lại ĐÚNG nội dung đã có (round.hint, round.choices) vào 1 khung lớn dễ
  // đọc hơn, theo khung video tham khảo, KHÔNG phải dữ liệu/cơ chế mới.
  const [showHintOverlay, setShowHintOverlay] = useState(false);
  // v20: xem định nghĩa Phase ở trên — bước hiện tại của mô phỏng chat.
  const [phase, setPhase] = useState<Phase>("idle");
  // Nội dung bong bóng "mình" đang hiện — null khi idle, "" rồi chạy dần
  // ra chữ thật khi phase=typingMe (xem pickChip).
  const [sentText, setSentText] = useState<string | null>(null);
  // Mỗi câu chọn sai hiện 1 dòng wrongReply khác nhau (hết mảng thì lặp dòng
  // cuối) — đếm riêng theo câu, reset khi sang round mới.
  const [wrongAttempts, setWrongAttempts] = useState(0);
  // v20: các đáp án ĐÃ bị chọn sai trong round này — đáp án đó ẩn dần đi
  // khỏi khối gợi ý (không bao giờ hiện lại ở round này), còn lại vẫn chọn
  // tiếp được. Reset khi sang round mới.
  const [triedWrong, setTriedWrong] = useState<Set<string>>(new Set());
  // v22 (fix): các lượt trả lời SAI đã "chốt" xong (hết hiệu ứng, đã nhận
  // wrongReply) — trước đây dọn về rỗng (setSentText(null)) ngay sau khi
  // phản hồi xong, làm cả câu sai lẫn lời đáp "Not that..." biến mất khỏi
  // khung chat sau vài giây, trông như bị xoá. Giờ mỗi lượt sai được CHỐT
  // lại vĩnh viễn vào đây (như 1 đoạn chat đã xong), không tự ẩn nữa —
  // reset về rỗng khi sang round mới (xem resetForRound).
  const [wrongLog, setWrongLog] = useState<{ text: string; reply: string }[]>([]);
  // v20: số dòng của round.prompt ĐÃ "nhắn" xong (0 = đang gõ dòng đầu, chưa
  // hiện dòng nào) — xem effect bên dưới. questionShown = đã nhắn hết toàn
  // bộ câu hỏi (kể cả dòng dẫn truyện lẫn câu hỏi thật), lúc đó mới cho dùng
  // hint/chip/ô nhập.
  const [lineIndex, setLineIndex] = useState(0);
  // v20: true = đang ở nhịp nghỉ NGẮN giữa 2 dòng (dòng lineIndex-1 vừa
  // hiện xong, dòng lineIndex CHƯA bắt đầu gõ "..." vội) — xem effect dưới
  // + QUESTION_GAP_MS ở trên.
  const [lineGap, setLineGap] = useState(false);
  // v20: số đáp án gợi ý ĐÃ hiện ra (0..round.choices.length) — tăng dần
  // từng cái 1 sau khi câu hỏi hiện xong, xem effect bên dưới.
  const [chipsRevealed, setChipsRevealed] = useState(0);
  // v24 (theo yêu cầu người dùng): khối 3 đáp án tự THỤT XUỐNG (ẩn) khi
  // người chơi chủ động cuộn khung chat lên xem lại câu hỏi/đoạn hội thoại
  // cũ — bấm nút mũi tên mới "sổ" (mở) lại. Xem handleLogScroll +
  // .choicesToggle bên dưới.
  const [answersCollapsed, setAnswersCollapsed] = useState(false);
  // v22: ô gõ đáp án thật (song song với chip, không thay thế) — giá trị
  // đang gõ dở, chưa gửi.
  const [typedValue, setTypedValue] = useState("");
  // v20: lịch sử các câu ĐÃ trả lời đúng trong case này — hiện lại tĩnh phía
  // trên, cuộn lên trên khi câu mới xuất hiện, giống 1 đoạn chat thật tích
  // luỹ dần thay vì xoá sạch mỗi khi sang round (điều người chơi vừa yêu
  // cầu). Đẩy vào đây đúng lúc goNext() thật sự chuyển sang round sau, để
  // không hiện trùng với đoạn trao đổi "sống" (sentText) đang đứng lại đọc.
  const [history, setHistory] = useState<
    { prompt: string; picked: string; correctReply: string; roundNum: number }[]
  >([]);
  const typeTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  // Timer chờ "..." trước khi bắt đầu gõ chữ thật (xem TYPING_ME_DOTS_MS).
  const dotsTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showConfetti, setShowConfetti] = useState(false);
  // true ngay sau khi trả lời đúng + chuyển sang câu mới (hoặc mới vào case) —
  // người chơi CHƯA bắt đầu đi tìm manh mối của câu này, nên lần đóng popup
  // ĐẦU TIÊN ở trạng thái này phải về home (đứng lại app của câu cũ không còn
  // ý nghĩa gì nữa). Dùng 1 lần rồi tắt — các lần đóng popup SAU đó trong khi
  // đang dở tìm manh mối của CHÍNH câu này thì giữ nguyên màn hình như cũ.
  const [justAdvanced, setJustAdvanced] = useState(true);
  // Sau khi trả lời đúng câu 1 — teaser EndCard che kín toàn màn hình, có
  // nút mũi tên nhỏ ở trên để thu gọn lại, tiếp tục chơi câu 2/3.
  const [showEndTeaser, setShowEndTeaser] = useState(false);

  // Báo cho AppLovin biết người chơi bắt đầu phần hỏi-đáp manh mối (ngay khi
  // thẻ câu hỏi đầu tiên hiện ra, cùng lúc màn "phone" mount).
  useEffect(() => {
    trackPlayableEvent("CHALLENGE_STARTED");
  }, []);

  const rounds = caseData.evidenceRounds;
  const round = rounds[roundIndex];
  const isLastRound = roundIndex === rounds.length - 1;
  // Đúng và đã/đang hiện lời đáp thật — tương đương correctPick trước đây.
  const answeredCorrectly = phase === "correctTyping" || phase === "correctDone";
  // v20: tách round.prompt thành nhiều dòng (data gốc ngăn cách bằng "\n") —
  // mỗi dòng "nhắn" thành 1 bong bóng riêng (xem lineIndex ở trên).
  const promptLines = round ? splitLongLines(round.prompt.split("\n").filter((l) => l.trim())) : [];
  const questionShown = lineIndex >= promptLines.length && promptLines.length > 0;
  // v24 (theo yêu cầu người dùng): chỉ hiện 3 đáp án thay vì 4 — round.choices
  // luôn là [đúng, ...3 nhiễu] đã xáo (seededShuffle), bỏ bớt ĐÚNG 1 đáp án
  // NHIỄU cuối cùng trong mảng đã xáo (giữ nguyên thứ tự tương đối 3 đáp án
  // còn lại, kể cả đáp án đúng — không ép đáp án đúng về vị trí cố định nào,
  // tránh lộ đáp án qua vị trí).
  const displayedChoices = (() => {
    if (!round) return [];
    const lastWrongIdx = round.choices.map((_, i) => i).reverse().find((i) => round.choices[i] !== round.correct);
    if (lastWrongIdx === undefined) return round.choices.slice(0, 3);
    return round.choices.filter((_, i) => i !== lastWrongIdx);
  })();

  // v24 (fix theo feedback — "bấm hint sau khi trả lời sai thì nó hiện lên
  // TRÊN cả đáp án sai trước đó"): tách JSX bong bóng hint ra 1 biến dùng
  // chung, để chèn vào ĐÚNG vị trí (xem hintInsertedAt) khi gộp với
  // wrongLog bên dưới, thay vì lặp lại y hệt ở 2 chỗ.
  const hintBubbleNode = round && questionShown && showHint && !answeredCorrectly && (
    <div className={styles.bubbleRow}>
      <div className={styles.hintBubbleWrap}>
        <span className={styles.hintMark}>💡</span>
        <div className={styles.hintBubble}>
          {round.hint}
          <button type="button" className={styles.hintBubbleBack} onClick={() => onExpandedChange(false)}>
            ← Back to the phone
          </button>
        </div>
      </div>
    </div>
  );

  // v20: CHỈ khung chat (.log) cuộn — header/ô nhập/nút snoop đứng yên cố
  // định phía trên/dưới nó (xem .sheet/.log trong scss: sheet giờ
  // overflow:hidden, log mới là vùng overflow-y:auto thật sự). Trước đây cả
  // .sheet cuộn chung 1 khối nên header/thanh dưới bị trôi lên xuống theo —
  // đó là nguyên nhân chính gây cảm giác "giật" khi có câu mới/trả lời mới.
  const logRef = useRef<HTMLDivElement>(null);
  // v20: "sending"/"wrongShown" KHÔNG thêm bong bóng mới nào — chỉ đổi màu
  // bong bóng "mình" đã có sẵn (trung tính → chờ biết kết quả). Trước đây
  // cuộn lại mỗi lần phase đổi (kể cả 2 phase này), dồn quá nhiều lần cuộn
  // "smooth" trong khoảng thời gian ngắn (vd "sending" chỉ dài 350ms) khiến
  // animation cuộn trước chưa xong đã bị 1 animation cuộn khác đè lên —
  // nhìn giật dù mỗi lần cuộn riêng lẻ đều mượt. Gộp 2 phase này lại thành
  // cùng 1 "điểm cuộn" với phase liền trước để bớt số lần cuộn thật sự.
  const scrollKey = phase === "sending" || phase === "wrongShown" ? null : phase;
  useEffect(() => {
    // v20: nguồn gốc giật thật sự hoá ra là lỗi flexbox ở .choices (đã fix
    // bằng flex-shrink:0 — xem comment ở đó), KHÔNG phải do bản thân cuộn
    // "smooth". Giờ chiều cao mỗi lần luôn tính đúng ngay từ đầu nên cuộn
    // mượt (nhẹ nhàng, có easing) là an toàn, không còn cộng dồn/chồng lấp
    // như trước. Đợi 1 khung hình (rAF) trước khi đọc scrollHeight — effect
    // chạy ngay sau commit nhưng layout của nội dung VỪA thêm (vd khối 4
    // đáp án, hoặc khối vừa co lại sau khi 1 đáp án sai bị ẩn) đôi khi chưa
    // kịp "chốt" xong trong cùng tick.
    if (!expanded) return;
    const raf = requestAnimationFrame(() => {
      logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
    });
    return () => cancelAnimationFrame(raf);
    // v22 (fix): thiếu showHint trong dependency — bấm 💡 hiện bong bóng
    // hint vàng (thêm hẳn 1 khối mới bên dưới câu hỏi) nhưng khung chat
    // không tự cuộn xuống, hint bị khuất phải tự kéo tay mới thấy.
  }, [expanded, roundIndex, scrollKey, lineIndex, lineGap, chipsRevealed, history.length, showHint, wrongLog.length]);

  // v24 (theo yêu cầu người dùng): người chơi chủ động kéo/cuộn (lăn chuột
  // hoặc vuốt tay) khung chat lên xem lại câu hỏi/đoạn hội thoại cũ thì khối
  // đáp án tự thụt xuống (ẩn) để nhường chỗ đọc — bấm nút mũi tên mới mở lại.
  // Dùng onWheel/onTouchMove (cử chỉ THẬT của tay/chuột) thay vì lắng nghe sự
  // kiện "scroll" suông — "scroll" còn nổ ra cả lúc .log tự cuộn xuống đáy
  // bằng code (scrollTo ở effect ngay trên), sẽ tưởng nhầm là người chơi vừa
  // cuộn tay và tự ẩn luôn khối đáp án ngay sau khi vừa hiện xong.
  const handleUserScrollGesture = () => {
    if (!questionShown || answersCollapsed) return;
    setAnswersCollapsed(true);
  };

  // v20: TRƯỚC đây việc "dọn dẹp" khi sang round mới (showHint/phase/
  // sentText/lineIndex/...) nằm trong 1 useEffect phụ thuộc [roundIndex] —
  // effect chỉ chạy SAU KHI commit, nghĩa là có ĐÚNG 1 khung hình/tick mà
  // roundIndex đã là số MỚI (header "Question x/y" đã đổi) nhưng
  // phase/sentText vẫn còn là của round CŨ (bong bóng/badge câu trước vẫn
  // hiện) — đúng hiện tượng "lưng chừng" gây giật khi câu mới xuất hiện mà
  // video quay lại bắt được. Gộp hết vào 1 hàm, gọi ĐỒNG BỘ ngay tại chỗ
  // đổi roundIndex (goNext/devPrev/devSkip) — React 18 tự batch mọi setState
  // gọi cùng lúc (kể cả trong setTimeout) thành đúng 1 lần render, nên
  // roundIndex mới và mọi state dọn dẹp luôn xuất hiện CÙNG 1 khung hình.
  const resetForRound = () => {
    setShowHint(false);
    setHintInsertedAt(0);
    // v22 (fix theo feedback): hintUsesLeft (ngân sách TỔNG 💡 hint) và
    // revealUsesLeft (ngân sách TỔNG 👁 reveal) KHÔNG reset ở đây nữa — cả
    // 2 dùng chung cho cả case, giảm dần vĩnh viễn. Chỉ có khoá-theo-câu
    // của 💡 hint (hintUsedThisRound) là reset mỗi round, cho dùng lại.
    setHintUsedThisRound(false);
    setPhase("idle");
    setSentText(null);
    setWrongAttempts(0);
    setTriedWrong(new Set());
    setWrongLog([]);
    setShowConfetti(false);
    setLineIndex(0);
    setLineGap(false);
    setChipsRevealed(0);
    setAnswersCollapsed(false);
    // v22: dọn luôn bản nháp đang gõ dở — không thì câu mới hiện ra vẫn còn
    // chữ của câu TRƯỚC trong ô nhập, lỡ tay Enter là gửi nhầm đáp án cũ.
    setTypedValue("");
    setShowHintOverlay(false);
    if (typeTimer.current) clearInterval(typeTimer.current);
    if (dotsTimer.current) clearTimeout(dotsTimer.current);
  };

  // v24 (theo yêu cầu người dùng — "hiện từng cái giật lắm"): bỏ hẳn kiểu
  // hiện LẦN LƯỢT từng đáp án 1 (trước đây mỗi đáp án 1 tick + 1 lần cuộn
  // riêng, cộng dồn lại nhìn giật) — giờ hiện ĐỦ 3 đáp án CÙNG 1 lúc, chỉ
  // chờ 1 nhịp ngắn sau khi câu hỏi gõ xong rồi bật hẳn cả khối, mỗi chip
  // tự fade-in nhẹ (CSS chipIn) trong cùng 1 khung hình — mượt hơn hẳn so
  // với 3 lần setState rời rạc.
  useEffect(() => {
    if (CHIPS_HIDDEN || !expanded || !questionShown || !round) return;
    if (chipsRevealed >= displayedChoices.length) return;
    const t = setTimeout(() => setChipsRevealed(displayedChoices.length), CHIP_REVEAL_STAGGER_MS);
    return () => clearTimeout(t);
  }, [expanded, questionShown, chipsRevealed, roundIndex, displayedChoices.length]);

  // v20: lần lượt "nhắn" từng dòng của round.prompt vào khung chat — mỗi
  // dòng gõ "..." xong (thời gian tỉ lệ độ dài dòng, xem questionTypingDuration)
  // mới HIỆN dòng đó, rồi nghỉ 1 nhịp (QUESTION_GAP_MS, xem lineGap) trước
  // khi dòng kế bắt đầu gõ "..." — tránh cảnh dòng vừa hiện xong là dòng sau
  // gõ ngay lập tức trong cùng 1 tick, nhìn dồn dập. CHỈ chạy khi popup đang
  // mở (expanded) — trước đây không có điều kiện này nên Q1 thường gõ ngầm
  // xong trước khi người chơi kịp mở popup ra xem, nhìn như hiện tức thì
  // không có hiệu ứng gõ; còn Q2 trở đi thì luôn thấy vì popup đã mở sẵn
  // lúc round đổi.
  useEffect(() => {
    if (!expanded || !round) return;
    if (lineIndex >= promptLines.length) return;
    if (lineGap) {
      const t = setTimeout(() => setLineGap(false), QUESTION_GAP_MS);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => {
      setLineIndex((n) => n + 1);
      setLineGap(true);
    }, questionTypingDuration(promptLines[lineIndex]));
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expanded, roundIndex, lineIndex, lineGap]);

  // Sau khi trả lời đúng: đoạn chat dẫn truyện ở lại ~5s rồi tự sang câu sau.
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Mốc % câu đã trả lời đúng đã báo cho AppLovin rồi — mỗi mốc chỉ báo 1 lần
  // (case 3 câu có thể nhảy qua nhiều mốc cùng lúc ở 1 câu).
  const milestonesFired = useRef<Set<25 | 50 | 75>>(new Set());
  const goNext = () => {
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    advanceTimer.current = null;
    if (round && sentText) {
      setHistory((h) => [
        ...h,
        { prompt: round.prompt, picked: sentText, correctReply: round.correctReply, roundNum: roundIndex + 1 },
      ]);
    }
    if (isLastRound) onAllSolved();
    else {
      resetForRound();
      setRoundIndex((r) => r + 1);
      setJustAdvanced(true);
    }
  };
  useEffect(() => () => {
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
  }, []);

  // v20: chuỗi các Phase sau khi gửi 1 đáp án — xem định nghĩa Phase ở trên.
  // "Next"/tự chuyển câu chỉ bấm được SAU khi lời đáp đúng hiện đủ
  // (correctDone), nên advanceTimer đặt trong nhánh đó, không đặt ngay lúc
  // gửi nữa.
  useEffect(() => {
    if (phase === "correctTyping") {
      const t = setTimeout(() => {
        setPhase("correctDone");
        advanceTimer.current = setTimeout(goNext, NEXT_DELAY_MS);
      }, TYPING_THEM_MS);
      return () => clearTimeout(t);
    }
    if (phase === "wrongShown") {
      const t = setTimeout(() => setPhase("wrongReplying"), WRONG_HOLD_MS);
      return () => clearTimeout(t);
    }
    if (phase === "wrongReplying") {
      const t = setTimeout(() => {
        // v20: đáp án vừa sai (sentText lúc này) được thêm vào triedWrong
        // NGAY lúc dọn sentText — chip của nó chuyển thẳng từ "đỏ" sang "ẩn
        // dần" trong cùng 1 nhịp, không có khoảng chớp màu thường ở giữa.
        if (sentText) {
          setTriedWrong((s) => new Set(s).add(sentText));
          setWrongLog((log) => [
            ...log,
            { text: sentText, reply: round?.wrongReply[Math.min(wrongAttempts - 1, round.wrongReply.length - 1)] ?? "" },
          ]);
        }
        setPhase("idle");
        setSentText(null);
      }, WRONG_REPLY_MS);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, roundIndex]);

  // Đánh giá đáp án đã chạy chữ xong — giữ nguyên hệt logic so khớp/điểm/
  // milestone/confetti/teaser của bản cũ, chỉ dời phần HIỂN THỊ lời đáp ra
  // sau 1 nhịp "đang nhập" thay vì đổi ngay lập tức.
  const evaluate = (choice: string) => {
    if (!round) return;
    // v22: so khớp chuẩn hoá (xem normalizeAnswer) — cho phép đáp án gõ tay
    // sai hoa/thường hay thừa khoảng trắng vẫn tính đúng; chip gửi nguyên
    // văn round.correct nên không đổi hành vi cũ của chip.
    if (normalizeAnswer(choice) === normalizeAnswer(round.correct)) {
      onEvidenceFound();

      const pct = ((roundIndex + 1) / caseData.evidenceTotal) * 100;
      for (const m of [25, 50, 75] as const) {
        if (pct >= m && !milestonesFired.current.has(m)) {
          milestonesFired.current.add(m);
          trackPlayableEvent(`CHALLENGE_PASS_${m}`);
        }
      }
      if (isLastRound) trackPlayableEvent("CHALLENGE_SOLVED");

      // v20: rút ngắn 3000ms → 1800ms — tổng thời gian round đứng lại đọc
      // trước khi tự chuyển câu (correctTyping 900ms + correctDone chờ
      // NEXT_DELAY_MS) vẫn thừa dư để confetti tắt hẳn TRƯỚC khi câu mới
      // hiện, dù vậy vẫn reset cứng ở effect roundIndex phía trên cho chắc.
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 1800);

      // v20: Teaser EndCard hiện sau khi xong câu thứ 8 — CHỈ khi case còn
      // câu để chơi tiếp sau đó. Trước đây case NGẮN HƠN 8 câu thì teaser
      // rơi đúng vào câu CUỐI CÙNG (Math.min(8, rounds.length)-1 = round
      // cuối), xong câu cuối là EndCard thật (App.tsx, qua onAllSolved)
      // cũng hiện gần như ngay sau đó — 2 màn "kết thúc" chồng lên nhau,
      // nhìn như lỗi hiện 2 EndCard. Giờ bỏ hẳn teaser nếu nó trùng câu
      // cuối, chỉ còn đúng 1 EndCard thật.
      if (!isLastRound && roundIndex === TEASER_AFTER_ROUND - 1) {
        setTimeout(() => setShowEndTeaser(true), 700);
      }

      setPhase("correctTyping");
    } else {
      setWrongAttempts((n) => n + 1);
      setPhase("wrongShown");
    }
  };

  // Bấm 1 trong 4 chip: không còn ô nhập thật nữa — bong bóng "mình" hiện
  // "..." (đang nhập) 1 nhịp trước (phase=typingMeDots), RỒI chữ mới chạy
  // dần ra (phase=typingMe), gõ xong đứng 1 nhịp ngắn (phase=sending) rồi
  // mới biết đúng/sai. Luôn bấm được bất kể unlocked hay chưa, y hệt hành
  // vi bản cũ (unlocked chỉ đổi bàn tay gợi ý).
  const pickChip = (choice: string) => {
    if (!round || phase !== "idle") return;
    setShowHint(false);
    if (dotsTimer.current) clearTimeout(dotsTimer.current);
    if (typeTimer.current) clearInterval(typeTimer.current);
    setPhase("typingMeDots");
    setSentText(null);

    // v22 (theo yêu cầu người dùng): gõ tay GẦN ĐÚNG (isCloseEnough, sai
    // lệch nhỏ — thiếu/thừa/gõ nhầm 1-2 ký tự) thì tự "sửa lại" thành đúng
    // chính tả round.correct trước khi hiện ra bong bóng + chấm điểm — không
    // chỉ ngầm chấp nhận gõ sai mà hiện nguyên văn gõ sai trong khung chat,
    // trông giống bị lỗi hiển thị. Chip/biến thể Reveal Hint vốn đã gửi
    // round.correct y nguyên nên isCloseEnough luôn khớp "exact" ở đây,
    // không bị đổi gì (sent === correct sẵn).
    const sent =
      round && isCloseEnough(choice, round.correct) ? round.correct : choice;

    dotsTimer.current = setTimeout(() => {
      dotsTimer.current = null;
      setPhase("typingMe");
      setSentText("");
      let i = 0;
      typeTimer.current = setInterval(() => {
        i += 1;
        setSentText(sent.slice(0, i));
        if (i >= sent.length) {
          if (typeTimer.current) clearInterval(typeTimer.current);
          typeTimer.current = null;
          setPhase("sending");
          setTimeout(() => evaluate(sent), SEND_GAP_MS);
        }
      }, CHIP_TYPE_MS);
    }, TYPING_ME_DOTS_MS);
  };

  // v22: gửi đáp án GÕ TAY — dùng lại NGUYÊN pipeline của pickChip (cùng
  // hiệu ứng "..." rồi chữ chạy dần vào bong bóng) thay vì tự viết luồng
  // riêng, để hành vi đúng/sai, confetti, milestone... giống hệt chip,
  // không có đường rẽ nhánh thứ 2 phải giữ đồng bộ về sau.
  // v22 (sau feedback, đổi lại): gửi xong là XOÁ ô nhập ngay — câu đã gửi
  // chỉ còn lưu trên bong bóng chat (sentText/history), KHÔNG lưu lại ở ô
  // nhập nữa dù đúng hay sai.
  const submitTyped = () => {
    const value = typedValue.trim();
    if (!value || phase !== "idle") return;
    setTypedValue("");
    pickChip(value);
  };

  useEffect(() => () => {
    if (typeTimer.current) clearInterval(typeTimer.current);
    if (dotsTimer.current) clearTimeout(dotsTimer.current);
  }, []);

  // v22 (fix theo feedback): mỗi câu chỉ dùng 💡 được 1 lần (hintUsedThisRound
  // khoá lại tới hết câu này) — NGOÀI RA còn ngân sách TỔNG hintUsesLeft cho
  // cả case; hết ngân sách tổng thì bấm (ở câu MỚI, chưa khoá) ra thẳng
  // link store thay vì hiện gợi ý.
  const useHint = () => {
    if (hintUsedThisRound) return;
    if (hintUsesLeft <= 0) {
      openLinkApp();
      return;
    }
    setHintUsesLeft((n) => n - 1);
    setHintUsedThisRound(true);
    setHintInsertedAt(wrongLog.length);
    setShowHint(true);
  };

  // v22 (fix theo feedback): 👁 Reveal Hint TÁCH RIÊNG hoàn toàn khỏi 💡
  // hint — không khoá theo câu, chỉ có ngân sách TỔNG revealUsesLeft cho cả
  // case; hết thì bấm tiếp ra thẳng link store thay vì mở overlay.
  const openHintOverlay = () => {
    if (revealUsesLeft <= 0) {
      openLinkApp();
      return;
    }
    setRevealUsesLeft((n) => n - 1);
    setShowHintOverlay(true);
  };

  // QA review (#dev): lướt qua mọi câu hỏi/đáp án trong case mà không cần
  // thật sự tìm đúng manh mối trong phone — không đụng tới điểm/milestone/
  // confetti/teaser của luồng chơi thật.
  const devPrev = () => {
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    advanceTimer.current = null;
    resetForRound();
    setRoundIndex((r) => {
      const next = Math.max(0, r - 1);
      onDevJump?.(next);
      return next;
    });
  };
  const devSkip = () => {
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    advanceTimer.current = null;
    if (isLastRound) onAllSolved();
    else {
      resetForRound();
      setRoundIndex((r) => {
        const next = r + 1;
        onDevJump?.(next);
        return next;
      });
    }
  };

  // Đóng popup (nút X, chạm ra ngoài, hoặc "keep snooping"): về home khi
  // đang ở 1 trong 2 trạng thái "chưa thật sự bắt đầu tìm câu này" —
  // correctPick (vừa đúng, sắp tự chuyển câu) hoặc justAdvanced (câu mới vừa
  // hiện, màn hình hiện tại là tàn dư của app câu TRƯỚC, không còn liên quan).
  // Ngược lại (đang dở tìm manh mối thật của câu hiện tại) thì chỉ thu gọn
  // popup, giữ nguyên màn hình đang ở — đúng yêu cầu "đâu đang làm ở đó".
  const handleDismiss = () => {
    if (answeredCorrectly || justAdvanced) {
      setJustAdvanced(false);
      onDismiss();
    } else {
      onExpandedChange(false);
    }
  };

  // v22: bỏ hẳn thanh chat thu gọn (preview câu hỏi + avatar) từng portal
  // vào #phone-below-bar — người dùng yêu cầu thay bằng ĐÚNG 1 thanh CTA
  // "Open Questions" cố định ở đáy (BottomCtaBar, xem App.tsx/PhoneFrame),
  // không còn 2 thanh chồng nhau nữa. Mở lại popup giờ CHỈ qua nút đó
  // (gọi onExpandedChange(true) y hệt onClick cũ của .bar).
  if (!expanded) return null;

  return (
    <>
      <div className={styles.backdrop} onClick={handleDismiss} />
      <div className={styles.sheet}>
        {/* v20: header dạng hàng ngang kiểu khung chat thật (back + avatar +
            tên/subtitle + coin/tim trang trí), thay cho header xếp dọc căn
            giữa kiểu thẻ tĩnh trước đây. Icon mắt (nhận diện "đang theo dõi"
            của game) giữ lại nhưng thu nhỏ thành badge đè góc avatar. */}
        <div className={styles.chatHeader}>
          <button
            type="button"
            className={styles.collapseBtn}
            onClick={handleDismiss}
            aria-label="Collapse"
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none">
              <path d="M5 9l7 7 7-7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          {round && (
            <div className={styles.headerAvatarWrap}>
              <img className={styles.headerAvatar} src={round.informant.avatar} alt={round.informant.name} />
              <span className={styles.headerEyeBadge}>
                <svg viewBox="0 0 40 24" width="13" height="8" fill="none">
                  <path
                    d="M2 12c4-8 12-10 18-10s14 2 18 10c-4 8-12 10-18 10S6 20 2 12z"
                    stroke="currentColor"
                    strokeWidth="2.4"
                  />
                  <circle cx="20" cy="12" r="4" stroke="currentColor" strokeWidth="2.4" />
                </svg>
              </span>
            </div>
          )}

          <div className={styles.headerText}>
            {round && <span className={styles.headerName}>{round.informant.name}</span>}
            {/* v24 (theo design tham khảo): "Question X of Y" thay vì
                "Question X/Y". */}
            <span className={styles.headerSubtitle}>
              Question {roundIndex + 1} of {caseData.evidenceTotal}
            </span>
          </div>

          {/* v22: badge tym trang trí cạnh header, theo khung video tham
              khảo — KHÔNG có coin (người dùng yêu cầu bỏ hẳn), KHÔNG có
              logic thật phía sau. Nút folder/cờ đã bỏ — không dùng tới. */}
          <div className={styles.headerIcons} aria-hidden="true">
            <span className={styles.headerHeartPill}>
              <Icon src={iconHeartFilled} size={13} />
              <span>3</span>
            </span>
          </div>
        </div>

        {/* v24 (theo design tham khảo): thanh tiến trình N đoạn ngay dưới
            header — đoạn ĐÃ qua (kể cả câu đang làm) tô đậm, còn lại mờ. */}
        <div className={styles.progressTrack} aria-hidden="true">
          {Array.from({ length: caseData.evidenceTotal }).map((_, i) => (
            <span
              key={i}
              className={`${styles.progressSeg} ${i <= roundIndex ? styles.progressSegActive : ""}`}
            />
          ))}
        </div>

        {/* v20: tạm ẩn thanh QA Back/Skip (nút vàng) để review UI thật cho
            sạch, không bị che/rối mắt — devReview/devPrev/devSkip vẫn giữ
            nguyên, chỉ bỏ render, cần lại cho QA thì bật dòng dưới lên. */}
        {false && devReview && (
          <div className={styles.devReviewBar}>
            <button type="button" onClick={devPrev} disabled={roundIndex === 0}>
              ⏮ Back
            </button>
            <span>
              {roundIndex + 1}/{rounds.length}
            </span>
            <button type="button" onClick={devSkip}>
              {isLastRound ? "Finish ⏭" : "Skip ⏭"}
            </button>
          </div>
        )}

        {/* v20: 1 khung chat liên tục duy nhất — câu hỏi "nhắn" vào như tin
            nhắn thật (3 chấm rồi mới hiện chữ), kèm vài phương án trả lời
            mẫu hiện ngay dưới câu hỏi (như gợi ý trả lời nhanh), rồi tới
            đoạn trao đổi khi gửi — tất cả cùng 1 dòng chảy, không còn tách
            riêng ra 1 "thẻ câu hỏi" tĩnh như trước. */}
        {round && (
          <div
            className={styles.log}
            ref={logRef}
            onWheel={handleUserScrollGesture}
            onTouchMove={handleUserScrollGesture}
          >
            {/* v20: lịch sử các câu ĐÃ qua — tĩnh, không tương tác, cuộn lên
                trên như 1 đoạn chat thật thay vì biến mất mỗi khi sang câu.
                Tách prompt thành nhiều bong bóng y hệt câu đang sống (trước
                đây nhồi nguyên cục h.prompt vào 1 bong bóng, các dòng dính
                chùm vào nhau không tách được). */}
            {history.map((h, i) => {
              // v22 (fix): phải tách dòng Y HỆT câu đang "sống" ở dưới
              // (promptLines = splitLongLines(...), không phải chỉ split
              // "\n" trơn) — thiếu splitLongLines ở đây làm prompt 1 dòng
              // dài (không có \n thật) hiện riêng lẻ nhiều bong bóng lúc
              // đang hỏi, nhưng vừa trả lời xong lại dồn lại thành 1 bong
              // bóng to dính liền khi bị đẩy vào history, trông như câu hỏi
              // bị đổi thành câu khác.
              const lines = splitLongLines(h.prompt.split("\n").filter((l) => l.trim()));
              return (
                <div key={i} className={styles.replyChat}>
                  {/* v20: .noEntrance — lịch sử KHÔNG tự fade/trượt lúc mount
                      nữa. Đáp án đúng này vừa là đoạn chat "sống" (sentText)
                      hiện đủ xong rồi mới bị đẩy vào history ngay lúc round
                      đổi — nếu để animate lại, đúng y hệt nội dung vừa đọc
                      xong lại "bật" lên lần nữa trong cùng 1 khắc, nhìn giật.
                      Archive thì hiện thẳng, không hiệu ứng, mới KHÔNG giật. */}
                  {lines.map((line, li) =>
                    li === lines.length - 1 ? (
                      <div key={li} className={styles.questionBubbleWrap}>
                        <div className={`${styles.replyThem} ${styles.questionBubble} ${styles.noEntrance}`}>
                          {/* v24 (theo design tham khảo): nhãn "? QUESTION 0N"
                              nằm NGAY TRONG thẻ câu hỏi, thay cho badge pill
                              đè góc ngoài trước đây. */}
                          <div className={styles.qLabel}>
                            <span className={styles.qLabelIcon}>?</span>
                            QUESTION {String(h.roundNum).padStart(2, "0")}
                          </div>
                          {line}
                        </div>
                      </div>
                    ) : (
                      <div key={li} className={`${styles.replyThem} ${styles.noEntrance}`}>
                        {line}
                      </div>
                    ),
                  )}
                  <div className={`${styles.replyMe} ${styles.replyCorrect} ${styles.noEntrance}`}>{h.picked}</div>
                  <div className={`${styles.replyThem} ${styles.noEntrance}`}>{h.correctReply}</div>
                </div>
              );
            })}

            {/* v20: mỗi dòng của round.prompt "nhắn" thành 1 bong bóng riêng,
                lần lượt từng dòng (xem lineIndex/promptLines ở trên) — dòng
                CUỐI (câu hỏi thật) mới có badge "Qx/y" + viền + nút 💡, các
                dòng dẫn truyện trước đó chỉ là bong bóng thường. */}
            {promptLines.map((line, i) => {
              const isQuestionLine = i === promptLines.length - 1;
              if (i > lineIndex) return null;
              // v20: lineGap — đang ở nhịp nghỉ NGẮN sau khi dòng (lineIndex-1)
              // vừa hiện xong, dòng này (lineIndex) CHƯA bắt đầu gõ — chưa
              // hiện gì cả cho tới khi lineGap tắt (coi như i > lineIndex).
              if (i === lineIndex && lineGap) return null;
              if (i === lineIndex) {
                // v20: key đổi theo trạng thái (typing vs shown) để React
                // mount lại hẳn 1 node MỚI khi chuyển từ "đang nhập" sang
                // chữ thật — giữ key={i} cũ thì React chỉ update lại đúng
                // node cũ (cùng vị trí/loại thẻ), animation entrance không
                // replay được vì className/props chỉ đổi tại chỗ, không
                // phải 1 lần mount mới → đó là nguồn gốc cảm giác "giật".
                return (
                  <div key={`${i}-typing`} className={styles.bubbleRow}>
                    <div className={`${styles.replyThem} ${styles.typingBubble}`}>
                      <span className={styles.dots}>
                        <i /><i /><i />
                      </span>
                    </div>
                  </div>
                );
              }
              if (!isQuestionLine) {
                return (
                  <div key={`${i}-shown`} className={styles.bubbleRow}>
                    <div className={styles.replyThem}>{line}</div>
                  </div>
                );
              }
              return (
                <div key={`${i}-shown`} className={styles.bubbleRow}>
                  {/* v20: câu hỏi ĐANG cần trả lời — viền xanh đậm, tách
                      biệt hẳn với bong bóng thường. v24: nhãn đổi sang
                      "? QUESTION 0N" nằm trong thẻ (xem comment ở nhánh
                      history phía trên). */}
                  <div className={styles.questionBubbleWrap}>
                    <div className={`${styles.replyThem} ${styles.questionBubble}`}>
                      <div className={styles.qLabel}>
                        <span className={styles.qLabelIcon}>?</span>
                        QUESTION {String(roundIndex + 1).padStart(2, "0")}
                      </div>
                      {line}
                    </div>
                  </div>
                </div>
              );
            })}

            {/* v24 (fix theo feedback): bong bóng hint (nền vàng cam + badge
                💡) giờ chen vào ĐÚNG vị trí thời gian thật so với các lượt
                trả lời sai — chen TRƯỚC lượt sai thứ (hintInsertedAt), hoặc
                sau TẤT CẢ nếu bấm hint sau khi đã có đủ lượt sai đó rồi
                (xem hintInsertedAt ở useHint()). Trước đây hint luôn đứng
                CỐ ĐỊNH ngay sau câu hỏi bất kể bấm trước hay sau khi đã trả
                lời sai, gây lộn ngược thứ tự hội thoại thật. Các lượt sai
                vẫn đứng yên vĩnh viễn (.noEntrance), không tự biến mất. */}
            {wrongLog.map((w, i) => (
              <div key={i}>
                {hintInsertedAt === i && hintBubbleNode}
                <div className={styles.replyChat}>
                  <div className={`${styles.replyMe} ${styles.replyWrong} ${styles.noEntrance}`}>{w.text}</div>
                  <div className={`${styles.replyThem} ${styles.noEntrance}`}>{w.reply}</div>
                </div>
              </div>
            ))}
            {hintInsertedAt === wrongLog.length && hintBubbleNode}

            {/* v20: bấm chọn 1 đáp án — bong bóng "mình" hiện "..." (đang
                nhập) 1 nhịp trước (giống hệt kiểu "đang nhập" của informant),
                RỒI chữ mới chạy dần ra, thay vì hiện chữ ngay. */}
            {phase === "typingMeDots" && (
              <div className={styles.replyChat}>
                <div className={`${styles.replyMe} ${styles.typingBubble}`}>
                  <span className={styles.dots}>
                    <i /><i /><i />
                  </span>
                </div>
              </div>
            )}

            {/* v20: đoạn chat của lần gửi gần nhất — bong bóng "mình" ngay khi
                gửi (màu trung tính), rồi đổi màu theo kết quả: đúng = xanh
                lá; sai = hồng nhạt (không gạch ngang) — rồi tới phản hồi:
                đúng = "đang nhập" → lời đáp thật; sai = 1 dòng wrongReply
                (đổi dần theo wrongAttempts, hết mảng lặp dòng cuối), sau đó
                tự dọn để chọn lại — y hệt behavior cũ (sai bao nhiêu lần
                cũng được, không khoá). Dù trả lời bằng chip hay gõ tay ở ô
                nhập thật bên dưới thì cũng đi qua ĐÚNG 1 pipeline này — chữ
                luôn "chạy" dần ra lại trong bong bóng "mình" lúc phase=
                typingMe (xem pickChip), nên check sentText !== null (chuỗi
                rỗng lúc vừa bắt đầu gõ vẫn phải hiện bong bóng, không chờ
                có ký tự). */}
            {sentText !== null && (
              <div className={styles.replyChat}>
                <div
                  className={`${styles.replyMe} ${
                    answeredCorrectly
                      ? styles.replyCorrect
                      : phase === "wrongShown" || phase === "wrongReplying"
                        ? styles.replyWrong
                        : ""
                  }`}
                >
                  {sentText}
                </div>
                {phase === "correctTyping" && (
                  <div className={`${styles.replyThem} ${styles.typingBubble}`}>
                    <span className={styles.dots}>
                      <i /><i /><i />
                    </span>
                  </div>
                )}
                {phase === "correctDone" && <div className={styles.replyThem}>{round.correctReply}</div>}
                {phase === "wrongReplying" && (
                  <div className={styles.replyThem}>
                    {round.wrongReply[Math.min(wrongAttempts - 1, round.wrongReply.length - 1)]}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* v20: bỏ hẳn nút Next — trả lời đúng xong tự "nhắn" lời đáp, đứng
            lại đọc NEXT_DELAY_MS rồi tự chuyển câu sau, không cần bấm gì
            (giống 1 đoạn chat tự chạy, không giật cục vì phải bấm).
            Nút "keep snooping" LUÔN hiện cố định dưới khung chat — không còn
            ẩn/hiện theo answeredCorrectly như trước (lúc đó cả nút lẫn ô nhập
            biến mất cùng lúc làm layout giật xuống). Chỉ chat/đáp án bên
            trên mới đổi theo state, phần khung UI (header, nút này) đứng yên.
            Về chức năng nó vẫn chỉ là handleDismiss — thu gọn/đóng popup. */}
        {/* v24 (theo design tham khảo): .choicesWrap + .typedRow giờ gộp
            chung trong 1 panel TRẮNG đứng yên (.footerPanel) — tách biệt
            hẳn khỏi nền trời xanh của .log phía trên, giống đúng khung
            "bottom sheet" của ảnh mẫu, thay vì nằm lẫn trong khung chat
            cuộn như bản trước (khiến đáp án cuộn mất theo lịch sử chat). */}
        {round && (
          <div className={styles.footerPanel}>
            {/* v20: 4 đáp án mẫu gộp chung 1 khối nhẹ, đánh số 1-4, đứng sát
                ngay trên ô nhập. Hiện LẦN LƯỢT từng đáp án 1 (chipsRevealed,
                xem effect ở trên) thay vì bật nguyên khối cùng lúc — tránh
                cảm giác đột ngột ngay sau khi câu hỏi vừa gõ-từ-từ xong.
                Cả khối chỉ ẩn hẳn khi ĐÃ ĐÚNG (round xong, sang câu mới).
                Chọn SAI thì khối vẫn đứng nguyên — chỉ riêng đáp án vừa bấm
                chuyển đỏ (trùng lúc bong bóng dưới cũng đỏ), giữ đỏ hết
                WRONG_HOLD_MS+WRONG_REPLY_MS rồi mờ xám đứng yên tại chỗ. */}
            {/* v24 (theo yêu cầu người dùng, dựa theo chat.html tham khảo):
                bấm 1 chip chỉ ĐIỀN đáp án vào ô nhập bên dưới (setTypedValue),
                KHÔNG gửi luôn — gửi thật vẫn qua nút ➤/Enter (submitTyped),
                y hệt lúc gõ tay. Chỉ còn 3 đáp án hiện ra (displayedChoices)
                thay vì 4. Cả khối bọc trong .choicesWrap có nút mũi tên để
                thu gọn/mở lại (xem handleUserScrollGesture ở trên). */}
            {questionShown && !answeredCorrectly && (
              <div className={styles.choicesWrap}>
                <button
                  type="button"
                  className={styles.choicesToggle}
                  onClick={() => setAnswersCollapsed((c) => !c)}
                  aria-label={answersCollapsed ? "Show answers" : "Hide answers"}
                >
                  <svg viewBox="0 0 18 22" width="13" height="15" fill="var(--meta-accent)">
                    <path d="M10 0 0 13h7L6 22 18 8h-8Z" />
                  </svg>
                  <span>Quick replies</span>
                  <svg
                    viewBox="0 0 24 24"
                    width="13"
                    height="13"
                    fill="none"
                    className={`${styles.choicesToggleIcon} ${!answersCollapsed ? styles.choicesToggleIconOpen : ""}`}
                  >
                    <path
                      d="M5 9l7 7 7-7"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
                {/* v24 (theo yêu cầu người dùng — "ẩn dialog cũng bị giật"):
                    LUÔN mount sẵn .choices, chỉ đổi class để CSS tự chuyển
                    động mượt (max-height/opacity) khi thu gọn — thay vì
                    unmount/mount đột ngột (trước đây {!answersCollapsed &&
                    (...)} khiến khối biến mất/hiện lại tức thì, không có
                    animation nào cả). */}
                <div className={`${styles.choices} ${answersCollapsed ? styles.choicesCollapsed : ""}`}>
                  {displayedChoices.slice(0, chipsRevealed).map((c, i) => {
                    const isWrongFlash = (phase === "wrongShown" || phase === "wrongReplying") && sentText === c;
                    const isFaded = triedWrong.has(c);
                    const isSelected = typedValue === c && !isWrongFlash && !isFaded;
                    return (
                      <button
                        key={c}
                        type="button"
                        className={`${styles.chip} ${isWrongFlash ? styles.chipWrongFlash : ""} ${
                          isFaded ? styles.chipFaded : ""
                        } ${isSelected ? styles.chipSelected : ""}`}
                        disabled={phase !== "idle" || isFaded}
                        onClick={() => setTypedValue(c)}
                      >
                        <span className={styles.chipNum}>{String.fromCharCode(65 + i)}</span>
                        {c}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* v22: ô gõ đáp án thật — song song với chip bên trên (gõ tay
                HOẶC bấm chip đều trả lời được), theo đúng khung "Your
                Answer..." của video tham khảo. LUÔN mount sẵn (disabled khi
                không phải lúc trả lời) thay vì gắn/gỡ theo điều kiện —
                tránh giật layout. Không autoFocus — tránh bàn phím tự bật
                lên ngay khi câu hỏi vừa hiện. */}
          <div className={styles.typedRow}>
            {/* v22: nút mắt — lối vào RIÊNG cho overlay "Reveal Hint" đầy đủ
                (đáp án + hướng dẫn). KHÁC với nút 💡 cạnh nó — nút đó chỉ mở
                bong bóng gợi ý nhỏ (xem khối hintBubbleWrap trong .log). 2
                nút khác hành vi, không trùng nhau. */}
            <button
              type="button"
              className={styles.typedEyeBtn}
              disabled={!questionShown || answeredCorrectly || phase !== "idle"}
              onClick={openHintOverlay}
              aria-label="View hint"
            >
              👁
              {revealUsesLeft > 0 && <span className={styles.typedHintBadge}>{revealUsesLeft}</span>}
            </button>
            {/* v24 (theo yêu cầu người dùng): khôi phục lại ô gõ tay — bấm
                chip giờ chỉ ĐIỀN chữ vào đây (xem onClick của .chip phía
                trên), gửi thật vẫn qua Enter/nút ➤ dưới đây, y hệt lúc gõ
                tay trực tiếp. */}
            <input
              type="text"
              className={styles.typedInput}
              placeholder="Your Answer..."
              value={typedValue}
              maxLength={40}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              disabled={phase !== "idle" || !questionShown || answeredCorrectly}
              onChange={(e) => setTypedValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) submitTyped();
              }}
            />
            {/* v22: nút gợi ý — CHỈ mở bong bóng gợi ý nhỏ (nền vàng) ngay
                dưới câu hỏi, không mở overlay lớn (đó là việc của nút mắt
                riêng). */}
            <button
              type="button"
              className={styles.typedHintBtn}
              // v22 (fix): hintUsedThisRound khoá nút tới hết câu này (đã
              // dùng 1 lần rồi) — KHÔNG disable vì hintUsesLeft<=0 (ngân
              // sách tổng hết nhưng câu này còn mới), để vẫn bấm được và
              // rơi vào nhánh ra link store trong useHint().
              disabled={hintUsedThisRound || !questionShown || answeredCorrectly || phase !== "idle"}
              onClick={useHint}
              aria-label="Hint"
            >
              💡
              {/* v22 (fix theo feedback): badge vẫn hiện số ngân sách tổng
                  dù nút đang khoá (đã dùng) ở câu này — chỉ ẩn khi
                  hintUsesLeft = 0 thật sự (hết sạch ngân sách). */}
              {hintUsesLeft > 0 && <span className={styles.typedHintBadge}>{hintUsesLeft}</span>}
            </button>
            <button
              type="button"
              className={styles.typedSend}
              disabled={phase !== "idle" || !questionShown || answeredCorrectly || !typedValue.trim()}
              onClick={submitTyped}
              aria-label="Send answer"
            >
              ➤
            </button>
          </div>
          </div>
        )}

        {round && (
          <div className={styles.snoopWrap}>
            <button type="button" className={styles.snoopBtn} onClick={handleDismiss}>
              🔍 keep snooping his phone
            </button>
            {/* Chưa tìm ra manh mối VÀ chưa trả lời đúng — bàn tay trỏ vào
                đây gợi ý đi tìm trước (không bắt buộc, chỉ là gợi ý). */}
            {!unlocked && !answeredCorrectly && <span className={styles.snoopHint}>👆</span>}
          </div>
        )}

        {/* v22: overlay "Reveal Hint" — mở bằng nút mắt/bulb ở thanh gõ
            (openHintOverlay). Gộp lại ĐÚNG 2 nội dung đã có sẵn trong data
            (round.hint, round.choices) vào 1 khung lớn dễ đọc, theo khung
            video tham khảo — không thêm trường dữ liệu mới, không đổi
            round.correct/choices/hint ở bất kỳ case nào. Đè TOÀN BỘ .sheet
            (inset:0, xem comment SCSS) nên không cần xử lý z-index riêng
            với header/log/footer bên dưới. */}
        {/* v22 (sau review): chỉ đóng khi trả lời ĐÚNG hẳn (answeredCorrectly)
            — review chỉ ra nếu không, overlay có thể vẫn đứng che mất lời
            đáp đúng/sai đang "nhắn" ra sau khi gửi từ bên trong overlay. */}
        {round && showHintOverlay && !answeredCorrectly && (
          <div className={styles.hintOverlay}>
            {/* v22 (sau feedback): dialog trước cao kịch .sheet (inset:0),
                ở app thật ngắn hơn nhiều — tách riêng lớp nền mờ (.hintOverlay,
                phủ hết) với 1 "sheet" con cao theo ĐÚNG nội dung, chặn trần
                bằng max-height, neo đáy — ngắn khi nội dung ít, chỉ cuộn khi
                thật sự tràn quá max-height. */}
            <div className={styles.hintSheet}>
              <button
                type="button"
                className={styles.hintOverlayClose}
                onClick={() => setShowHintOverlay(false)}
                aria-label="Close hint"
              >
                ✕
              </button>
              <div className={styles.hintOverlayScroll}>
              <span className={styles.hintOverlayLabel}>
                Question {roundIndex + 1} · Answer unlocked
              </span>
              <h3 className={styles.hintOverlayQuestion}>
                {promptLines[promptLines.length - 1]}
              </h3>
              <div className={styles.hintHowCard}>
                <span className={styles.hintHowMark}>💡</span>
                <span className={styles.hintHowLabel}>How to find it</span>
                <p className={styles.hintHowText}>{round.hint}</p>
              </div>
              {/* v22 (sau review + feedback): CHỈ hiện biến thể của ĐÚNG
                  round.correct (round.choices còn gồm cả đáp án NHIỄU/decoy
                  để làm chip sai trước đây, hiện hết dưới nhãn "đúng" sẽ nói
                  dối người chơi — bấm vào vẫn báo sai). Hiện vài CÁCH VIẾT
                  hoa/thường khác nhau của cùng 1 đáp án (answerFormatVariants)
                  để giống khung video tham khảo (nhiều dòng "đáp án đúng")
                  mà không cần bịa thêm dữ liệu case mới — gửi biến thể nào
                  cũng khớp y hệt vì evaluate() đã so khớp chuẩn hoá. */}
              <div className={styles.hintAnswersHead}>
                <span>Correct answers</span>
                <span>Tap to send</span>
              </div>
              {answerFormatVariants(round.correct).map((c) => (
                <div key={c} className={styles.hintAnswerRow}>
                  <span>{c}</span>
                  <button
                    type="button"
                    className={styles.hintAnswerSend}
                    disabled={phase !== "idle"}
                    onClick={() => {
                      setShowHintOverlay(false);
                      pickChip(c);
                    }}
                  >
                    ➤ Send
                  </button>
                </div>
              ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {showConfetti && <Confetti />}

      {showEndTeaser && (
        <div className={styles.fullTeaser}>
          <button
            type="button"
            className={styles.fullTeaserCollapse}
            onClick={() => setShowEndTeaser(false)}
            aria-label="Collapse"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none">
              <path d="M5 9l7 7 7-7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <img className={styles.fullTeaserLogo} src={endLogo} alt="Stalkr" />
          <h2 className={styles.fullTeaserHeadline}>{caseData.endCard.headline}</h2>
          <p className={styles.fullTeaserSubhead}>{caseData.endCard.subhead}</p>
          <span className={styles.fullTeaserBadge}>Fictional mystery game</span>
          <button type="button" className={styles.fullTeaserCta} onClick={openLinkApp}>
            {caseData.endCard.ctaLabel}
          </button>
        </div>
      )}
    </>
  );
}
