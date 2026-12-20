// Mảnh ghép dùng chung cho điện thoại + màn LED
export let RES = 2;
export const setRes = r => { RES = r; };

function edge(c, x0, y0, x1, y1, out) {
  if (!out) { c.lineTo(x1, y1); return; }
  const dx = x1 - x0, dy = y1 - y0, nx = -dy, ny = dx, k = -out, P = (t, h) => [x0 + dx * t + nx * h * k, y0 + dy * t + ny * h * k];
  c.lineTo(...P(.34, 0)); c.bezierCurveTo(...P(.42, 0), ...P(.35, .14), ...P(.38, .2));
  c.bezierCurveTo(...P(.41, .29), ...P(.59, .29), ...P(.62, .2)); c.bezierCurveTo(...P(.65, .14), ...P(.58, 0), ...P(.66, 0)); c.lineTo(x1, y1);
}
export function piecePath(c, x, y, s, t) { c.moveTo(x, y); edge(c, x, y, x + s, y, t[0]); edge(c, x + s, y, x + s, y + s, t[1]); edge(c, x + s, y + s, x, y + s, t[2]); edge(c, x, y + s, x, y, t[3]); c.closePath(); }

const cache = new Map();
// style "lit": trắng phát sáng có mặt vát · style "dark": khung tối chờ sáng
function sprite(s, t, glow, style) {
  const key = s + "|" + t.join("") + "|" + glow + "|" + style; if (cache.has(key)) return cache.get(key);
  const pad = Math.ceil(s * .55), cv = document.createElement("canvas"); cv.width = cv.height = Math.ceil(s + pad * 2);
  const c = cv.getContext("2d"), q = s * .94, o = pad + (s - q) / 2;
  const path = () => { c.beginPath(); piecePath(c, o, o, q, t); };
  if (style === "dark") {
    path(); let g = c.createLinearGradient(o, o, o + q, o + q); g.addColorStop(0, "#0E1D44"); g.addColorStop(1, "#070F27"); c.fillStyle = g; c.fill();
    c.lineWidth = Math.max(.8, s * .03); c.strokeStyle = "rgba(110,165,255,.34)"; c.stroke();
  } else {
    if (glow) { path(); c.shadowColor = "rgba(150,200,255,.95)"; c.shadowBlur = s * .42 * glow; c.fillStyle = "#EAF3FF"; c.fill(); c.shadowBlur = 0; }
    path(); c.save(); c.clip();
    let g = c.createLinearGradient(o, o, o + q, o + q); g.addColorStop(0, "#FFFFFF"); g.addColorStop(.55, "#F1F6FF"); g.addColorStop(1, "#C9DBFA"); c.fillStyle = g; c.fillRect(0, 0, cv.width, cv.height);
    path(); c.lineWidth = q * .13; g = c.createLinearGradient(o, o, o + q, o + q); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.5, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(80,120,200,.55)"); c.strokeStyle = g; c.stroke();
    g = c.createRadialGradient(o + q * .3, o + q * .25, 0, o + q * .3, o + q * .25, q * .55); g.addColorStop(0, "rgba(255,255,255,.9)"); g.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = g; c.fillRect(0, 0, cv.width, cv.height);
    c.restore(); path(); c.lineWidth = Math.max(.8, s * .025); c.strokeStyle = "rgba(120,160,230,.55)"; c.stroke();
  }
  const r = { cv, pad }; cache.set(key, r); if (cache.size > 5000) cache.clear(); return r;
}
export const rt = () => [0, 1, 2, 3].map(() => Math.random() < .5 ? 1 : -1);
export function drawPiece(c, x, y, s, t, rot = 0, sx = 1, alpha = 1, glow = 1, style = "lit") {
  if (alpha <= 0.003) return;
  const S = Math.max(2, Math.round(s * RES)), sp = sprite(S, t, Math.round(glow * 4) / 4, style), f = s / S;
  c.save(); c.globalAlpha = alpha; c.translate(x, y); c.rotate(rot); c.scale(sx * f, f);
  c.drawImage(sp.cv, -S / 2 - sp.pad, -S / 2 - sp.pad); c.restore();
}

/* Mặt nạ bàn tay (logo Hand in Hand) */
export const MW = 1008, MH = 1254;
export const mask = new Image(); mask.src = "assets/fist_mask.png";
let md = null;
export const ready = mask.decode().then(() => { const c = document.createElement("canvas"); c.width = MW; c.height = MH; const x = c.getContext("2d"); x.drawImage(mask, 0, 0); md = x.getImageData(0, 0, MW, MH).data; });
const inside = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH && md[(y | 0) * MW * 4 + (x | 0) * 4 + 3] > 128;
export function grid(n, any = false) {
  // any=true: lấy cả ô chạm mép bàn tay (sẽ được cắt theo đúng đường viền logo)
  const SM = any ? [.1, .3, .5, .7, .9] : [.25, .5, .75], need = any ? 1 : 4;
  const make = s => {
    const cols = Math.ceil(MW / s), rows = Math.ceil(MH / s), ox = (MW - cols * s) / 2, oy = (MH - rows * s) / 2, cells = [], m = new Map();
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = ox + c * s, y = oy + r * s; let h = 0;
      for (const i of SM) for (const j of SM) if (inside(x + s * i, y + s * j)) h++;
      if (h >= need) { const cell = { c, r, x, y, s }; cells.push(cell); m.set(c + "," + r, cell); }
    }
    return { s, cells, m };
  };
  let lo = 16, hi = 420; for (let k = 0; k < 22; k++) { const mid = (lo + hi) / 2; if (make(mid).cells.length >= n) lo = mid; else hi = mid; }
  const L = make(lo); let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const E = new Map(); for (const c of L.cells) { E.set("v" + c.c + "," + c.r, rnd() < .5 ? 1 : -1); E.set("h" + c.c + "," + c.r, rnd() < .5 ? 1 : -1); }
  for (const c of L.cells) { const g = L.m; c.t = [g.has(c.c + "," + (c.r - 1)) ? -E.get("h" + c.c + "," + (c.r - 1)) : 0, g.has((c.c + 1) + "," + c.r) ? E.get("v" + c.c + "," + c.r) : 0, g.has(c.c + "," + (c.r + 1)) ? E.get("h" + c.c + "," + c.r) : 0, g.has((c.c - 1) + "," + c.r) ? -E.get("v" + (c.c - 1) + "," + c.r) : 0]; }
  // thứ tự sáng: từ cổ tay lên đầu ngón, có xáo nhẹ cho tự nhiên
  L.order = L.cells.slice().sort((a, b) => (b.y + rnd() * L.s * 2.6) - (a.y + rnd() * L.s * 2.6));
  return L;
}
