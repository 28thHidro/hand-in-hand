// BỘ LỌC TỪ NGỮ – Hand in Hand
// Chạy ở 2 nơi: điện thoại (nhắc người gửi sửa lại) và màn LED (chặn lần cuối, lời bị chặn không hiện và không được đếm).
// BTC có thể thêm/bớt từ trong các danh sách bên dưới. Mọi so khớp đều theo NGUYÊN TỪ, không bắt chữ nằm lẫn trong từ khác.
//
// Lưu ý về chủ đề sự kiện: những từ như "xâm hại", "quấy rối", "tình dục", "hiếp dâm", "cơ thể" KHÔNG bị chặn,
// vì người tham dự cần dùng chúng để nói về vấn đề.

// 1) Từ đơn có dấu (so đúng cả dấu)
export const WORDS_ACCENT = [
  "địt", "đụ", "đéo", "đếch", "éo", "lồn", "lìn", "loằn", "buồi", "cặc",
  "kặc", "đĩ", "điếm", "phò", "cứt", "chịch", "nứng", "xoạc", "đcm", "đcmm",
  "đkm", "đmvl", "đmm", "vãi lìn",
];
// 2) Viết tắt / không dấu / teencode – CHỈ những dạng không trùng với từ thường
//    (cố ý KHÔNG có: "cac" = các, "lon" = lớn, "buoi" = buổi, "deo" = đeo, "di" = đi, "du" = dù, "pho" = phở)
export const WORDS_PLAIN = [
  "dm", "dmm", "đm", "dcm", "dcmm", "dkm", "dkmm", "dmcs", "đmcs", "dmvl",
  "vcl", "vkl", "vcc", "vcd", "vch", "vl", "vloz", "vler", "vlz", "cl",
  "clm", "clgt", "cmm", "cmn", "cmnr", "cc", "ml", "loz", "l0z", "dit",
  "djt", "đjt", "dis", "dume", "duma", "dumá", "cak", "kak", "occho", "cave",
  "fuck", "fucking", "fucked", "fucker", "fck", "fuk", "fuq", "wtf", "stfu", "shit",
  "bullshit", "bitch", "bastard", "asshole", "dick", "pussy", "cunt", "motherfucker", "slut", "whore",
  "faggot", "retard", "nigga", "nigger",
];
// 3) Cụm từ xúc phạm (có dấu)
export const PHRASES_ACCENT = [
  "đồ ngu", "mày ngu", "ngu vãi", "ngu như lợn", "thằng ngu", "con ngu", "ngu như bò", "ngu như chó", "ngu dốt", "óc chó", "óc lợn", "đầu đất", "đồ chó",
  "thằng chó", "con chó cái", "chó má", "chó chết", "súc vật", "súc sinh", "đồ súc sinh", "mất dạy", "vô học", "khốn nạn",
  "đồ khốn", "thằng khốn", "mặt dày", "đồ rẻ rách", "đồ lăng loàn", "con điếm", "đồ đĩ", "con đĩ", "con phò", "gái gọi",
  "vãi lồn", "vãi cả lồn", "vãi đái", "vãi cứt", "ăn cứt", "mẹ mày", "con mẹ mày", "bố mày", "cha mày", "cụ mày",
  "tổ cha", "tiên sư", "bỏ mẹ", "chết mẹ", "đụ má", "đù má", "đờ mờ", "vờ cờ lờ", "cờ lờ mờ", "đi chết đi",
  "chết đi", "cút đi", "đồ điên", "thằng điên", "con điên", "đầu bò", "bê đê", "pê đê", "xăng pha nhớt", "bóng lộ",
  "thằng pê", "đồ bóng", "tao giết", "giết mày", "đánh chết", "đập chết", "đâm chết", "thịt mày",
];
// 4) Cụm từ xúc phạm viết không dấu (chỉ những cụm không dễ trùng nghĩa khác)
export const PHRASES_PLAIN = [
  "dit me", "dit con me", "du ma", "du me", "du me may", "con me may", "do ngu", "thang ngu", "con ngu", "oc cho",
  "oc lon", "suc vat", "suc sinh", "mat day", "vo hoc", "khon nan", "vai lon", "vai dai", "an cut", "chet di",
  "thang cho", "do cho", "con di", "con pho", "be de", "pe de", "to cha", "tien su", "giet may", "danh chet",
];
// 5) Nội dung liên quan tự hại: không chiếu lên màn hình chung, điện thoại hiện lời quan tâm và mở khung Hỗ trợ 24/7
export const CARE_PHRASES = ["tự tử", "tự sát", "muốn chết", "không muốn sống", "chẳng muốn sống", "kết thúc cuộc đời", "tự làm đau", "rạch tay", "nhảy lầu", "tu sat", "muon chet", "khong muon song"];
// 6) Thông tin cá nhân: lời nhắn được chiếu công khai nên không hiện số điện thoại, email, đường link
const CONTACT = [
  [/(?:\+?84|0)(?:[\s.\-]?\d){8,10}\b/, "số điện thoại"],
  [/[\w.+-]+@[\w-]+\.[\w.]+/, "email"],
  [/\b(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:com|vn|net|org|io|me|ly)(?:\/\S*)?\b/i, "đường link"],
];

const strip = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D");
const LEET = { "0": "o", "1": "i", "3": "e", "4": "a", "@": "a", "$": "s", "5": "s", "7": "t" };

function normalize(text) {
  let t = String(text || "").normalize("NFC").toLowerCase();
  t = t.replace(/[013457@$]/g, ch => LEET[ch]);                                   // đ1t → đit, l0z → loz
  t = t.replace(/(\p{L})[*]+(?=\p{L})/gu, "$1");                                   // f*ck → fck
  t = t.replace(/(\p{L})\1{2,}/gu, "$1$1");                                        // đmmmmm → đmm
  t = t.replace(/(?<![\p{L}])(\p{L})(?:[\s._\-*'"~^+]+(\p{L})(?![\p{L}]))+/gu, m => m.replace(/[^\p{L}]/gu, "")); // đ.m, v c l, f*ck → đm, vcl, fck
  return t;
}
const tokens = t => t.split(/[^\p{L}]+/u).filter(Boolean);
const hasMark = w => /[\u0300-\u036f]/.test(w.normalize("NFD")); // dấu thanh/dấu mũ (không tính chữ đ)

const SET_ACCENT = new Set(WORDS_ACCENT);
const SET_PLAIN = new Set(WORDS_PLAIN.map(w => w.toLowerCase()));

export function checkMessage(text) {
  const raw = String(text || "");
  for (const [re, label] of CONTACT) if (re.test(raw)) return { ok: false, reason: "contact", label, hits: [label] };
  const t = normalize(raw), tk = tokens(t), hits = new Set();
  { const j = " " + tk.join(" ") + " ", pj = " " + tk.map(w => (hasMark(w) ? "#" : strip(w))).join(" ") + " ";
    for (const p of CARE_PHRASES) if (j.includes(" " + p + " ") || pj.includes(" " + p + " ")) return { ok: false, reason: "care", hits: [] }; }
  for (const w of tk) {
    const one = w.replace(/(\p{L})\1+/gu, "$1");                                    // vcllll → vcl
    for (const v of [w, one]) {
      if (SET_ACCENT.has(v)) hits.add(w);
      if (SET_PLAIN.has(v)) hits.add(w);
      if (!hasMark(v) && SET_PLAIN.has(strip(v))) hits.add(w);
    }
  }
  const joined = " " + tk.join(" ") + " ";
  for (const p of PHRASES_ACCENT) if (joined.includes(" " + p + " ")) hits.add(p);
  // cụm không dấu: chỉ xét khi người viết thật sự gõ không dấu
  const plainTyped = " " + tk.map(w => (hasMark(w) ? "#" : strip(w))).join(" ") + " ";
  for (const p of PHRASES_PLAIN) if (plainTyped.includes(" " + p + " ")) hits.add(p);
  return hits.size ? { ok: false, reason: "words", hits: [...hits] } : { ok: true, hits: [] };
}
