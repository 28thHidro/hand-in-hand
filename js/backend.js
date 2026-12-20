// Lớp dữ liệu dùng chung cho 3 trang. Có 2 chế độ:
//  • Firebase (khi đã điền config): dùng thật ở sự kiện.
//  • Chế độ thử (chưa có config): lưu trong trình duyệt, các tab cùng máy đồng bộ qua BroadcastChannel.
import { CONFIG, isDemo } from "./config.js";
const FB = "https://www.gstatic.com/firebasejs/10.12.2/";

export async function backend() { return isDemo() ? demo() : firebase(); }

async function firebase() {
  const [{ initializeApp }, F, A] = await Promise.all([import(FB + "firebase-app.js"), import(FB + "firebase-firestore.js"), import(FB + "firebase-auth.js")]);
  const app = initializeApp(CONFIG.firebase), db = F.getFirestore(app), auth = A.getAuth(app);
  const statsRef = F.doc(db, "stats", "main"), stateRef = F.doc(db, "control", "state");
  return {
    mode: "firebase",
    async send(text) {
      await F.addDoc(F.collection(db, "messages"), { text, createdAt: F.serverTimestamp(), hidden: false });
      try { await F.updateDoc(statsRef, { count: F.increment(1) }); } catch { await F.setDoc(statsRef, { count: 1 }).catch(() => {}); }
    },
    onCount(cb) { return F.onSnapshot(statsRef, d => cb(d.exists() ? d.data().count || 0 : 0), () => {}); },
    // cb(changes): [{ type: "added"|"modified"|"removed", id, text, hidden, t }]
    onMessages(cb, onErr) {
      const q = F.query(F.collection(db, "messages"), F.orderBy("createdAt"));
      return F.onSnapshot(q, s => cb(s.docChanges().map(ch => { const d = ch.doc.data(); return { type: ch.type, id: ch.doc.id, text: d.text, hidden: !!d.hidden, t: d.createdAt ? d.createdAt.toMillis() : Date.now() }; })), onErr);
    },
    onState(cb) { return F.onSnapshot(stateRef, d => { const v = d.exists() ? d.data() : {}; cb({ ...v, sessionStart: v.sessionStart ? v.sessionStart.toMillis() : 0 }); }, () => {}); },
    setState(patch) { return F.setDoc(stateRef, patch, { merge: true }); },
    newSession() { return F.setDoc(stateRef, { sessionStart: F.serverTimestamp(), resetToken: Date.now() }, { merge: true }); },
    resetCount() { return F.setDoc(statsRef, { count: 0 }); },
    setHidden(id, hidden) { return F.updateDoc(F.doc(db, "messages", id), { hidden }); },
    signIn: (e, p) => A.signInWithEmailAndPassword(auth, e, p),
    signOut: () => A.signOut(auth),
    onAuth: cb => A.onAuthStateChanged(auth, cb),
  };
}

function demo() {
  const KEY = "hih_demo_v2", ch = "BroadcastChannel" in window ? new BroadcastChannel("hih_demo_v2") : null;
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
  const save = db => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} ch && ch.postMessage("sync"); fire(); };
  const subs = new Set(); const fire = () => subs.forEach(f => f(load()));
  ch && (ch.onmessage = fire); addEventListener("storage", e => e.key === KEY && fire());
  const get = () => { const db = load(); db.messages ||= []; db.state ||= {}; db.count ||= 0; return db; };
  return {
    mode: "demo",
    async send(text) { const db = get(); db.messages.push({ id: "m" + Date.now() + Math.random().toString(36).slice(2, 6), text, hidden: false, t: Date.now() }); db.count++; save(db); },
    onCount(cb) { const f = db => cb(db.count || 0); subs.add(f); f(get()); return () => subs.delete(f); },
    onMessages(cb) {
      const seen = new Map();
      let init = true; const f = db => { const out = []; for (const m of db.messages || []) { const p = seen.get(m.id); if (!p) out.push({ type: "added", ...m }); else if (p.hidden !== m.hidden) out.push({ type: "modified", ...m }); seen.set(m.id, { ...m }); } if (out.length || init) cb(out); init = false; };
      subs.add(f); f(get()); return () => subs.delete(f);
    },
    onState(cb) { const f = db => cb(db.state || {}); subs.add(f); f(get()); return () => subs.delete(f); },
    async setState(patch) { const db = get(); db.state = { ...db.state, ...patch }; save(db); },
    async newSession() { const db = get(); db.state = { ...db.state, sessionStart: Date.now(), resetToken: Date.now() }; save(db); },
    async resetCount() { const db = get(); db.count = 0; save(db); },
    async setHidden(id, hidden) { const db = get(); const m = db.messages.find(x => x.id === id); if (m) m.hidden = hidden; save(db); },
    signIn: async () => {}, signOut: async () => {}, onAuth: cb => { cb({ email: "demo" }); return () => {}; },
  };
}
