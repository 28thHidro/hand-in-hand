// Màn LED Hand in Hand – DÁM NÓI · DÁM NGHE · DÁM CHỞ CHE
// Màn chờ và lúc nhận lời: KHÔNG có bàn tay, chỉ có những tiếng nói.
// Mỗi lời được nghe xong để lại một đốm sáng nhỏ trôi trong không gian.
// Cao trào (5 giai đoạn): lời tan thành ánh sáng → khung bàn tay hiện bằng vệt sáng →
// đốm sáng bay vào, mảnh ghép nhỏ lần lượt khớp → bàn tay sáng từ trong ra → thông điệp cuối.
import { setRes, ready, grid, piecePath, drawPiece, rt, MW, MH, mask } from "./pieces.js";

export const LW = 1600; // chiều ngang nội bộ cố định; chiều cao theo tỉ lệ màn hình (16:9 hoặc 4224×1600)

const FONT = (sz, w = 500) => `${w} ${sz}px "Be Vietnam Pro", system-ui, sans-serif`; // Be Vietnam Pro: thiết kế cho tiếng Việt, dấu rõ, đọc tốt từ xa
const SERIF = sz => `italic 500 ${sz}px "Playfair Display", Georgia, serif`;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const eo = t => 1 - Math.pow(1 - t, 3), eio = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, sm = t => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

export function createLED(cv, opt = {}) {
  const c = cv.getContext("2d");
  const mctx = document.createElement("canvas").getContext("2d");
  const on = { count: opt.onCount || (() => {}), stage: opt.onStage || (() => {}), blocked: opt.onBlocked };
  let blocked = 0;
  const RM = !!(opt.reducedMotion ?? (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches));
  const PIECES = opt.pieces || 620;           // mảnh nhỏ, đều nhau
  let k = 1, LH = 900, goal = opt.goal || 60, autoFinale = opt.autoFinale !== false;
  // Chuỗi trình chiếu lời nhắn mẫu BTC (mảng theo thứ tự, rỗng = không dùng) và sổ đóng góp ánh sáng
  let program = [], progIdx = 0, seqEnded = false, pace = 1;
  let contributed = new Set(), btcDone = 0, realSeq = 0;

  let L = null, N = 0, pcs = [], arrived = 0, seq = 0, gen = 0;
  let queue = [], msgs = [], motes = [], sparks = [], ripples = [], history = [];
  let scene = "live", fin = null, clock = 0, last = performance.now(), nextPrimary = 0, lastSeen = 0, nextFill = 0;
  let hb = { cx: LW / 2, cy: 450, h: 700 };

  /* ---------- bố cục ---------- */
  function layout() { hb = { cx: LW / 2, cy: LH / 2, h: Math.min(LH * .86, 720) }; }
  const area = () => ({ x0: LW * .08, x1: LW * .92, w: LW * .84 });
  function fit() {
    const d = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.max(2, Math.round(cv.clientWidth * d)); cv.height = Math.max(2, Math.round(cv.clientHeight * d));
    const nk = cv.width / LW, nLH = Math.max(300, Math.round(LW * cv.height / cv.width));
    const changed = Math.abs(nk - k) > .01 || nLH !== LH;
    const oldLH = LH; k = nk; LH = nLH;
    if (changed) { layout(); msgs.forEach(m => { m.spr = null; placeTargets(m); }); motes.forEach(p => { p.y *= LH / oldLH; }); if (L) bakePieces(); }
  }

  /* ---------- nền: navy sâu, ánh sáng xanh trôi rất chậm, ít hạt ---------- */
  const amb = [
    { x: .2, y: .35, r: .55, c: "74,128,236", a: .16, sp: 1 / 52000, ph: 0 },
    { x: .78, y: .68, r: .6, c: "52,100,212", a: .14, sp: 1 / 64000, ph: 2.1 },
    { x: .5, y: .08, r: .45, c: "104,152,242", a: .08, sp: 1 / 45000, ph: 4.2 }];
  function drawAmbient(now) {
    c.save(); c.globalCompositeOperation = "lighter";
    for (const b of amb) {
      const t = RM ? 0 : now * b.sp * Math.PI * 2;
      const x = (b.x + Math.sin(t + b.ph) * .07) * LW, y = (b.y + Math.cos(t * .8 + b.ph) * .09) * LH, R = b.r * LW;
      const g = c.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, `rgba(${b.c},${b.a})`); g.addColorStop(1, `rgba(${b.c},0)`);
      c.fillStyle = g; c.fillRect(0, 0, LW, LH);
    }
    c.restore();
  }
  const dust = Array.from({ length: 26 }, () => ({ x: Math.random() * LW, y: Math.random(), r: .6 + Math.random() * 1.3, v: 2 + Math.random() * 4, ph: Math.random() * 6, a: .1 + Math.random() * .14 }));
  const mkF = x => { const layer = Math.random(), s = 8 + layer * 24; return { x: x ?? Math.random() * LW, y: Math.random(), s, layer, t: rt(), r: Math.random() * 6, vr: Math.random() < .5 ? 0 : (Math.random() - .5) * .25, vx: 3 + layer * 10, amp: 6 + Math.random() * 22, fq: .06 + Math.random() * .2, a: .03 + layer * .06, ph: Math.random() * 6, flip: Math.random() < .25 }; };
  const floaters = Array.from({ length: 10 }, () => mkF());
  function drawBg(now, dt) {
    drawAmbient(now);
    c.save(); c.globalCompositeOperation = "lighter"; c.fillStyle = "#B9D0FF";
    for (const d of dust) {
      if (!RM) { d.x += d.v * dt; d.ph += dt * .4; if (d.x > LW + 4) { d.x = -4; d.y = Math.random(); } }
      c.globalAlpha = d.a * (.75 + .25 * Math.sin(d.ph)); c.beginPath(); c.arc(d.x, d.y * LH, d.r, 0, 7); c.fill();
    }
    c.restore();
    const fa = fin ? Math.max(0, 1 - (now - fin.t0) / 2500) : 1;
    if (fa > 0) for (const f of floaters) {
      if (!RM) { f.x += f.vx * dt; f.r += f.vr * dt; f.ph += dt; }
      if (f.x > LW + 30) Object.assign(f, mkF(-30));
      const y = f.y * LH + Math.sin(f.ph * f.fq * 2) * f.amp;
      drawPiece(c, f.x, y, f.s, f.t, f.r, f.flip ? Math.cos(f.ph * .5) : 1, f.a * fa, .3);
    }
  }

  /* ---------- đốm sáng: mỗi lời đã được nghe để lại một đốm ---------- */
  function addMote(x, y, id) {
    motes.push({ id, x, y, vx: (Math.random() - .5) * 6, vy: (Math.random() - .5) * 4, r: 1.3 + Math.random() * 1.2, ph: Math.random() * 6, a: 0, ta: .55 + Math.random() * .25, z: .6 + Math.random() * .8 });
  }
  function drawMotes(dt) {
    if (!motes.length) return;
    c.save(); c.globalCompositeOperation = "lighter";
    for (const p of motes) {
      p.a += (p.ta - p.a) * Math.min(1, dt * .8);
      if (!RM) { p.ph += dt * .5; p.x += (p.vx + Math.sin(p.ph) * 3) * dt * p.z; p.y += (p.vy + Math.cos(p.ph * .7) * 2) * dt * p.z; }
      if (p.x < 20) p.vx = Math.abs(p.vx); if (p.x > LW - 20) p.vx = -Math.abs(p.vx); if (p.y < 20) p.vy = Math.abs(p.vy); if (p.y > LH - 20) p.vy = -Math.abs(p.vy);
      dot(p.x, p.y, p.r * p.z, p.a, .3);
    }
    c.restore();
  }
  // đốm sáng vẽ sẵn một lần rồi dùng lại (nhanh hơn nhiều so với tạo gradient cho từng hạt)
  const mkDot = core => { const S = 64, cvs = document.createElement("canvas"); cvs.width = cvs.height = S; const x = cvs.getContext("2d"), g = x.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, core); g.addColorStop(.35, "rgba(170,205,255,.3)"); g.addColorStop(1, "rgba(120,170,255,0)"); x.fillStyle = g; x.fillRect(0, 0, S, S); return cvs; };
  const DOT_B = mkDot("rgba(200,222,255,1)"), DOT_W = mkDot("rgba(255,255,255,1)");
  function dot(x, y, r, a, white) {
    const R = r * 4; if (a <= .004) return;
    if (white < 1) { c.globalAlpha = a * (1 - white); c.drawImage(DOT_B, x - R, y - R, R * 2, R * 2); }
    if (white > 0) { c.globalAlpha = a * white; c.drawImage(DOT_W, x - R, y - R, R * 2, R * 2); }
    c.globalAlpha = 1;
  }

  /* ---------- bàn tay (chỉ ở cao trào): mảnh ghép nhỏ, đều, cắt theo đường viền ---------- */
  let glowCv = null, rimCv = null;
  function build() {
    L = grid(PIECES, true); N = L.order.length;
    // thứ tự hình thành: từ lòng bàn tay lan ra ngoài
    const cx = MW * .5, cy = MH * .55;
    L.order.forEach(cl => { cl.d = Math.hypot(cl.x + cl.s / 2 - cx, (cl.y + cl.s / 2 - cy) * .9) / Math.hypot(MW * .5, MH * .5); });
    L.fill = L.order.map((_, i) => i).sort((a, b) => (L.order[a].d + Math.random() * .12) - (L.order[b].d + Math.random() * .12));
    pcs = L.order.map(() => ({ on: 0, t: 0 }));
    L.idx = new Map(L.order.map((cl, i) => [cl.c + "," + cl.r, i]));
    if (!glowCv) {
      const W = MW / 3, H = MH / 3, mk = (blur, pad) => { const cvs = document.createElement("canvas"); cvs.width = W + pad * 2; cvs.height = H + pad * 2; const x = cvs.getContext("2d"); x.filter = `blur(${blur}px)`; x.drawImage(mask, pad, pad, W, H); return { cvs, pad, x }; };
      glowCv = mk(18, 60);
      rimCv = mk(2.2, 20); rimCv.x.filter = "none"; rimCv.x.globalCompositeOperation = "destination-out"; rimCv.x.drawImage(mask, 20, 20, W, H);
      rimCv.x.globalCompositeOperation = "source-in"; rimCv.x.fillStyle = "#DCEBFF"; rimCv.x.fillRect(0, 0, rimCv.cvs.width, rimCv.cvs.height);
    }
    bakePieces(); emit();
  }
  function bakePieces() {
    const R = hb.h / MH * k * 1.2;
    for (const cl of L.order) {
      const m = cl.s * .32, size = cl.s + m * 2, px = Math.max(4, Math.ceil(size * R));
      const mk = style => {
        const cvs = document.createElement("canvas"); cvs.width = cvs.height = px; const x = cvs.getContext("2d");
        x.scale(px / size, px / size); x.translate(m - cl.x, m - cl.y);
        const path = () => { x.beginPath(); piecePath(x, cl.x, cl.y, cl.s, cl.t); };
        path();
        if (style === "frame") { x.lineWidth = cl.s * .045; x.strokeStyle = "rgba(170,205,255,.55)"; x.stroke(); }
        else {
          let g = x.createLinearGradient(cl.x, cl.y, cl.x + cl.s, cl.y + cl.s); g.addColorStop(0, "#FFFFFF"); g.addColorStop(1, "#DDE8F8"); x.fillStyle = g; x.fill();
          x.save(); x.clip();
          g = x.createRadialGradient(cl.x + cl.s * .3, cl.y + cl.s * .25, 0, cl.x + cl.s * .3, cl.y + cl.s * .25, cl.s * .8); g.addColorStop(0, "rgba(255,255,255,.9)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(cl.x - m, cl.y - m, size, size);
          x.restore(); path(); x.lineWidth = cl.s * .05; x.strokeStyle = "rgba(96,132,200,.75)"; x.stroke();
        }
        x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = "destination-in";
        const sc = px / size; x.drawImage(mask, -(cl.x - m) * sc, -(cl.y - m) * sc, MW * sc, MH * sc);
        return cvs;
      };
      cl.frame = mk("frame"); cl.lit = mk("lit"); cl.m = m;
    }
  }
  const sc = () => hb.h / MH;
  const toS = (x, y) => [hb.cx - MW * sc() / 2 + x * sc(), hb.cy - MH * sc() / 2 + y * sc()];
  const cellPos = i => { const cl = L.order[i]; return toS(cl.x + cl.s / 2, cl.y + cl.s / 2); };
  function drawCell(cl, x, y, scale, alpha, img) { const w = (cl.s + cl.m * 2) * sc() * scale; c.globalAlpha = alpha; c.drawImage(img, x - w / 2, y - w / 2, w, w); }

  function drawHand(now) {
    if (!fin || !fin.traceAt || !L) return;
    const S = sc(), [ox, oy] = toS(0, 0), HH = MH * S, WW = MW * S;
    const tr = clamp((now - fin.traceAt) / (RM ? 300 : 3400));
    const lit = fin.glowAt ? clamp((now - fin.glowAt) / (RM ? 300 : 2600)) : 0;
    const rim = () => c.drawImage(rimCv.cvs, ox - rimCv.pad * 3 * S, oy - rimCv.pad * 3 * S, rimCv.cvs.width * 3 * S, rimCv.cvs.height * 3 * S);
    if (lit > 0) {
      const pulse = fin.pulseAt && !RM ? Math.sin(Math.PI * clamp((now - fin.pulseAt) / 2000)) : 0;
      c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha = .14 * lit + .12 * pulse;
      c.drawImage(glowCv.cvs, ox - glowCv.pad * 3 * S, oy - glowCv.pad * 3 * S, glowCv.cvs.width * 3 * S, glowCv.cvs.height * 3 * S); c.restore();
    }
    // giai đoạn 2: khung (viền sáng + đường nối mảnh) lộ dần theo vệt sáng từ cổ tay lên
    const yEdge = oy + HH * (1 - eio(tr));
    c.save(); c.beginPath(); c.rect(ox - 40, yEdge, WW + 80, HH + 40); c.clip();
    c.globalCompositeOperation = "lighter"; c.globalAlpha = (.85 - lit * .35) * sm(clamp((now - fin.traceAt) / 2400)); rim();
    c.globalCompositeOperation = "source-over";
    const fa = clamp((now - fin.traceAt - 900) / 2200) * .55;
    if (fa > 0) for (let i = 0; i < N; i++) { if (pcs[i].on && now - pcs[i].t > 350) continue; const cl = L.order[i], [x, y] = cellPos(i); drawCell(cl, x, y, 1, fa, cl.frame); }
    c.restore();
    if (tr < 1 && !RM) { // đầu vệt sáng chạy dọc đường viền
      c.save(); c.beginPath(); c.rect(ox - 40, yEdge - 16, WW + 80, 32); c.clip(); c.globalCompositeOperation = "lighter"; c.globalAlpha = 1;
      c.globalAlpha = .55; for (let i = 0; i < 2; i++) rim();
      c.restore();
    }
    // mảnh ghép đã khớp (giai đoạn 3) + ánh sáng lan sang mảnh kề + lan từ trong ra (giai đoạn 4) + vệt sáng nhẹ ở màn kết
    const sweep = fin.finalAt && !RM ? ((now - fin.finalAt) % 8000) / 8000 * 1.8 - .4 : -9;
    for (let i = 0; i < N; i++) {
      const p = pcs[i], cl = L.order[i], [x, y] = cellPos(i);
      const g = p.glowAt && now >= p.glowAt ? Math.max(0, 1 - (now - p.glowAt) / 700) : 0;
      if (!p.on) { if (g > 0) drawCell(cl, x, y, 1, g * .3, cl.lit); continue; }
      const u = clamp((now - p.t) / 320);
      drawCell(cl, x, y, 1 + .12 * (1 - eo(u)), sm(u), cl.lit);
      let extra = g * .35;
      if (lit > 0) { const d = lit * 1.25 - cl.d; if (d > 0 && d < .28) extra += .5 * (1 - Math.abs(d - .14) / .14); }
      if (sweep > -9) { const pos = (cl.x / MW + cl.y / MH) / 2, dd = Math.abs(pos - sweep); if (dd < .1) extra += .22 * (1 - dd / .1); }
      if (extra > .01) { c.save(); c.globalCompositeOperation = "lighter"; drawCell(cl, x, y, 1, Math.min(1, extra), cl.lit); c.restore(); }
    }
    // hạt sáng nhỏ quanh bàn tay, chuyển động chậm, hiện/tắt mềm (không nhấp nháy)
    if (fin.pulseAt && !RM) {
      fin.flies ||= [];
      if (fin.flies.length < 46 && Math.random() < .2) { const a = Math.random() * Math.PI * 2, rr = .75 + Math.random() * .45; fin.flies.push({ x: hb.cx + Math.cos(a) * rr * WW * .55, y: hb.cy + Math.sin(a) * rr * HH * .5, vx: (Math.random() - .5) * 6, vy: -4 - Math.random() * 8, r: .7 + Math.random() * 1.1, t0: now, life: 4500 + Math.random() * 3500 }); }
      c.save(); c.globalCompositeOperation = "lighter";
      for (let j = fin.flies.length - 1; j >= 0; j--) { const f = fin.flies[j], t = (now - f.t0) / f.life; if (t >= 1) { fin.flies.splice(j, 1); continue; } f.x += f.vx / 60; f.y += f.vy / 60; dot(f.x, f.y, f.r, .55 * Math.sin(Math.PI * t), 1); }
      c.restore();
    }
    // khi hoàn thiện: một vòng sáng lan nhẹ ra xung quanh, một lần
    if (fin.pulseAt && !RM) { const t = clamp((now - fin.pulseAt) / 2600); if (t < 1) { c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha = .2 * (1 - t);
      c.strokeStyle = "#CFE2FF"; c.lineWidth = 2 * (1 - t) + .5; c.beginPath(); c.ellipse(hb.cx, hb.cy, WW * (.45 + .6 * eo(t)), HH * (.45 + .45 * eo(t)), 0, 0, Math.PI * 2); c.stroke(); c.restore(); } }
    c.globalAlpha = 1;
  }

  /* ---------- lời nhắn ---------- */
  function wrap(text, width, sz) {
    mctx.font = FONT(sz); const words = text.replace(/\s+/g, " ").trim().split(" "), lines = []; let cur = "";
    for (const w of words) { const t = cur ? cur + " " + w : w; if (mctx.measureText(t).width <= width || !cur) cur = t; else { lines.push(cur); cur = w; } }
    if (cur) lines.push(cur); return lines;
  }
  function fitLine(s, width) { if (mctx.measureText(s).width <= width) return s; while (s.length && mctx.measureText(s + "…").width > width) s = s.slice(0, -1); return s.trimEnd() + "…"; }
  function makeMsg(text, no, kind, id) {
    const W = 980; let lines, sz;
    for (const [z, max] of [[40, 2], [34, 3]]) { const l = wrap(text, W, z); if (l.length <= max) { lines = l; sz = z; break; } }
    if (!lines) { sz = 34; const l = wrap(text, W, sz); lines = [l[0], l[1], l.slice(2).join(" ")]; }
    mctx.font = FONT(sz); lines = lines.map(l => fitLine(l, W));
    const w = Math.max(...lines.map(l => mctx.measureText(l).width)), lh = sz * 1.32;
    return { id, text, no, kind, lines, sz, lh, w, h: lh * lines.length + 30, role: "primary", born: clock, spr: null, a: 0, s: 1, x: 0, y: 0, ph: Math.random() * 6 };
  }
  function renderMsg(m) {
    const PAD = 80, cw = m.w + PAD * 2, ch = m.h + PAD * 2, cvs = document.createElement("canvas");
    cvs.width = Math.ceil(cw * k); cvs.height = Math.ceil(ch * k);
    const x = cvs.getContext("2d"); x.scale(k, k); x.translate(PAD, PAD);
    x.font = SERIF(m.sz * 1.7); x.fillStyle = "#8FB0E0"; x.fillText("“", -m.sz * .82, m.sz * 1.02);
    x.font = FONT(m.sz); x.fillStyle = "#F7FAFF"; x.shadowColor = "rgba(0,0,0,.55)"; x.shadowBlur = 8; x.shadowOffsetY = 2;
    m.lines.forEach((l, i) => x.fillText(l, 0, m.sz * .95 + i * m.lh));
    x.shadowColor = "transparent"; x.font = FONT(15, 400); x.fillStyle = "#A9C1E6";
    // phân biệt rõ: lời của người tham gia và lời mẫu của BTC
    x.fillText(m.kind === "btc" ? "Lời nhắn từ ban tổ chức" : `Lời nhắn ẩn danh · #${m.no}`, 0, m.lh * m.lines.length + 22);
    m.spr = { cvs, PAD };
  }
  // ===== LỜI NHẮN CHẠY NGANG (phải → trái): mỗi lời đi qua vùng hiển thị trong khoảng runSec giây (mặc định 3) =====
  // Ba làn luân phiên (giữa lớn, trên/dưới nhỏ hơn). Hai đầu có vùng mờ dần; tới đầu trái, từng ký tự tan thành hạt sáng.
  const SAFE = () => ({ x0: LW * .05, x1: LW * .95, y0: LH * .1, y1: LH * .9 });
  const FADE = 150, DIS = 1400;
  const LANES = [{ fy: .5, sz: 50, a: 1, main: 1 }, { fy: .24, sz: 32, a: .86 }, { fy: .76, sz: 32, a: .86 }];
  const ORDER = [0, 1, 0, 2];
  let laneTurn = 0, runSec = opt.runSec || 9.5; // Chậm 12 s · Vừa 9.5 s · Nhanh 7 s cho một lượt chạy
  LANES.forEach(l => { l.cur = null; });
  function placeTargets(m) { if (m.lane) m.y0 = clamp(LH * m.lane.fy - m.h / 2, SAFE().y0, SAFE().y1 - m.h); }
  let nextSpawn = 0, bits = [];
  // SỔ ĐÓNG GÓP: mỗi lời đã chiếu = đúng một đốm sáng (ghi theo id, không bao giờ tính hai lần).
  // Lời thật cộng vào "tiếng nói"; lời mẫu (nếu BTC bật bằng code) đếm riêng, không trộn vào số người tham gia.
  function contribute(m, x, y) {
    if (!m.id || m.heard || contributed.has(m.id)) { m.heard = true; return false; }
    m.heard = true; contributed.add(m.id);
    if (m.kind === "real") arrived++; else btcDone++;
    addMote(x, y, m.id); emit();
    if (scene === "live" && autoFinale && !program.length && arrived >= goal) setTimeout(() => startFinale(), 2200);
    return true;
  }
  function makeRun(item, kind, lane) {
    const sz = lane.sz, txt = item.text.replace(/\s+/g, " ").trim(); mctx.font = FONT(sz);
    return { id: item.id, text: txt, kind, no: 0, lane, sz, w: mctx.measureText(txt).width, h: sz * 1.25 + sz * .55, lines: [txt], lh: sz * 1.25, s: 1, a: 1, ph: Math.random() * 6, spr: null, role: "fly" };
  }
  function renderRun(m) { // một dòng chữ + dòng nhỏ "Lời nhắn ẩn danh · #số" đi cùng
    const PAD = 70, cvs = document.createElement("canvas"); cvs.width = Math.ceil((m.w + PAD * 2) * k); cvs.height = Math.ceil((m.h + PAD * 2) * k);
    const x = cvs.getContext("2d"); x.scale(k, k); x.translate(PAD, PAD);
    x.font = SERIF(m.sz * 1.5); x.fillStyle = "#8FB0E0"; x.fillText("“", -m.sz * .72, m.sz * .98);
    x.font = FONT(m.sz); x.fillStyle = "#F8FBFF"; x.shadowColor = "rgba(0,0,0,.55)"; x.shadowBlur = 8; x.shadowOffsetY = 2; x.fillText(m.text, 0, m.sz * .95);
    x.shadowColor = "transparent"; x.font = FONT(Math.max(12, m.sz * .3), 400); x.fillStyle = "#A9C1E6";
    x.fillText(m.kind === "btc" ? "Lời nhắn từ ban tổ chức" : `Lời nhắn ẩn danh · #${m.no}`, 0, m.sz * 1.25 + m.sz * .38);
    m.spr = { cvs, PAD };
  }
  // Thời gian một lượt: theo mức tốc độ, lời dài được thêm thời gian (tới ~1,35 lần); lời rất dài không vượt quá tốc độ đọc được.
  function durFor(m) {
    const S = SAFE(), span = S.x1 - S.x0, n = [...m.text].length;
    let T = runSec * (.85 + .5 * clamp((n - 20) / 80));
    if (queue.length > 10) T *= .85;                                  // đông người gửi: nhanh hơn chút để không dồn hàng
    const vMax = (span + 900) / (runSec * .9);                          // trần tốc độ để vẫn đọc kịp
    return Math.max(T, (span + m.w) / vMax) * 1000;
  }
  // Không chạy đều như bảng quảng cáo: trượt vào nhanh hơn, chậm lại ở giữa màn hình (lúc đọc), rồi trượt ra.
  const glide = u => u + .55 * Math.sin(2 * Math.PI * u) / (2 * Math.PI);
  // mỗi làn một lời; lời tiếp theo chờ lời trước rời hẳn và nghỉ ngắn một chút
  const laneFree = l => !l.cur || (l.cur.role !== "fly" && clock - (l.cur.goneAt || 0) > 600);
  function trySpawn(now) {
    const item = queue[0] || (progIdx < program.length ? program[progIdx] : null); if (!item) return false;
    const kind = queue[0] ? "real" : "btc";
    if (msgs.filter(m => m.role === "fly").length >= 3) return false;
    for (let n = 0; n < ORDER.length; n++) {
      const lane = LANES[ORDER[(laneTurn + n) % ORDER.length]]; if (!laneFree(lane)) continue;
      const m = makeRun(item, kind, lane);
      laneTurn = (laneTurn + n + 1) % ORDER.length;
      if (kind === "real") { queue.shift(); m.no = ++seq; history.push({ text: item.text, no: m.no }); if (history.length > 150) history.shift(); } else progIdx++;
      const S = SAFE(); m.xs = S.x1; m.D = (S.x1 - S.x0) + m.w; m.T = durFor(m); m.t0 = clock;
      m.x = m.xs; placeTargets(m); m.y = m.y0; m.a = 0; lane.cur = m; msgs.push(m); lastSeen = clock;
      if (kind === "real" && !RM) ripples.push({ x: S.x1 - 80, y: m.y0 + m.sz * .5, w: 140, t0: now });
      emit(); return m;
    }
    return false;
  }
  function updateMsgs(now, dt) {
    // các làn so le nhau ~1/3 lượt chạy nên tối đa 3 lời cùng lúc, có khoảng nghỉ trước lời tiếp theo
    if (L && clock >= nextSpawn) { const m = trySpawn(now); if (m) nextSpawn = clock + Math.max(1800, m.T * .34); }
    if (program.length && !seqEnded && progIdx >= program.length && !queue.length && !msgs.some(m => m.role === "fly") && !bits.length) {
      seqEnded = true; on.stage("sequence-end"); if (autoFinale) { const my = gen; setTimeout(() => { if (gen === my) startFinale(); }, 3000); }
    }
    const thr = SAFE().x0 + FADE * .55;
    for (let j = msgs.length - 1; j >= 0; j--) {
      const m = msgs[j];
      if (m.role === "hidden") { m.a -= dt * 2.5; if (m.a <= 0) msgs.splice(j, 1); continue; } // BTC bấm Ẩn: mờ nhanh, không thành đốm sáng
      if (m.role !== "fly") continue;
      const u = clamp((clock - m.t0) / m.T);
      m.x = m.xs - m.D * glide(u); m.v = m.D / (m.T / 1000);
      m.a = sm(clamp((clock - m.t0) / 900));                          // fade in nhẹ
      emitBits(m, thr, now);
      if (m.x + m.w < thr || u >= 1) { m.role = "gone"; m.goneAt = clock; msgs.splice(j, 1); contribute(m, thr - 30 - Math.random() * 120, m.y0 + m.sz * .5 + (Math.random() - .5) * 30); }
    }
  }
  function sampleRel(m) {
    const spr = m.spr.cvs, d = spr.getContext("2d").getImageData(0, 0, spr.width, spr.height).data, pts = [], P = m.spr.PAD;
    let step = Math.max(2, Math.round(k * 2.6)); const ar = spr.width * spr.height / (step * step); if (ar > 6000) step = Math.ceil(step * Math.sqrt(ar / 6000));
    for (let py = 0; py < spr.height; py += step) for (let px = 0; px < spr.width; px += step) { const o = (py * spr.width + px) * 4; if (d[o + 3] > 200 && d[o] > 200) pts.push([px / k - P, py / k - P]); }
    return pts;
  }
  function emitBits(m, thr, now) { // ký tự chạm vùng mờ bên trái thì tan thành hạt (mỗi lời tối đa ~150 hạt)
    if (m.x > thr) return;
    if (!m.pts) { if (!m.spr) renderRun(m); const raw = sampleRel(m), keep = Math.max(1, Math.round(raw.length / 150)); m.pts = raw.filter((_, i) => i % keep === 0).sort((a, b) => a[0] - b[0]); m.pi = 0; }
    while (m.pi < m.pts.length && m.x + m.pts[m.pi][0] < thr) {
      const [rx, ry] = m.pts[m.pi++], sp = 10 + Math.random() * 40, ang = Math.PI + (Math.random() - .5) * 1.6;
      bits.push({ x: m.x + rx, y: m.y + ry, vx: Math.cos(ang) * sp - m.v * .1, vy: Math.sin(ang) * sp - 8, w: (Math.random() - .5) * 2.2, r: .45 + Math.random() * 1.1, born: now,
        wd: 450 + Math.random() * 600, cd: 800 + Math.random() * 600, tx: thr - 40 - Math.random() * 110, ty: m.y0 + m.sz * .5 + (Math.random() - .5) * 26, streak: Math.random() < .05, bend: (Math.random() - .5) * 50 });
    }
  }
  function easeMsgs(dt) { for (let j = msgs.length - 1; j >= 0; j--) { const m = msgs[j]; if (m.role === "fly") m.x -= m.v * dt * .35; m.a += (0 - m.a) * Math.min(1, dt * 1.4); if (m.a < .01) msgs.splice(j, 1); } }
  function drawBits(now, dt) {
    if (!bits.length) return;
    c.save(); c.globalCompositeOperation = "lighter";
    for (let j = bits.length - 1; j >= 0; j--) {
      const b = bits[j]; if (now < b.born) continue;
      const t = now - b.born; let x, y, a, r;
      if (t < b.wd) {
        const cs = Math.cos(b.w * dt), sn = Math.sin(b.w * dt), vx = b.vx * cs - b.vy * sn, vy = b.vx * sn + b.vy * cs; b.vx = vx * .99; b.vy = vy * .99;
        b.px = b.x; b.py = b.y; if (!RM) { b.x += b.vx * dt; b.y += b.vy * dt; } x = b.x; y = b.y; a = .8 * clamp(t / 150); r = b.r;
      } else {
        if (b.sx == null) { b.sx = b.x; b.sy = b.y; }
        const u = clamp((t - b.wd) / b.cd), e = eio(u), nx = -(b.ty - b.sy), ny = b.tx - b.sx, L2 = Math.hypot(nx, ny) || 1, bb = Math.sin(Math.PI * e) * b.bend;
        b.px = b.x; b.py = b.y; x = b.x = lerp(b.sx, b.tx, e) + nx / L2 * bb; y = b.y = lerp(b.sy, b.ty, e) + ny / L2 * bb; a = .8 * (1 - u * .4); r = b.r * (1 - u * .5);
        if (u >= 1) { bits.splice(j, 1); continue; }
      }
      if (b.streak && b.px != null && !RM) { c.globalAlpha = a * .45; c.strokeStyle = "#CFE2FF"; c.lineWidth = .7; c.beginPath(); c.moveTo(b.px - (x - b.px) * 2.5, b.py - (y - b.py) * 2.5); c.lineTo(x, y); c.stroke(); }
      dot(x, y, r, a, clamp(t / 1600));
    }
    c.restore();
  }
  let layer = null;
  function drawMsgs(now) {
    if (!msgs.length) return;
    if (scene === "live") { c.save(); const g = c.createLinearGradient(0, 0, 0, LH); g.addColorStop(0, "rgba(2,7,22,0)"); g.addColorStop(.5, "rgba(2,7,22,.2)"); g.addColorStop(1, "rgba(2,7,22,0)"); c.fillStyle = g; c.fillRect(0, 0, LW, LH); c.restore(); }
    // chữ vẽ lên lớp riêng rồi phủ mặt nạ mờ dần ở hai đầu → xuất hiện/biến mất mềm, không bao giờ bị cắt cứng ở mép
    if (!layer || layer.width !== cv.width || layer.height !== cv.height) { layer = document.createElement("canvas"); layer.width = cv.width; layer.height = cv.height; }
    const x = layer.getContext("2d"); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, layer.width, layer.height); x.setTransform(k, 0, 0, k, 0, 0);
    const S = SAFE(), thr = S.x0 + FADE * .55;
    for (const m of msgs) {
      if (!m.spr) renderRun(m);
      const fl = RM ? 0 : Math.sin(now / 2400 + m.ph) * 2, y = m.y0 + fl; m.y = y; const P = m.spr.PAD;
      x.globalAlpha = m.lane.a * m.a; x.drawImage(m.spr.cvs, m.x - P, y - P, m.w + P * 2, m.h + P * 2);
    }
    // phần chữ đã tan ở mép trái
    const cut = x.createLinearGradient(thr - 30, 0, thr + 40, 0); cut.addColorStop(0, "rgba(0,0,0,1)"); cut.addColorStop(1, "rgba(0,0,0,0)");
    x.globalCompositeOperation = "destination-out"; x.globalAlpha = 1; x.fillStyle = cut; x.fillRect(0, 0, thr + 40, LH);
    const g = x.createLinearGradient(S.x0, 0, S.x1, 0), f = FADE / (S.x1 - S.x0);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(f, "rgba(0,0,0,1)"); g.addColorStop(1 - f, "rgba(0,0,0,1)"); g.addColorStop(1, "rgba(0,0,0,0)");
    x.globalCompositeOperation = "destination-in"; x.fillStyle = g; x.fillRect(0, 0, LW, LH); x.globalCompositeOperation = "source-over";
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(layer, 0, 0); c.restore();
  }
  function drawRipples(now) {
    c.save(); c.globalCompositeOperation = "lighter";
    for (let j = ripples.length - 1; j >= 0; j--) {
      const r = ripples[j], t = (now - r.t0) / 2200; if (t >= 1) { ripples.splice(j, 1); continue; }
      const e = eo(t); c.globalAlpha = (1 - t) * .14; c.strokeStyle = "#BFD6FF"; c.lineWidth = 1.4;
      c.beginPath(); c.ellipse(r.x, r.y, 90 + e * (r.w * .7 + 120), 34 + e * 120, 0, 0, Math.PI * 2); c.stroke();
    }
    c.restore();
  }

  /* ---------- cao trào ---------- */
  function sampleText(m) {
    if (!m.spr) renderMsg(m);
    const spr = m.spr.cvs, d = spr.getContext("2d").getImageData(0, 0, spr.width, spr.height).data, pts = [];
    let step = Math.max(2, Math.round(k * 3)); const ar = spr.width * spr.height / (step * step); if (ar > 5000) step = Math.ceil(step * Math.sqrt(ar / 5000));
    const ox = m.x - m.spr.PAD * m.s, oy = m.y - m.spr.PAD * m.s;
    for (let py = 0; py < spr.height; py += step) for (let px = 0; px < spr.width; px += step) {
      const o = (py * spr.width + px) * 4; if (d[o + 3] > 200 && d[o] > 200) pts.push([ox + px / k * m.s, oy + py / k * m.s]);
    }
    return pts;
  }
  function startFinale() {
    if (scene === "finale" || !L) return;
    scene = "finale"; const now = performance.now(), my = ++gen; fin = { t0: now }; on.stage("finale-start");
    pcs.forEach(p => { p.on = 0; p.glowAt = 0; });
    // không mất lời thật nào: lời đang chờ được ghi vào sổ đóng góp ngay và trở thành đốm sáng
    const q = queue.splice(0);
    q.forEach(it => { seq++; history.push({ text: it.text, no: seq }); contribute({ id: it.id, kind: "real" }, LW * (.15 + Math.random() * .7), LH * (.15 + Math.random() * .7)); });
    // lời đang hiện, và cả lời đã rời màn nhưng hạt sáng của nó chưa gom xong, đều được ghi sổ (không lời nào bị rơi)
    const pending = new Set(msgs); bits.forEach(b => { if (b.m) pending.add(b.m); });
    pending.forEach(m => { if (!m.heard) contribute(m, m.x + m.w * m.s / 2, m.y + m.h * m.s / 2); }); bits = [];
    emit();
    // giai đoạn 1: chữ tan thành đốm sáng ngay tại vị trí của nó
    msgs = msgs.filter(m => m.role !== "hidden");
    for (const m of msgs) {
      if (m.a > .05) { const W = m.w * m.s; const pts = sampleText(m), keep = Math.max(1, Math.round(pts.length / 320)); for (let i = 0; i < pts.length; i += keep) { const [x, y] = pts[i]; sparks.push({ x, y, vx: (Math.random() - .3) * 22, vy: -8 - Math.random() * 18, r: .45 + Math.random() * 1.1, born: now + clamp((x - m.x) / W) * DIS, z: .7 + Math.random() * .6, a: 0 }); } }
      if (m.role !== "dis") { m.role = "dis"; m.tdReal = now; }
    }
    // các đốm của những lời đã chiếu lần lượt sáng bừng lên trước khi bay vào bàn tay
    const gapF = Math.min(14, 1800 / Math.max(1, motes.length));
    motes.forEach((p, i) => sparks.push({ x: p.x, y: p.y, vx: p.vx, vy: p.vy, r: p.r * .9, born: now, z: p.z, a: p.a, contrib: p.id, fl: now + 400 + i * gapF }));
    motes = [];
    const T = RM ? .2 : 1;
    // một chuỗi liền mạch: chữ tan → ánh sáng trôi về trung tâm → viền bàn tay hiện mờ dần → ánh sáng bay vào thành mảnh ghép
    setTimeout(() => { if (gen !== my) return; fin.convAt = performance.now(); on.stage("converge"); }, 1500 * T);
    setTimeout(() => { if (gen !== my) return; fin.traceAt = performance.now(); on.stage("trace"); }, 2600 * T);
    setTimeout(() => { if (gen !== my) return; gather(performance.now()); on.stage("gather"); }, 5600 * T);
  }
  function gather(now) {
    // giai đoạn 3: mỗi đóng góp tách thành các hạt nhỏ, MỖI hạt bay tới đúng MỘT mảnh và kích hoạt mảnh đó khi đến nơi.
    // Thứ tự theo khoảng cách từ lòng bàn tay nên ánh sáng lan dần ra ngoài; bàn tay chỉ xong khi mọi đóng góp đã về đích.
    fin.gatherAt = now; fin.done = 0;
    let carriers = sparks.filter(s => s.contrib);
    const deco = sparks.filter(s => !s.contrib);
    if (!carriers.length) { carriers = []; for (let i = 0; i < Math.min(N, 80); i++) { const a = Math.random() * Math.PI * 2, R = LW * .5; const s = { x: LW / 2 + Math.cos(a) * R, y: LH / 2 + Math.sin(a) * R * .55, vx: 0, vy: 0, r: .9, born: now, z: 1, a: .7 }; sparks.push(s); carriers.push(s); } }
    carriers.sort(() => Math.random() - .5);
    const M = carriers.length, span = RM ? 600 : Math.min(9000, 4600 + M * 10); fin.M = M;
    carriers.forEach((s, j) => {
      const a = Math.floor(j * N / M), b = Math.floor((j + 1) * N / M), group = L.fill.slice(a, b);
      const base = now + (a / N) * span + Math.random() * 250;
      s.subs = Math.max(1, group.length); s.dead = 1; // hạt gốc tan vào các hạt con
      const targets = group.length ? group : [L.fill[Math.floor(Math.random() * N)]];
      targets.forEach((ci, n) => sparks.push({ x: s.x + (Math.random() - .5) * 8, y: s.y + (Math.random() - .5) * 8, r: s.r * (.75 + Math.random() * .4), z: s.z, a: s.a, born: now,
        target: ci, t0: base + n * 110, dur: RM ? 300 : 1700 + Math.random() * 700, bend: (Math.random() - .5) * 240, parent: s, activate: group.length > 0 }));
    });
    for (const s of deco) { s.target = L.fill[Math.floor(Math.random() * N)]; s.absorb = 1; s.t0 = now + Math.random() * span * .6; s.dur = 1500 + Math.random() * 800; s.bend = (Math.random() - .5) * 300; }
  }
  function activate(i, now) { // mảnh sáng lên và truyền một chút ánh sáng sang các mảnh kề bên
    const p = pcs[i]; if (!p.on) { p.on = 1; p.t = now; } else p.t = now - 120;
    const cl = L.order[i];
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nb = L.idx.get((cl.c + dc) + "," + (cl.r + dr)); if (nb !== undefined) pcs[nb].glowAt = now + 140; }
  }
  function drawSparks(now, dt) {
    if (!sparks.length) { checkComplete(now); return; }
    const white = fin ? clamp((now - fin.t0) / 3000) : 0;
    c.save(); c.globalCompositeOperation = "lighter";
    for (let j = sparks.length - 1; j >= 0; j--) {
      const s = sparks[j]; if (s.dead) { sparks.splice(j, 1); continue; } if (now < s.born) continue;
      if (s.target === undefined || now < s.t0) { // lơ lửng, chuyển dần từ trắng xanh sang trắng sáng
        s.a = Math.min(s.contrib ? .9 : .8, s.a + dt * 1.2);
        if (fin && fin.convAt && now > fin.convAt && L) { // giai đoạn 2: ánh sáng trôi nhẹ về quanh khu vực trung tâm
          if (s.hx == null) { const a = Math.random() * Math.PI * 2, rr = .55 + Math.random() * .35, S = sc(); s.ha = a; s.hx = hb.cx + Math.cos(a) * rr * MW * S * .62; s.hy = hb.cy + Math.sin(a) * rr * MH * S * .55; }
          const k2 = Math.min(1, dt * .55 * clamp((now - fin.convAt) / 1500)); s.x += (s.hx - s.x) * k2 + (RM ? 0 : -Math.sin(s.ha) * 6 * dt); s.y += (s.hy - s.y) * k2 + (RM ? 0 : Math.cos(s.ha) * 4 * dt);
        } else if (!RM && s.vx !== undefined) { s.x += s.vx * dt * s.z; s.y += s.vy * dt * s.z; s.vx *= .985; s.vy *= .985; }
        const fl = s.fl ? Math.sin(Math.PI * clamp((now - s.fl) / 600)) : 0;
        dot(s.x, s.y, s.r * s.z * (1 + fl * 1.2), Math.min(1, s.a + fl * .3), white); continue;
      }
      if (s.sx == null) { s.sx = s.x; s.sy = s.y; }
      const t = clamp((now - s.t0) / s.dur), [tx, ty] = cellPos(s.target);
      const cx = (s.sx + tx) / 2 + s.bend * .6, cy = (s.sy + ty) / 2 - Math.abs(s.bend) * .35;
      const at = u => { const e = eio(u); return [(1 - e) * (1 - e) * s.sx + 2 * (1 - e) * e * cx + e * e * tx, (1 - e) * (1 - e) * s.sy + 2 * (1 - e) * e * cy + e * e * ty]; };
      const near = clamp((t - .7) / .3); // gần tới bàn tay: hạt nhỏ lại, đuôi ngắn đi để không che hình bàn tay
      if (!RM && t < .8) for (let i = 1; i <= 3; i++) { const [px, py] = at(clamp(t - i * .022)); dot(px, py, s.r * s.z * (1 - i / 4), s.a * .28 * (1 - i / 4), 1); }
      const [x, y] = at(t); dot(x, y, s.r * s.z * (1 - near * .6), s.a * (1 - near * .5), 1);
      if (t >= 1) {
        if (s.activate) activate(s.target, now);
        else if (!s.absorb) activate(s.target, now);
        if (s.parent && --s.parent.subs <= 0) fin.done++;
        sparks.splice(j, 1);
      }
    }
    c.restore();
    checkComplete(now);
  }
  function checkComplete(now) { // bàn tay chỉ hoàn chỉnh khi MỌI đóng góp của lượt này đã về đích
    if (fin && fin.gatherAt && !fin.glowAt && fin.done >= fin.M && pcs.every(p => p.on && now >= p.t + 320)) {
      fin.glowAt = now + 300; fin.pulseAt = now + 1600; on.stage("glow");
      const my = gen; setTimeout(() => { if (gen === my) { fin.finalAt = performance.now(); on.stage("final"); } }, RM ? 300 : 2800);
    }
  }

  /* ---------- vòng lặp ---------- */
  function emit() {
    const pct = program.length ? Math.min(1, progIdx / program.length) : Math.min(1, arrived / goal);
    on.count({ blocked, arrived, btcDone, btcTotal: program.length, queue: queue.length, goal, pieces: N, pct, contributions: contributed.size });
  }
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (scene === "live") clock += dt * 1000 * pace; // chỉ chạy khi đang nhận, chuyển màn không làm mất lời
    setRes(k); c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, LW, LH);
    drawBg(now, dt);
    if (scene === "live") drawMotes(dt);
    drawHand(now);
    if (scene === "live") { updateMsgs(now, dt); drawRipples(now); drawMsgs(now); drawBits(now, dt); }
    else if (scene === "finale") { easeMsgs(dt); drawMsgs(now); }
    drawSparks(now, dt);
    requestAnimationFrame(frame);
  }

  layout(); fit(); new ResizeObserver(fit).observe(cv);
  const VN = "Đây là tiếng Việt: ăâđêôơư ấầẩẫậ ếềểễệ ốồổỗộ ớờởỡợ ứừửữự";
  const fontsReady = Promise.race([Promise.all([document.fonts.load('500 40px "Be Vietnam Pro"', VN), document.fonts.load('400 14px "Be Vietnam Pro"', VN), document.fonts.load('italic 500 40px "Playfair Display"', "“")]), new Promise(r => setTimeout(r, 2500))]).catch(() => {});
  Promise.all([ready, fontsReady]).then(() => { build(); requestAnimationFrame(t => { last = t; frame(t); }); });

  // lời thật đến khi đang ở cao trào: vẫn được ghi sổ và đếm, đốm sáng bay thẳng vào bàn tay mà không làm gián đoạn
  function lateArrival(item) {
    seq++; history.push({ text: item.text, no: seq });
    const now = performance.now(), x = Math.random() < .5 ? -30 : LW + 30, y = LH * (.2 + Math.random() * .6);
    if (!contribute({ id: item.id, kind: "real" }, x, y)) return;
    const m = motes.pop(); // đốm vừa tạo
    const s = { x, y, vx: 0, vy: 0, r: 1.2, born: now, z: 1, a: .8, contrib: m.id };
    if (fin.gatherAt) { s.target = L.fill[Math.floor(Math.random() * N)]; s.t0 = now; s.dur = 1800; s.bend = (Math.random() - .5) * 300; }
    sparks.push(s);
  }
  return {
    // item: { id, text } — id lấy từ cơ sở dữ liệu để không bao giờ ghi trùng một lời
    push(text, meta = {}) {
      const t = String(text || "").trim(); if (!t) return;
      // lớp lọc cuối ở màn LED: lời có từ ngữ không phù hợp không được chiếu và không được đếm
      if (opt.filter) { const r = opt.filter(t); if (!r.ok) { blocked++; on.blocked && on.blocked(r, t); emit(); return false; } }
      const item = { id: meta.id || "real-" + (++realSeq), text: [...t].slice(0, 500).join("") };
      if (contributed.has(item.id) || queue.some(q => q.id === item.id)) return;
      if (scene === "finale" && fin) lateArrival(item); else queue.push(item);
      emit();
    },
    // BTC ẩn một lời: bỏ khỏi hàng chờ, nếu đang chạy thì mờ đi; lời đã thành đốm sáng thì giữ nguyên (không làm tắt bàn tay)
    hide(id) {
      queue = queue.filter(q => q.id !== id);
      for (const m of msgs) if (m.id === id && m.role === "fly") { m.role = "hidden"; m.heard = true; m.goneAt = clock; bits = bits.filter(b => b.m !== m); }
      emit();
    },
    // tải lại trang LED giữa chừng: lời đã chiếu trước đó chỉ được ghi sổ thành đốm sáng, không chạy lại chữ
    restore(id) { if (!id || contributed.has(id)) return; seq++; contribute({ id, kind: "real" }, LW * (.1 + Math.random() * .8), LH * (.15 + Math.random() * .7)); },
    has(id) { return contributed.has(id) || queue.some(q => q.id === id); },
    setScene(s) {
      if (s === "finale") return startFinale();
      if (scene === "finale") { gen++; fin = null; sparks = []; on.stage("reset"); }
      scene = s; on.stage(s);
    },
    setProgram(list) { program = (list || []).map(m => ({ id: m.id, text: m.text, theme: m.theme })); progIdx = 0; seqEnded = false; emit(); },
    setPace(p) { pace = Math.max(.25, +p || 1); },
    setRunSec(sec) { runSec = Math.max(1, +sec || 2.5); },
    setGoal(g) { goal = Math.max(1, g | 0); emit(); },
    reset() { gen++; bits = []; LANES.forEach(l => { l.cur = null; }); nextSpawn = 0; queue = []; msgs = []; motes = []; sparks = []; ripples = []; history = []; seq = 0; arrived = 0; btcDone = 0; contributed = new Set(); progIdx = 0; seqEnded = false; fin = null; scene = "live"; clock = 0; nextPrimary = 0; lastSeen = 0; nextFill = 0; if (L) pcs.forEach(p => { p.on = 0; }); emit(); on.stage("reset"); on.stage("live"); },
    get goal() { return goal; },
    get boxes() { const S = SAFE(); return { LW, LH, safe: S, msgs: msgs.filter(m => m.role === "fly" && m.a > .05).map(m => ({ x0: m.x - m.sz * .85 * m.s, x1: m.x + m.w * m.s, y0: m.y, y1: m.y + m.h * m.s, main: !!m.lane.main })) }; },
    get stats() { return { blocked, arrived, btcDone, btcTotal: program.length, contributions: contributed.size, motes: motes.length, queue: queue.length, scene, stage: fin ? (fin.glowAt ? "glow" : fin.gatherAt ? "gather" : fin.traceAt ? "trace" : "dissolve") : null, done: fin && fin.done, M: fin && fin.M }; },
  };
}
