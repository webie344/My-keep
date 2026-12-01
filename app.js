/* =========================================================
   My Keep — single page app
   Firebase Auth + Firestore  ·  Cloudinary uploads
   ========================================================= */
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth, onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, signOut, sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, doc, getDoc, getDocs, setDoc, updateDoc, addDoc, deleteDoc,
  collection, query, where, orderBy, limit, onSnapshot, serverTimestamp,
  increment, arrayUnion, arrayRemove, writeBatch
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

/* ---------- 1. CONFIG — put your own keys here ---------- */
const firebaseConfig = {
  apiKey: "AIzaSyC9jF-ocy6HjsVzWVVlAyXW-4aIFgA79-A",
    authDomain: "crypto-6517d.firebaseapp.com",
    projectId: "crypto-6517d",
    storageBucket: "crypto-6517d.firebasestorage.app",
    messagingSenderId: "60263975159",
    appId: "1:60263975159:web:bd53dcaad86d6ed9592bf2"
};
// Cloudinary: create an UNSIGNED upload preset in Settings → Upload
const CLOUDINARY = { cloudName: "ddtdqrh1b", uploadPreset: "profile-pictures" };

const CONFIGURED = !firebaseConfig.apiKey.startsWith("YOUR");
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

/* ---------- 2. Helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const view = $("#view");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = n => String(n || 1).padStart(2, "0");
const arr = v => (Array.isArray(v) ? v : []);
function setCount(el, n) {
  if (!el) return;
  const t = kfmt(n);
  if (el.textContent !== t) { el.textContent = t; el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }
}
const toDate = ts => (ts?.toDate ? ts.toDate() : ts instanceof Date ? ts : null);
const TAGS = ["new city", "new job", "heartbreak", "glow up", "figuring it out", "side quest", "nothing yet"];
const PUBLIC = ["welcome", "login", "signup"];
const TABBED = ["home", "explore", "activity", "profile"];

const S = {
  user: null, profile: null, unsubs: [], appUnsubs: [], profUnsub: null,
  stories: {}, saved: new Set(), notifUnread: 0, chatUnread: 0,
  homeFilter: "all", sheetUnsub: null
};
let navToken = 0;
const sub = fn => { S.unsubs.push(fn); return fn; };
const clearSubs = () => { S.unsubs.forEach(f => { try { f(); } catch {} }); S.unsubs = []; };

const ICONS = {
  home: '<path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  chat: '<path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.5 8.5 0 0 1-3.8-.9L3 21l2-5.2A8.4 8.4 0 1 1 21 11.5z"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  dots: '<circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/>',
  heart: '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z"/>',
  send: '<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4z"/>',
  bookmark: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
  type: '<path d="M4 7V4h16v3M9 20h6M12 4v16"/>',
  layers: '<path d="M12 2l10 5-10 5L2 7z"/><path d="M2 17l10 5 10-5M2 12l10 5 10-5"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  check: '<path d="M20 6L9 17l-5-5"/>'
};
const ico = (n, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ""}</svg>`;

const PALETTE = [["#FF9A3C", "#FF5E62"], ["#7F7FD5", "#86A8E7"], ["#11998E", "#38EF7D"], ["#F7971E", "#FFD200"], ["#EE9CA7", "#FFB88C"], ["#4776E6", "#8E54E9"]];
function grad(seed) {
  let h = 0; for (const c of String(seed || "x")) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const p = PALETTE[h % PALETTE.length];
  return `linear-gradient(135deg,${p[0]},${p[1]})`;
}
const cl = (u, w = 600) => (u && u.includes("/upload/") ? u.replace("/upload/", `/upload/f_auto,q_auto,w_${w}/`) : u);
const clAv = (u, s) => (u && u.includes("/upload/") ? u.replace("/upload/", `/upload/f_auto,q_auto,c_fill,g_auto,w_${s},h_${s}/`) : u);

function avatar(u, size = 40, ring = false) {
  const name = u?.name || u?.authorName || u?.ownerName || "?";
  const photo = u?.photoURL || u?.authorPhoto || u?.ownerPhoto || "";
  const inner = photo ? `<img src="${esc(clAv(photo, size * 2))}" alt="" loading="lazy">` : `<span>${esc((name.trim()[0] || "?").toUpperCase())}</span>`;
  return `<span class="av ${ring ? "ring" : ""}" style="--s:${size}px;${photo ? "" : "background:" + grad(name)}">${inner}</span>`;
}
function ago(ts) {
  const d = toDate(ts); if (!d) return "NOW";
  const s = (Date.now() - d) / 1000;
  if (s < 60) return "NOW";
  if (s < 3600) return Math.floor(s / 60) + "M";
  if (s < 86400) return Math.floor(s / 3600) + "H";
  if (s < 604800) return Math.floor(s / 86400) + "D";
  return Math.floor(s / 604800) + "W";
}
function agoLong(ts) {
  const d = toDate(ts); if (!d) return "JUST NOW";
  const s = (Date.now() - d) / 1000;
  if (s < 3600) return "JUST NOW";
  if (s < 86400) return Math.floor(s / 3600) + " HOURS AGO";
  if (s < 1209600) { const n = Math.floor(s / 86400); return n + (n === 1 ? " DAY AGO" : " DAYS AGO"); }
  const w = Math.floor(s / 604800); return w + (w === 1 ? " WEEK AGO" : " WEEKS AGO");
}
const clock = ts => { const d = toDate(ts); return d ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) : ""; };
const kfmt = n => (n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M" : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K" : String(n || 0));
const ms = ts => toDate(ts)?.getTime() || Date.now();

function toast(msg, type = "") {
  const t = document.createElement("div");
  t.className = "toast " + type; t.textContent = msg;
  $("#toast-root").appendChild(t);
  setTimeout(() => t.classList.add("out"), 2600);
  setTimeout(() => t.remove(), 3000);
}
function openSheet(html) {
  const root = $("#sheet-root");
  root.innerHTML = `<div class="scrim"></div><div class="sheet"><div class="grab"></div>${html}</div>`;
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add("open")));
  $(".scrim", root).onclick = closeSheet;
  return $(".sheet", root);
}
function closeSheet() {
  const root = $("#sheet-root");
  if (S.sheetUnsub) { try { S.sheetUnsub(); } catch {} S.sheetUnsub = null; }
  root.classList.remove("open");
  setTimeout(() => { if (!root.classList.contains("open")) root.innerHTML = ""; }, 320);
}
async function upload(file) {
  if (CLOUDINARY.cloudName.startsWith("YOUR")) throw new Error("Add your Cloudinary details in app.js");
  if (file.size > 12 * 1024 * 1024) throw new Error("Images must be under 12MB");
  const fd = new FormData();
  fd.append("file", file); fd.append("upload_preset", CLOUDINARY.uploadPreset); fd.append("folder", "mykeep");
  const r = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY.cloudName}/image/upload`, { method: "POST", body: fd });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message || "Upload failed");
  return j.secure_url;
}
async function share(path, title) {
  const url = location.origin + location.pathname + "#/" + path;
  try {
    if (navigator.share) await navigator.share({ title, url });
    else { await navigator.clipboard.writeText(url); toast("Link copied"); }
  } catch {}
}
const go = p => { location.hash = "#/" + p; };
const AUTH_ERR = {
  "auth/invalid-credential": "Wrong email or password.", "auth/wrong-password": "Wrong email or password.",
  "auth/user-not-found": "No keep found for that email.", "auth/email-already-in-use": "That email already has a keep.",
  "auth/weak-password": "Use at least 6 characters.", "auth/invalid-email": "That email looks off.",
  "auth/network-request-failed": "No network. Try again.", "auth/too-many-requests": "Too many tries. Wait a bit.",
  "auth/api-key-not-valid.-please-pass-a-valid-api-key.": "Add your Firebase keys in app.js."
};
const authMsg = e => AUTH_ERR[e.code] || (CONFIGURED ? e.message : "Add your Firebase keys in app.js first.");

async function notify(toUid, data) {
  if (!toUid || toUid === S.user.uid) return;
  try {
    await addDoc(collection(db, "users", toUid, "activity"), {
      ...data, fromId: S.user.uid, fromName: S.profile.name, fromUsername: S.profile.username,
      fromPhoto: S.profile.photoURL || "", read: false, createdAt: serverTimestamp()
    });
  } catch (e) { console.warn("notify", e); }
}

/* ---------- 3. Router ---------- */
const views = {};
function parse() {
  const h = location.hash.replace(/^#\/?/, "");
  const [name, arg, arg2] = h.split("/");
  return { name: name || "home", arg, arg2 };
}
function setTab(r) {
  const show = !!S.user && TABBED.includes(r.name);
  $("#tabbar").classList.toggle("hidden", !show);
  let active = r.name;
  if (r.name === "profile" && r.arg && S.user && r.arg !== S.user.uid) active = "";
  $$("#tabbar .tab").forEach(t => t.classList.toggle("active", t.dataset.tab === active));
  view.classList.toggle("tabs", show);
}
function route() {
  navToken++;
  clearSubs(); closeSheet();
  const r = parse();
  if (!S.user && !PUBLIC.includes(r.name)) return go("welcome");
  if (S.user && PUBLIC.includes(r.name)) return go("");
  view.className = ""; view.scrollTop = 0; view.innerHTML = "";
  setTab(r);
  (views[r.name] || views.home)(r);
  updateBadges();
}
window.addEventListener("hashchange", route);

/* ---------- 4. Session ---------- */
function fillTabs() {
  const icons = { home: "home", explore: "compass", new: "plus", activity: "bell" };
  $$("#tabbar .tab").forEach(t => {
    const k = t.dataset.tab, dot = t.querySelector(".dot");
    t.innerHTML = k === "profile" ? avatar(S.profile, 28) : ico(icons[k]);
    if (dot) t.appendChild(dot);
  });
}
function updateBadges() {
  const n = $("#notifDot"); if (n) n.hidden = !S.notifUnread;
  const c = $("#chatDot"); if (c) c.hidden = !S.chatUnread;
}
function startAppSubs() {
  const uid = S.user.uid;
  S.appUnsubs.push(onSnapshot(query(collection(db, "users", uid, "activity"), where("read", "==", false), limit(30)),
    s => { S.notifUnread = s.size; updateBadges(); }, () => {}));
  S.appUnsubs.push(onSnapshot(query(collection(db, "chats"), where("members", "array-contains", uid)),
    s => { S.chatUnread = s.docs.reduce((a, d) => a + (d.data().unread?.[uid] || 0), 0); updateBadges(); }, () => {}));
  getDocs(collection(db, "users", uid, "saved")).then(s => { S.saved = new Set(s.docs.map(d => d.id)); }).catch(() => {});
}
function stopSession() {
  S.appUnsubs.forEach(f => { try { f(); } catch {} }); S.appUnsubs = [];
  if (S.profUnsub) { S.profUnsub(); S.profUnsub = null; }
  S.notifUnread = 0; S.chatUnread = 0;
}
const hideSplash = () => $("#splash").classList.add("gone");

onAuthStateChanged(auth, user => {
  stopSession();
  if (!user) {
    S.user = null; S.profile = null; clearSubs(); hideSplash();
    $("#tabbar").classList.add("hidden");
    if (!PUBLIC.includes(parse().name) && location.hash !== "#/welcome") location.hash = "#/welcome"; else route();
    return;
  }
  S.user = user;
  let first = true;
  S.profUnsub = onSnapshot(doc(db, "users", user.uid), snap => {
    if (!snap.exists()) return;
    S.profile = { id: snap.id, ...snap.data() };
    fillTabs();
    if (first) { first = false; startAppSubs(); hideSplash(); route(); }
  }, () => { hideSplash(); route(); });
  setTimeout(async () => {           // safety net: auth user without profile doc
    if (!first || S.user?.uid !== user.uid) return;
    try {
      const g = await getDoc(doc(db, "users", user.uid));
      if (!g.exists()) {
        const base = (user.email || "keeper").split("@")[0].replace(/[^a-z0-9._]/gi, "").toLowerCase().slice(0, 16) || "keeper";
        await setDoc(doc(db, "users", user.uid), { name: base, username: base + Math.floor(Math.random() * 99), status: "nothing yet", bio: "", photoURL: "", coverURL: "", createdAt: serverTimestamp() });
      }
    } catch (e) { console.warn(e); }
  }, 6000);
});

/* ---------- 5. Shared UI blocks ---------- */
const skeletonPosts = () => [0, 1].map(i => `<div class="post sk-post rise" style="--i:${i}"><div class="sk" style="height:46px;margin:12px"></div><div class="sk" style="height:300px;border-radius:0"></div><div class="sk" style="height:40px;margin:12px"></div></div>`).join("");
const backBtn = (href = "") => `<a class="round" href="#/${href}" aria-label="Back">${ico("back")}</a>`;
const emptyState = (emoji, title, text, cta = "") => `<div class="empty rise"><div class="emo">${emoji}</div><h3>${esc(title)}</h3><p>${esc(text)}</p>${cta}</div>`;
const notFound = (msg = "This one wandered off.") => `<section class="page"><header class="bar">${backBtn()}<span></span><span class="sp"></span></header>${emptyState("🫥", "Nothing here", msg)}</section>`;

function postCard(p, i = 0, animate = true) {
  const st = S.stories[p.storyId];
  const fin = st?.status === "finished";
  const liked = arr(p.likes).includes(S.user.uid);
  const saved = S.saved.has(p.id);
  const imgs = arr(p.images);
  let media = "";
  if (p.type === "thought") media = `<div class="thought"><span class="tag dark">Random thought</span><p>${esc(p.text)}</p></div>`;
  else if (p.type === "dump") media = `<div class="dump"><span class="tag light">photo dump, no context</span><div class="polas">${imgs.slice(0, 3).map((im, k) => `<figure class="pl p${k}"><img src="${esc(cl(im, 500))}" alt="" loading="lazy"></figure>`).join("")}</div>${imgs.length > 3 ? `<span class="sticker more">+${imgs.length - 3} more</span>` : ""}</div>`;
  else media = `<div class="shot"><img src="${esc(cl(imgs[0], 900))}" alt="" loading="lazy">${p.createdAt ? `<span class="stamp mono">${esc(clock(p.createdAt))} · NO FILTER</span>` : ""}</div>`;
  const cap = p.type === "thought" ? p.title : p.text;
  return `<article class="post ${animate ? "rise" : ""}" style="--i:${i}" data-id="${p.id}">
    <div class="phead"><a class="who" href="#/profile/${p.authorId}">${avatar({ name: p.authorName, photoURL: p.authorPhoto }, 38, true)}<span><b>${esc(p.authorName)}</b><i class="mono">@${esc(p.authorUsername)} · ${ago(p.createdAt)}</i></span></a><button class="ghost-ic" data-menu aria-label="More">${ico("dots")}</button></div>
    ${media}
    <a class="chapbar" href="#/story/${p.storyId}"><span class="live"></span><span class="mono slabel">${fin ? "FINISHED" : "STILL UNFOLDING"}</span><span class="grow"></span><span class="mono">CH. ${pad(p.chapter)}</span>${ico("layers")}</a>
    ${cap ? `<p class="cap">${esc(cap)}</p>` : ""}
    <div class="acts">
      <button class="act ${liked ? "liked" : ""}" data-like>${ico("heart")}<span>${kfmt(p.likeCount || 0)}</span></button>
      <button class="act" data-comment>${ico("chat")}<span>${kfmt(p.commentCount || 0)}</span></button>
      <button class="act" data-share>${ico("send")}</button>
      <span class="grow"></span>
      <button class="act ${saved ? "saved" : ""}" data-save>${ico("bookmark")}</button>
    </div></article>`;
}

async function toggleLike(p) {
  const uid = S.user.uid, liked = arr(p.likes).includes(uid);
  await updateDoc(doc(db, "posts", p.id), { likes: liked ? arrayRemove(uid) : arrayUnion(uid), likeCount: increment(liked ? -1 : 1) });
  if (!liked) notify(p.authorId, { type: "like", storyId: p.storyId || "", storyTitle: p.storyTitle || "", chapter: p.chapter || 1, thumb: p.images?.[0] || "", kind: p.type });
}
async function toggleSave(p, btn) {
  const ref = doc(db, "users", S.user.uid, "saved", p.id);
  if (S.saved.has(p.id)) { S.saved.delete(p.id); btn.classList.remove("saved"); await deleteDoc(ref); toast("Removed from saved"); }
  else { S.saved.add(p.id); btn.classList.add("saved"); await setDoc(ref, { at: serverTimestamp() }); toast("Saved"); }
}
function postMenu(p) {
  const mine = p.authorId === S.user.uid;
  const sh = openSheet(`<div class="menu">
    <button data-a="story">${ico("layers")}Open story</button>
    <button data-a="share">${ico("share")}Share</button>
    ${mine ? `<button data-a="del" class="danger">${ico("trash")}Delete post</button>` : `<button data-a="msg">${ico("chat")}Message @${esc(p.authorUsername)}</button>`}
  </div>`);
  sh.onclick = async e => {
    const a = e.target.closest("[data-a]")?.dataset.a; if (!a) return;
    if (a === "story") { closeSheet(); go("story/" + p.storyId); }
    if (a === "share") { closeSheet(); share("story/" + p.storyId, p.storyTitle); }
    if (a === "msg") { closeSheet(); go("chat/" + p.authorId); }
    if (a === "del") { closeSheet(); try { await deleteDoc(doc(db, "posts", p.id)); toast("Post deleted"); } catch { toast("Couldn't delete", "err"); } }
  };
}

/* ----- comments (works for posts and stories) ----- */
const composerHTML = ph => `<form class="cbar" autocomplete="off">${avatar(S.profile, 34)}<input class="cinput" placeholder="${esc(ph)}" maxlength="280"><button class="sendbtn" aria-label="Send">${ico("send")}</button></form>`;
function bindComposer(root, pathArr, ctx) {
  const form = $(".cbar", root), input = $(".cinput", root);
  form.onsubmit = async e => {
    e.preventDefault();
    const text = input.value.trim(); if (!text) return;
    input.value = "";
    try { await sendComment(pathArr, text, ctx); } catch { toast("Couldn't send", "err"); }
  };
}
async function sendComment(pathArr, text, ctx) {
  const p = S.profile;
  await addDoc(collection(db, ...pathArr, "comments"), { authorId: S.user.uid, authorName: p.name, authorUsername: p.username, authorPhoto: p.photoURL || "", text, likes: [], createdAt: serverTimestamp() });
  updateDoc(doc(db, ...pathArr), { commentCount: increment(1) }).catch(() => {});
  notify(ctx.ownerId, { type: "comment", text: text.slice(0, 80), storyId: ctx.storyId || "", storyTitle: ctx.storyTitle || "", thumb: ctx.thumb || "" });
}
function mountComments(box, pathArr, onCount) {
  const q = query(collection(db, ...pathArr, "comments"), orderBy("createdAt", "asc"), limit(100));
  const cmtHTML = c => `<div class="cmt" data-id="${c.id}"><a href="#/profile/${c.authorId}">${avatar({ name: c.authorName, photoURL: c.authorPhoto }, 36)}</a>
      <div class="cbody"><div><b>${esc(c.authorUsername)}</b> <i class="mono">${ago(c.createdAt)}</i></div><p>${esc(c.text)}</p></div>
      <button class="act ${arr(c.likes).includes(S.user.uid) ? "liked" : ""}" data-cl="${c.id}">${ico("heart")}</button></div>`;
  const un = onSnapshot(q, snap => {
    const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    onCount?.(list.length);
    if (!list.length) { box.innerHTML = `<p class="muted center empty-c">No comments yet. Be the first.</p>`; return; }
    box.querySelector(".empty-c")?.remove();
    const have = new Map([...box.querySelectorAll(".cmt")].map(e => [e.dataset.id, e]));
    const keep = new Set(list.map(c => c.id));
    have.forEach((el, id) => { if (!keep.has(id)) el.remove(); });
    let added = false;
    list.forEach((c, i) => {
      let el = have.get(c.id);
      if (!el) { const t = document.createElement("template"); t.innerHTML = cmtHTML(c).trim(); el = t.content.firstElementChild; added = true; }
      else {
        const tm = el.querySelector(".cbody .mono"); if (tm) tm.textContent = ago(c.createdAt);
        el.querySelector("[data-cl]")?.classList.toggle("liked", arr(c.likes).includes(S.user.uid));
      }
      if (box.children[i] !== el) box.insertBefore(el, box.children[i] || null);
    });
    if (added && have.size) box.scrollTop = box.scrollHeight;
  }, () => {});
  box.onclick = async e => {
    const b = e.target.closest("[data-cl]"); if (!b) return;
    const liked = b.classList.contains("liked"); b.classList.toggle("liked");
    updateDoc(doc(db, ...pathArr, "comments", b.dataset.cl), { likes: liked ? arrayRemove(S.user.uid) : arrayUnion(S.user.uid) }).catch(() => {});
  };
  return un;
}
function openComments(pathArr, ctx) {
  const sh = openSheet(`<h3 class="sheet-title">Comments</h3><div class="cmts" id="shCmts"></div>${composerHTML("say something kind…")}`);
  S.sheetUnsub = mountComments($("#shCmts", sh), pathArr);
  bindComposer(sh, pathArr, ctx);
}

/* =========================================================
   VIEWS
   ========================================================= */

/* ----- Welcome ----- */
views.welcome = () => {
  view.innerHTML = `<section class="page welcome">
    ${CONFIGURED ? "" : `<div class="notice">Add your Firebase &amp; Cloudinary keys at the top of app.js to go live.</div>`}
    <div class="collage">
      <figure class="pola a" style="--i:0;--r:-6deg"><div class="ph ph1"></div><span class="note">no filter lol</span></figure>
      <figure class="pola b" style="--i:1;--r:5deg"><div class="ph ph2"></div><span class="chtag mono">CH. 01 · 2:47 AM</span></figure>
      <figure class="pola c" style="--i:2;--r:-3deg"><div class="ph ph3"></div></figure>
      <figure class="pola d" style="--i:3;--r:6deg"><div class="ph ph4"></div></figure>
    </div>
    <div class="wel-copy">
      <div class="logo rise" style="--i:4">my<b>keep</b></div>
      <h2 class="rise" style="--i:5">Your life, still <span class="hl">unfolding.</span></h2>
      <p class="rise" style="--i:6">Life doesn't follow a script. Neither should you. Post the unfinished stories, random thoughts and little moments.</p>
      <a class="btn rise" style="--i:7" href="#/signup">Start your story</a>
      <a class="link rise" style="--i:8" href="#/login">I already have an account</a>
    </div></section>`;
};

/* ----- Login ----- */
views.login = () => {
  view.innerHTML = `<section class="page form">
    <header class="bar">${backBtn("welcome")}<span class="mono dark">WELCOME BACK</span><span class="sp"></span></header>
    <div class="pad">
      <p class="mono rise">CHAPTER ??</p>
      <h1 class="title rise" style="--i:1">Pick up where you left off.</h1>
      <form id="lf" class="stack rise" style="--i:2" autocomplete="on">
        <label class="lbl mono">EMAIL</label><input class="field" id="em" type="email" placeholder="you@email.com" autocomplete="email" required>
        <label class="lbl mono">PASSWORD</label><input class="field" id="pw" type="password" placeholder="••••••••" autocomplete="current-password" required>
        <button type="button" class="link left" id="forgot">Forgot password?</button>
        <p class="err" id="er"></p>
        <button class="btn" id="go">Open my keep</button>
      </form>
    </div></section>`;
  const er = $("#er");
  $("#lf").onsubmit = async e => {
    e.preventDefault(); er.textContent = "";
    const b = $("#go"); b.disabled = true; b.classList.add("loading");
    try { await signInWithEmailAndPassword(auth, $("#em").value.trim(), $("#pw").value); }
    catch (x) { er.textContent = authMsg(x); b.disabled = false; b.classList.remove("loading"); }
  };
  $("#forgot").onclick = async () => {
    const em = $("#em").value.trim(); if (!em) return (er.textContent = "Type your email first.");
    try { await sendPasswordResetEmail(auth, em); toast("Reset link sent — check your inbox"); } catch (x) { er.textContent = authMsg(x); }
  };
};

/* ----- Signup (2 steps) ----- */
views.signup = () => {
  const st = { step: 1, name: "", username: "", status: "new city", okUser: false };
  view.innerHTML = `<section class="page form"><div id="su"></div></section>`;
  const box = $("#su");
  const paint = () => {
    if (st.step === 1) {
      box.innerHTML = `<div class="stepwrap">
        <header class="bar">${backBtn("welcome")}<span class="mono dark">STEP 1 OF 2</span><span class="sp"></span></header>
        <div class="pad">
          <p class="mono rise">CHAPTER 01</p>
          <h1 class="title rise" style="--i:1">Who are you this week?</h1>
          <p class="sub rise" style="--i:2">No bio essays. Just a name and what's going on.</p>
          <label class="lbl mono">NAME</label>
          <input class="field" id="nm" placeholder="Maya K" maxlength="30" value="${esc(st.name)}">
          <p class="hint">What your friends actually call you.</p>
          <label class="lbl mono">USERNAME</label>
          <input class="field" id="un" placeholder="@maya.k" maxlength="20" value="${esc(st.username)}" autocapitalize="none" autocomplete="off">
          <p class="hint" id="unh">3–20 letters, numbers, . or _</p>
          <h3 class="q">What's unfolding right now?</h3>
          <div class="chips wrap" id="tg">${TAGS.map(t => `<button type="button" class="chip ${st.status === t ? "on" : ""}" data-t="${t}">${t}</button>`).join("")}</div>
          <button class="btn bottom" id="nx">Start chapter one</button>
        </div></div>`;
      const un = $("#un"), hint = $("#unh");
      let timer;
      const check = () => {
        const v = un.value.trim().toLowerCase().replace(/^@/, ""); st.username = v; st.okUser = false;
        hint.className = "hint";
        if (!v) { hint.textContent = "3–20 letters, numbers, . or _"; return; }
        if (!/^[a-z0-9._]{3,20}$/.test(v)) { hint.textContent = "3–20 letters, numbers, . or _"; hint.classList.add("bad"); return; }
        hint.textContent = "Checking…";
        clearTimeout(timer);
        timer = setTimeout(async () => {
          try {
            const s = await getDoc(doc(db, "usernames", v));
            if (st.username !== v) return;
            if (s.exists()) { hint.textContent = "Taken. Try another."; hint.classList.add("bad"); }
            else { hint.textContent = "Nice. That one's free."; hint.classList.add("good"); st.okUser = true; }
          } catch { hint.textContent = "Couldn't check right now — we'll verify on signup."; st.okUser = true; }
        }, 400);
      };
      un.oninput = check; if (st.username) check();
      $("#nm").oninput = e => (st.name = e.target.value);
      $("#tg").onclick = e => { const b = e.target.closest("[data-t]"); if (!b) return; st.status = b.dataset.t; $$("#tg .chip").forEach(c => c.classList.toggle("on", c === b)); };
      $("#nx").onclick = () => {
        st.name = $("#nm").value.trim();
        if (!st.name) return toast("Add your name first", "err");
        if (!/^[a-z0-9._]{3,20}$/.test(st.username)) return toast("Pick a valid username", "err");
        if (!st.okUser) return toast("Wait for the username check", "err");
        st.step = 2; paint();
      };
    } else {
      box.innerHTML = `<div class="stepwrap">
        <header class="bar"><button class="round" id="bk" aria-label="Back">${ico("back")}</button><span class="mono dark">STEP 2 OF 2</span><span class="sp"></span></header>
        <div class="pad">
          <p class="mono rise">CHAPTER 02</p>
          <h1 class="title rise" style="--i:1">Lock your keep.</h1>
          <p class="sub rise" style="--i:2">An email and a password. That's the whole plot twist.</p>
          <form id="sf" class="stack" autocomplete="on">
            <label class="lbl mono">EMAIL</label><input class="field" id="em" type="email" placeholder="you@email.com" autocomplete="email" required>
            <label class="lbl mono">PASSWORD</label><input class="field" id="pw" type="password" placeholder="at least 6 characters" autocomplete="new-password" minlength="6" required>
            <p class="err" id="er"></p>
            <p class="tiny mono">BY CONTINUING YOU AGREE TO THE TERMS</p>
            <button class="btn" id="go">Create my keep</button>
          </form>
        </div></div>`;
      $("#bk").onclick = () => { st.step = 1; paint(); };
      $("#sf").onsubmit = async e => {
        e.preventDefault(); const er = $("#er"); er.textContent = "";
        const b = $("#go"); b.disabled = true; b.classList.add("loading");
        let cred;
        try {
          cred = await createUserWithEmailAndPassword(auth, $("#em").value.trim(), $("#pw").value);
          const bt = writeBatch(db);
          bt.set(doc(db, "usernames", st.username), { uid: cred.user.uid });
          bt.set(doc(db, "users", cred.user.uid), { name: st.name, username: st.username, status: st.status, bio: "", photoURL: "", coverURL: "", createdAt: serverTimestamp() });
          await bt.commit();
          toast("Chapter one has begun ✨");
        } catch (x) {
          if (cred) { try { await cred.user.delete(); } catch {} }
          er.textContent = x.code ? authMsg(x) : "That username was just taken. Go back and pick another.";
          b.disabled = false; b.classList.remove("loading");
        }
      };
    }
  };
  paint();
};

/* ----- Home ----- */
views.home = () => {
  const tok = navToken;
  view.innerHTML = `<section class="page">
    <header class="topbar"><div class="logo">my<b>keep</b></div>
      <div class="acts"><a class="round" href="#/explore" aria-label="Search">${ico("search")}</a>
      <a class="round" href="#/messages" aria-label="Messages">${ico("chat")}<i class="dot" id="chatDot" hidden></i></a></div></header>
    <div class="story-row" id="storyRow"></div>
    <div class="chips" id="homeChips">${[["all", "everything"], ["unfolding", "unfolding"], ["dump", "photo dumps"], ["thought", "thoughts"]].map(([k, l]) => `<button class="chip ${S.homeFilter === k ? "on" : ""}" data-f="${k}">${l}</button>`).join("")}</div>
    <div id="feed">${skeletonPosts()}</div></section>`;
  let posts = [], rendered = false;

  let storyKey = "";
  const renderStories = () => {
    const seen = new Map();
    posts.forEach(p => { if (p.authorId !== S.user.uid && !seen.has(p.authorId)) seen.set(p.authorId, p); });
    const key = [...seen.keys()].slice(0, 12).join(",") + "|" + (S.profile?.photoURL || "");
    if (key === storyKey) return;          // nothing changed → don't touch the DOM
    storyKey = key;
    $("#storyRow").innerHTML = `<a class="srow-item rise" href="#/new"><span class="sring mine"><span class="plusbadge">${ico("plus")}</span>${avatar(S.profile, 62)}</span><span class="mono">YOUR STORY</span></a>` +
      [...seen.values()].slice(0, 12).map((p, i) => `<a class="srow-item rise" style="--i:${i + 1}" href="#/profile/${p.authorId}"><span class="sring">${avatar({ name: p.authorName, photoURL: p.authorPhoto }, 62)}</span><span class="mono">${esc(p.authorUsername).slice(0, 9)}</span></a>`).join("");
  };
  const mkPost = (p, i) => { const t = document.createElement("template"); t.innerHTML = postCard(p, i, true).trim(); return t.content.firstElementChild; };
  const patchPost = (el, p) => {            // update only what changed
    const lk = $("[data-like]", el);
    lk.classList.toggle("liked", arr(p.likes).includes(S.user.uid));
    setCount($("span", lk), p.likeCount || 0);
    setCount($("[data-comment] span", el), p.commentCount || 0);
    $("[data-save]", el)?.classList.toggle("saved", S.saved.has(p.id));
    const sl = $(".slabel", el); if (sl) sl.textContent = S.stories[p.storyId]?.status === "finished" ? "FINISHED" : "STILL UNFOLDING";
    const ag = $(".who i", el); if (ag) ag.textContent = `@${p.authorUsername} · ${ago(p.createdAt)}`;
  };
  const renderFeed = (rebuild = false) => {
    const feed = $("#feed"), f = S.homeFilter;
    const list = posts.filter(p => f === "all" ? true : f === "dump" ? p.type === "dump" : f === "thought" ? p.type === "thought" : S.stories[p.storyId]?.status !== "finished");
    if (!list.length) {
      feed.innerHTML = emptyState("🌱", "Nothing unfolding yet", f === "all" ? "Be the first to start a story." : "Nothing in this view yet.", `<a class="btn small" href="#/new">Start a story</a>`);
      rendered = true; return;
    }
    const stagger = rebuild || !rendered;
    if (rebuild || feed.querySelector(".sk-post, .empty")) feed.innerHTML = "";
    const have = new Map([...feed.children].filter(e => e.dataset?.id).map(e => [e.dataset.id, e]));
    const keep = new Set(list.map(p => p.id));
    have.forEach((el, id) => { if (!keep.has(id)) el.remove(); });
    list.forEach((p, i) => {
      let el = have.get(p.id);
      if (!el) el = mkPost(p, stagger ? i : 0); else patchPost(el, p);
      if (feed.children[i] !== el) feed.insertBefore(el, feed.children[i] || null);
    });
    rendered = true;
  };
  sub(onSnapshot(query(collection(db, "stories"), orderBy("createdAt", "desc"), limit(60)), s => {
    S.stories = Object.fromEntries(s.docs.map(d => [d.id, { id: d.id, ...d.data() }]));
    if (posts.length) renderFeed();
  }, () => {}));
  sub(onSnapshot(query(collection(db, "posts"), orderBy("createdAt", "desc"), limit(40)), s => {
    if (tok !== navToken) return;
    posts = s.docs.map(d => ({ id: d.id, ...d.data() }));
    renderStories(); renderFeed();
  }, e => { $("#feed").innerHTML = emptyState("⚠️", "Couldn't load the feed", CONFIGURED ? "Check your Firestore rules." : "Add your Firebase keys in app.js."); console.warn(e); }));

  $("#homeChips").onclick = e => {
    const b = e.target.closest("[data-f]"); if (!b) return;
    S.homeFilter = b.dataset.f; $$("#homeChips .chip").forEach(c => c.classList.toggle("on", c === b));
    renderFeed(true);
  };
  $("#feed").onclick = async e => {
    const card = e.target.closest(".post"); if (!card) return;
    const p = posts.find(x => x.id === card.dataset.id); if (!p) return;
    if (e.target.closest("[data-like]")) { const b = e.target.closest("[data-like]"); b.classList.toggle("liked"); try { await toggleLike(p); } catch { toast("Couldn't like", "err"); } }
    else if (e.target.closest("[data-comment]")) openComments(["posts", p.id], { ownerId: p.authorId, storyId: p.storyId, storyTitle: p.storyTitle, thumb: p.images?.[0] });
    else if (e.target.closest("[data-share]")) share("story/" + p.storyId, p.storyTitle);
    else if (e.target.closest("[data-save]")) toggleSave(p, e.target.closest("[data-save]"));
    else if (e.target.closest("[data-menu]")) postMenu(p);
  };
};

/* ----- Explore ----- */
views.explore = async () => {
  const tok = navToken;
  let tag = "all", qtext = "";
  view.innerHTML = `<section class="page">
    <h1 class="title pad-x rise">Explore</h1>
    <label class="search rise" style="--i:1">${ico("search")}<input id="q" placeholder="search people, stories, moods" autocomplete="off"></label>
    <div class="chips" id="tags"><button class="chip on" data-t="all">all</button>${TAGS.map(t => `<button class="chip" data-t="${t}">${t}</button>`).join("")}</div>
    <div id="exBody"><div class="sk" style="height:220px;margin:16px;"></div></div></section>`;
  let stories = [], posts = [], users = [];
  try {
    const [a, b, c] = await Promise.all([
      getDocs(query(collection(db, "stories"), orderBy("createdAt", "desc"), limit(40))),
      getDocs(query(collection(db, "posts"), orderBy("createdAt", "desc"), limit(60))),
      getDocs(query(collection(db, "users"), limit(40)))
    ]);
    stories = a.docs.map(d => ({ id: d.id, ...d.data() })); posts = b.docs.map(d => ({ id: d.id, ...d.data() })); users = c.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) { console.warn(e); }
  if (tok !== navToken) return;

  const storyCard = (s, i) => `<a class="scard rise" style="--i:${i};${s.cover ? "" : "background:" + grad(s.title)}" href="#/story/${s.id}">${s.cover ? `<img src="${esc(cl(s.cover, 500))}" alt="" loading="lazy">` : ""}<span class="shade"></span>${avatar({ name: s.ownerName, photoURL: s.ownerPhoto }, 30, true)}<span class="cw mono">CH. ${pad(s.chapterCount)}</span><b>${esc(s.title)}</b></a>`;
  const render = () => {
    const q = qtext.trim().toLowerCase(), box = $("#exBody");
    if (q) {
      const pe = users.filter(u => (u.name + " " + u.username).toLowerCase().includes(q));
      const st = stories.filter(s => (s.title + " " + s.ownerName + " " + (s.tag || "")).toLowerCase().includes(q));
      box.innerHTML = (pe.length ? `<h3 class="sec">People</h3>` + pe.map(u => `<a class="row" href="#/profile/${u.id}">${avatar(u, 46, true)}<span><b>${esc(u.name)}</b><i class="mono">@${esc(u.username)} · ${esc((u.status || "").toUpperCase())}</i></span></a>`).join("") : "")
        + (st.length ? `<h3 class="sec">Stories</h3>` + st.map(s => `<a class="row" href="#/story/${s.id}">${avatar({ name: s.ownerName, photoURL: s.ownerPhoto }, 46)}<span><b>${esc(s.title)}</b><i class="mono">BY @${esc(s.ownerUsername)} · ${s.chapterCount || 1} CH.</i></span></a>`).join("") : "")
        || emptyState("🔍", "No matches", "Try another mood or name.");
      if (!pe.length && !st.length) box.innerHTML = emptyState("🔍", "No matches", "Try another mood or name.");
      return;
    }
    const live = stories.filter(s => s.status !== "finished" && (tag === "all" || s.tag === tag));
    const sMap = Object.fromEntries(stories.map(s => [s.id, s]));
    const trend = posts.filter(p => (arr(p.images).length || p.type === "thought") && (tag === "all" || sMap[p.storyId]?.tag === tag)).sort((a, b) => (b.likeCount || 0) - (a.likeCount || 0));
    box.innerHTML = `<div class="sechead"><h3 class="sec">Unfolding right now</h3><span class="mono">${live.length} ${live.length === 1 ? "STORY" : "STORIES"}</span></div>
      ${live.length ? `<div class="hscroll">${live.map(storyCard).join("")}</div>` : `<p class="muted pad-x">Nothing unfolding here yet.</p>`}
      <h3 class="sec">Trending chapters</h3>
      ${trend.length ? `<div class="masonry">${trend.map((p, i) => `<a class="tile rise" style="--i:${i % 8}" href="#/story/${p.storyId}">${p.type === "thought" ? `<div class="tile-t"><p>${esc(p.text)}</p></div>` : `<img src="${esc(cl(p.images[0], 500))}" alt="" loading="lazy">`}<span class="tl mono">CH. ${pad(p.chapter)} · ${esc((p.title || p.storyTitle || "").slice(0, 16))}</span></a>`).join("")}</div>` : `<p class="muted pad-x">No chapters yet.</p>`}`;
  };
  $("#q").oninput = e => { qtext = e.target.value; render(); };
  $("#tags").onclick = e => { const b = e.target.closest("[data-t]"); if (!b) return; tag = b.dataset.t; $$("#tags .chip").forEach(c => c.classList.toggle("on", c === b)); render(); };
  render();
};

/* ----- New post ----- */
views.new = async () => {
  const tok = navToken;
  const np = { mode: "fresh", story: null, type: "photo", files: [], text: "", title: "", storyTitle: "" };
  let draft = null; try { draft = JSON.parse(localStorage.getItem("mk-draft") || "null"); } catch {}
  if (draft) Object.assign(np, { type: draft.type || "photo", text: draft.text || "", title: draft.title || "", storyTitle: draft.storyTitle || "" });
  let mine = [];
  try {
    const sn = await getDocs(query(collection(db, "stories"), where("ownerId", "==", S.user.uid)));
    mine = sn.docs.map(d => ({ id: d.id, ...d.data() })).filter(s => s.status !== "finished").sort((a, b) => ms(b.updatedAt || b.createdAt) - ms(a.updatedAt || a.createdAt));
  } catch {}
  if (tok !== navToken) return;
  if (mine.length) { np.mode = "chapter"; np.story = mine[0]; }

  view.innerHTML = `<section class="page newpost">
    <header class="bar"><button class="round" id="npClose" aria-label="Close">${ico("x")}</button><span class="mono dark">NEW POST</span><button class="textbtn" id="npDraft">Drafts</button></header>
    <div class="pad">
      <h1 class="title rise">What's unfolding?</h1>
      <p class="mono rise" style="--i:1">WHERE DOES THIS GO?</p>
      <div class="where rise" style="--i:2" id="where"></div>
      <input class="field" id="npStory" placeholder="Name this story" maxlength="48" hidden>
      <div class="pills rise" style="--i:3" id="typePills"></div>
      <div id="media"></div>
      <input class="field" id="npTitle" placeholder="Chapter title (optional)" maxlength="60">
      <div class="tbox"><textarea id="npText" maxlength="280" rows="3" placeholder="say it badly. say it anyway..."></textarea><span class="mono" id="npCount">0/280</span></div>
      <button class="btn" id="npPost">Post it anyway</button>
    </div>
    <input type="file" id="npFile" accept="image/*" hidden></section>`;

  const fileIn = $("#npFile");
  const renderWhere = () => {
    const next = np.story ? (np.story.chapterCount || 0) + 1 : 1;
    $("#where").innerHTML = `<button class="wcard ${np.mode === "chapter" ? "on" : ""} ${mine.length ? "" : "dim"}" data-w="chapter">${ico("layers")}<span class="mono">ADD A CHAPTER</span><b>${np.story ? esc(np.story.title) : "No story yet"}</b><small>${np.story ? "Next up: Ch. " + pad(next) : "Start one first"}</small></button>
      <button class="wcard ${np.mode === "fresh" ? "on" : ""}" data-w="fresh">${ico("plus")}<span class="mono">START FRESH</span><b>A new story</b><small>Ch. 01 of something</small></button>`;
    $("#npStory").hidden = np.mode !== "fresh";
  };
  const renderPills = () => {
    $("#typePills").innerHTML = [["photo", "camera", "Photo"], ["dump", "image", "Dump"], ["thought", "type", "Thought"]].map(([k, i, l]) => `<button class="pill ${np.type === k ? "on" : ""}" data-p="${k}">${ico(i)}${l}</button>`).join("");
  };
  const renderMedia = () => {
    const box = $("#media");
    if (np.type === "thought") { box.innerHTML = ""; return; }
    fileIn.multiple = np.type === "dump";
    if (np.type === "photo") {
      box.innerHTML = np.files[0] ? `<div class="pv"><img src="${URL.createObjectURL(np.files[0])}" alt=""><button class="rm" data-rm="0" aria-label="Remove">${ico("x")}</button></div>`
        : `<button class="drop" id="pick">${ico("camera")}<span>Choose a photo</span></button>`;
    } else {
      box.innerHTML = `<div class="grid4">${np.files.map((f, i) => `<div class="gt pop"><img src="${URL.createObjectURL(f)}" alt=""><span class="num">${i + 1}</span><button class="rm" data-rm="${i}" aria-label="Remove">${ico("x")}</button></div>`).join("")}${np.files.length < 9 ? `<button class="gt add" id="pick">${ico("plus")}</button>` : ""}</div>`;
    }
  };
  renderWhere(); renderPills(); renderMedia();
  $("#npText").value = np.text; $("#npTitle").value = np.title; $("#npStory").value = np.storyTitle;
  $("#npCount").textContent = np.text.length + "/280";

  $("#where").onclick = e => {
    const b = e.target.closest("[data-w]"); if (!b) return;
    if (b.dataset.w === "fresh") { np.mode = "fresh"; renderWhere(); return; }
    if (!mine.length) return toast("Start your first story first");
    if (np.mode === "chapter" && mine.length > 1) {
      const sh = openSheet(`<h3 class="sheet-title">Add to which story?</h3><div class="menu">${mine.map(s => `<button data-s="${s.id}">${ico("layers")}${esc(s.title)}<small class="mono">CH. ${pad((s.chapterCount || 0) + 1)} NEXT</small></button>`).join("")}</div>`);
      sh.onclick = ev => { const x = ev.target.closest("[data-s]"); if (!x) return; np.story = mine.find(s => s.id === x.dataset.s); closeSheet(); renderWhere(); };
    }
    np.mode = "chapter"; renderWhere();
  };
  $("#typePills").onclick = e => { const b = e.target.closest("[data-p]"); if (!b) return; if (np.type !== b.dataset.p) { np.type = b.dataset.p; np.files = []; renderPills(); renderMedia(); } };
  $("#media").onclick = e => {
    if (e.target.closest("#pick")) fileIn.click();
    const rm = e.target.closest("[data-rm]"); if (rm) { np.files.splice(+rm.dataset.rm, 1); renderMedia(); }
  };
  fileIn.onchange = () => {
    const add = [...fileIn.files].filter(f => f.type.startsWith("image/"));
    np.files = np.type === "photo" ? add.slice(0, 1) : [...np.files, ...add].slice(0, 9);
    fileIn.value = ""; renderMedia();
  };
  $("#npText").oninput = e => { np.text = e.target.value; $("#npCount").textContent = np.text.length + "/280"; };
  $("#npTitle").oninput = e => (np.title = e.target.value);
  $("#npStory").oninput = e => (np.storyTitle = e.target.value);
  $("#npClose").onclick = () => history.length > 1 ? history.back() : go("");
  $("#npDraft").onclick = () => { localStorage.setItem("mk-draft", JSON.stringify({ type: np.type, text: np.text, title: np.title, storyTitle: np.storyTitle })); toast("Draft saved"); };
  if (draft) toast("Draft restored");

  $("#npPost").onclick = async () => {
    const btn = $("#npPost"), text = np.text.trim();
    if (np.mode === "fresh" && !np.storyTitle.trim()) return toast("Name your story first", "err");
    if (np.type === "thought" && !text) return toast("Say something first", "err");
    if (np.type !== "thought" && !np.files.length) return toast("Add at least one photo", "err");
    btn.disabled = true; btn.classList.add("loading"); btn.textContent = "Posting…";
    try {
      const images = [];
      for (let i = 0; i < np.files.length; i++) { btn.textContent = `Uploading ${i + 1}/${np.files.length}…`; images.push(await upload(np.files[i])); }
      btn.textContent = "Posting…";
      const p = S.profile, uid = S.user.uid;
      let storyId, chapter, storyTitle;
      if (np.mode === "fresh") {
        const ref = doc(collection(db, "stories")); storyId = ref.id; chapter = 1; storyTitle = np.storyTitle.trim();
        await setDoc(ref, { ownerId: uid, ownerName: p.name, ownerUsername: p.username, ownerPhoto: p.photoURL || "", title: storyTitle, tag: p.status || "", status: "unfolding", chapterCount: 1, followersCount: 0, commentCount: 0, cover: images[0] || "", createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
      } else {
        storyId = np.story.id; chapter = (np.story.chapterCount || 0) + 1; storyTitle = np.story.title;
        await updateDoc(doc(db, "stories", storyId), { chapterCount: increment(1), updatedAt: serverTimestamp(), ...(images[0] ? { cover: images[0] } : {}) });
      }
      await addDoc(collection(db, "posts"), {
        authorId: uid, authorName: p.name, authorUsername: p.username, authorPhoto: p.photoURL || "",
        type: np.type, text, title: np.title.trim() || (np.type === "thought" ? "" : text.slice(0, 40)), images,
        storyId, storyTitle, chapter, likes: [], likeCount: 0, commentCount: 0, createdAt: serverTimestamp()
      });
      localStorage.removeItem("mk-draft");
      if (np.mode === "chapter") {
        getDocs(collection(db, "stories", storyId, "followers")).then(fs => fs.docs.slice(0, 50).forEach(f => notify(f.id, { type: "chapter", storyId, storyTitle, chapter, thumb: images[0] || "" }))).catch(() => {});
      }
      toast("Posted — chapter " + pad(chapter) + " is live ✨");
      go("story/" + storyId);
    } catch (e) {
      toast(e.message || "Couldn't post", "err");
      btn.disabled = false; btn.classList.remove("loading"); btn.textContent = "Post it anyway";
    }
  };
};

/* ----- Story ----- */
views.story = r => {
  const id = r.arg;
  let story = null, chapters = [], following = false, painted = false, lS = false, lC = false, lF = false;
  const rz = () => (painted ? "" : "rise");
  view.innerHTML = `<section class="page story">
    <header class="bar">${backBtn()}<span class="mono dark">STORY</span><button class="round" id="stMenu" aria-label="More">${ico("dots")}</button></header>
    <div class="story-main" id="stBody"><div class="sk" style="height:300px;margin:16px"></div></div>
    <div class="cwrap"><p class="mono pad-x" id="cCount">COMMENTS</p><div class="cmts" id="stCmts"></div></div>
    ${composerHTML("add your two cents…")}</section>`;
  const mine = () => story && story.ownerId === S.user.uid;
  const paint = () => {
    if (!(lS && lC && lF)) return;
    if (!story) { $("#stBody").innerHTML = emptyState("🫥", "Story not found", "It may have been deleted."); return; }
    const sorted = [...chapters].sort((a, b) => (b.chapter || 0) - (a.chapter || 0));
    const cover = sorted.find(c => c.images?.length);
    const fin = story.status === "finished";
    $("#stBody").innerHTML = `<div class="pad-x">
      <span class="sticker tilt ${rz()}">${fin ? "Finished" : "Still unfolding"}</span>
      <h1 class="stitle ${rz()}" style="--i:1">${esc(story.title)}</h1>
      <a class="authrow ${rz()}" style="--i:2" href="#/profile/${story.ownerId}">${avatar({ name: story.ownerName, photoURL: story.ownerPhoto }, 40, true)}<span><b>${esc(story.ownerUsername)}</b><i class="mono">STARTED ${agoLong(story.createdAt)} · ${story.chapterCount || sorted.length} CHAPTERS</i></span></a>
      <div class="btnrow ${rz()}" style="--i:3">
        ${mine() ? `<a class="btn small" href="#/new">${ico("plus")} Add chapter</a>` : `<button class="btn small ${following ? "done" : ""}" id="fa">${following ? ico("check") + " Following along" : ico("plus") + " Follow along"}</button>`}
        <button class="btn small ghost" id="shr">Share</button>
      </div></div>
      ${cover ? `<div class="hero-img ${rz()}" style="--i:4"><img src="${esc(cl(cover.images[0], 900))}" alt=""><span class="chtag mono">CH. ${pad(cover.chapter)} · ${cover === sorted[0] ? "NOW" : agoLong(cover.createdAt)}</span></div>` : ""}
      <div class="timeline pad-x">${sorted.map((c, i) => `<button class="tl-item ${rz()}" style="--i:${i + 5}" data-c="${c.id}"><span class="node ${i === 0 ? "now" : ""}"></span><span class="mono">CH. ${pad(c.chapter)} · ${i === 0 ? "NOW" : agoLong(c.createdAt)}</span><b>${esc(c.title || c.text?.slice(0, 40) || "Untitled chapter")}</b>${c.text && c.type !== "thought" ? `<small>${esc(c.text.slice(0, 90))}</small>` : c.type === "thought" ? `<small>${esc(c.text.slice(0, 90))}</small>` : ""}</button>`).join("")}</div>`;
    const fa = $("#fa"); if (fa) fa.onclick = toggleFollow;
    $("#shr").onclick = () => share("story/" + id, story.title);
    painted = true;
  };
  async function toggleFollow() {
    const ref = doc(db, "stories", id, "followers", S.user.uid);
    try {
      if (following) { await deleteDoc(ref); updateDoc(doc(db, "stories", id), { followersCount: increment(-1) }).catch(() => {}); }
      else {
        await setDoc(ref, { at: serverTimestamp() }); updateDoc(doc(db, "stories", id), { followersCount: increment(1) }).catch(() => {});
        notify(story.ownerId, { type: "along", storyId: id, storyTitle: story.title, thumb: story.cover || "" }); toast("You're following along");
      }
    } catch { toast("Couldn't update", "err"); }
  }
  sub(onSnapshot(doc(db, "stories", id), s => { story = s.exists() ? { id: s.id, ...s.data() } : null; lS = true; paint(); }, () => { story = null; lS = true; paint(); }));
  sub(onSnapshot(query(collection(db, "posts"), where("storyId", "==", id)), s => { chapters = s.docs.map(d => ({ id: d.id, ...d.data() })); lC = true; paint(); }, () => { lC = true; paint(); }));
  sub(onSnapshot(doc(db, "stories", id, "followers", S.user.uid), s => { following = s.exists(); lF = true;
    if (painted) { const fa = $("#fa"); if (fa) { fa.classList.toggle("done", following); fa.innerHTML = following ? ico("check") + " Following along" : ico("plus") + " Follow along"; } }
    else paint();
  }, () => { lF = true; paint(); }));
  sub(mountComments($("#stCmts"), ["stories", id], n => { $("#cCount").textContent = `${n} COMMENT${n === 1 ? "" : "S"}`; }));
  const ctx = () => ({ ownerId: story?.ownerId, storyId: id, storyTitle: story?.title, thumb: story?.cover });
  const form = $(".cbar"), input = $(".cinput");
  form.onsubmit = async e => { e.preventDefault(); const t = input.value.trim(); if (!t || !story) return; input.value = ""; try { await sendComment(["stories", id], t, ctx()); } catch { toast("Couldn't send", "err"); } };
  $("#stBody").onclick = e => {
    const b = e.target.closest("[data-c]"); if (!b) return;
    const c = chapters.find(x => x.id === b.dataset.c); if (!c) return;
    const sh = openSheet(`<span class="mono">CH. ${pad(c.chapter)} · ${agoLong(c.createdAt)}</span><h3 class="sheet-title">${esc(c.title || "Untitled chapter")}</h3>
      ${arr(c.images).map(im => `<img class="vimg" src="${esc(cl(im, 900))}" alt="">`).join("")}
      ${c.text ? `<p class="vtext">${esc(c.text)}</p>` : ""}
      <div class="acts"><button class="act ${arr(c.likes).includes(S.user.uid) ? "liked" : ""}" id="vl">${ico("heart")}<span>${kfmt(c.likeCount)}</span></button><button class="act" id="vc">${ico("chat")}<span>${kfmt(c.commentCount)}</span></button></div>`);
    $("#vl", sh).onclick = e2 => { e2.currentTarget.classList.toggle("liked"); toggleLike(c).catch(() => {}); };
    $("#vc", sh).onclick = () => { closeSheet(); setTimeout(() => openComments(["posts", c.id], { ownerId: c.authorId, storyId: id, storyTitle: story.title, thumb: c.images?.[0] }), 350); };
  };
  $("#stMenu").onclick = () => {
    if (!story) return;
    const own = mine();
    const sh = openSheet(`<div class="menu">
      <button data-a="share">${ico("share")}Share story</button>
      ${own ? `<button data-a="fin">${ico("check")}${story.status === "finished" ? "Mark as still unfolding" : "Mark as finished"}</button><button data-a="del" class="danger">${ico("trash")}Delete story</button>` : `<button data-a="msg">${ico("chat")}Message @${esc(story.ownerUsername)}</button>`}</div>`);
    sh.onclick = async e => {
      const a = e.target.closest("[data-a]")?.dataset.a; if (!a) return; closeSheet();
      if (a === "share") share("story/" + id, story.title);
      if (a === "msg") go("chat/" + story.ownerId);
      if (a === "fin") { await updateDoc(doc(db, "stories", id), { status: story.status === "finished" ? "unfolding" : "finished" }); toast(story.status === "finished" ? "Back to unfolding" : "Story finished 🎬"); }
      if (a === "del") {
        try { const ps = await getDocs(query(collection(db, "posts"), where("storyId", "==", id))); await Promise.all(ps.docs.map(d => deleteDoc(d.ref))); await deleteDoc(doc(db, "stories", id)); toast("Story deleted"); go("profile"); }
        catch { toast("Couldn't delete", "err"); }
      }
    };
  };
};

/* ----- Profile ----- */
views.profile = r => {
  const uid = r.arg || S.user.uid, own = uid === S.user.uid;
  let tab = "unfolding", u = null, stories = [], thoughts = [], followers = [], settled = false;
  const seen = new Set(); const mk = k => { seen.add(k); paint(); };
  view.innerHTML = `<section class="page prof"><div id="pTop"></div><div id="pBody"></div></section>`;
  const paint = () => {
    if (seen.size < 4) return;
    if (!u) { $("#pTop").innerHTML = ""; $("#pBody").innerHTML = notFound("That keeper doesn't exist.").replace('class="page"', 'class="sub-page"'); return; }
    const live = stories.filter(s => s.status !== "finished"), done = stories.filter(s => s.status === "finished");
    const chapters = stories.reduce((a, s) => a + (s.chapterCount || 0), 0);
    const isF = followers.includes(S.user.uid);
    const sCard = (s, i) => `<a class="gtile" style="--i:${i};${s.cover ? "" : "background:" + grad(s.title)}" href="#/story/${s.id}">${s.cover ? `<img src="${esc(cl(s.cover, 500))}" alt="" loading="lazy">` : ""}<span class="shade"></span><span class="cw mono">CH. ${pad(s.chapterCount)}</span><b>${esc(s.title)}</b></a>`;
    $("#pTop").innerHTML = `<div class="hero" style="${u.coverURL ? "" : "background:" + grad(u.name)}">
        ${u.coverURL ? `<img src="${esc(cl(u.coverURL, 900))}" alt="">` : `<span class="bigl">${esc((u.name || "?")[0].toUpperCase())}</span>`}
        <span class="hshade"></span>
        <div class="htop"><button class="round dark" id="hBack" aria-label="Back">${ico("back")}</button><span class="sp"></span><button class="round dark" id="hTheme" aria-label="Theme">${ico("moon")}</button><button class="round dark" id="hMenu" aria-label="More">${ico("dots")}</button></div>
        <span class="sticker tilt hs">${live.length ? live.length + (live.length === 1 ? " story unfolding" : " stories unfolding") : "no stories yet"}</span>
        <h1 class="hname">${esc(u.name)}</h1></div>
      <div class="pinfo">
        <p class="mono">@${esc(u.username)} · ${esc((u.status || "").toUpperCase())}</p>
        <p class="bio">${esc(u.bio || "chronically in the middle of something.")}</p>
        <div class="stats"><div><b>${stories.length}</b><span class="mono">STORIES</span></div><div><b>${chapters}</b><span class="mono">CHAPTERS</span></div><div><b>${kfmt(followers.length)}</b><span class="mono">FOLLOWING ALONG</span></div></div>
        <div class="btnrow">${own ? `<button class="btn small" id="edit">${ico("edit")} Edit profile</button><button class="btn small ghost" id="shp">Share</button>` : `<button class="btn small ${isF ? "done" : ""}" id="fol">${isF ? "Following" : "Follow"}</button><a class="btn small ghost" href="#/chat/${uid}">Message</a>`}</div>
        <div class="ptabs" id="ptabs">${[["unfolding", "Unfolding · " + live.length], ["finished", "Finished · " + done.length], ["thoughts", "Thoughts"]].map(([k, l]) => `<button class="${tab === k ? "on" : ""}" data-pt="${k}">${l}</button>`).join("")}<i class="ind"></i></div>
      </div>`;
    const list = tab === "unfolding" ? live : tab === "finished" ? done : null;
    $("#pBody").innerHTML = `<div class="pgrid">${list ? (list.length ? list.map(sCard).join("") : `<p class="muted center span2">Nothing here yet.</p>`) : (thoughts.length ? thoughts.map(t => `<a class="thought sm span2" href="#/story/${t.storyId}"><span class="tag dark">Random thought</span><p>${esc(t.text)}</p></a>`).join("") : `<p class="muted center span2">No thoughts yet.</p>`)}</div>`;
    const idx = ["unfolding", "finished", "thoughts"].indexOf(tab);
    const tb = $("#ptabs"), btn = tb.children[idx], ind = $(".ind", tb);
    ind.style.width = btn.offsetWidth + "px"; ind.style.transform = `translateX(${btn.offsetLeft}px)`;
    $("#hBack").onclick = () => (history.length > 1 ? history.back() : go(""));
    $("#hTheme").onclick = toggleTheme;
    $("#hMenu").onclick = () => {
      const sh = openSheet(`<div class="menu">${own ? `<button data-a="edit">${ico("edit")}Edit profile</button><button data-a="out" class="danger">${ico("logout")}Log out</button>` : `<button data-a="share">${ico("share")}Share profile</button><button data-a="msg">${ico("chat")}Message</button>`}</div>`);
      sh.onclick = async e => { const a = e.target.closest("[data-a]")?.dataset.a; if (!a) return; closeSheet();
        if (a === "edit") editProfile(); if (a === "share") share("profile/" + uid, u.name); if (a === "msg") go("chat/" + uid);
        if (a === "out") { await signOut(auth); toast("See you soon 👋"); } };
    };
    if (own) { $("#edit").onclick = editProfile; $("#shp").onclick = () => share("profile/" + uid, u.name); }
    else $("#fol").onclick = async () => {
      const me = S.user.uid, b = writeBatch(db), a = doc(db, "users", uid, "followers", me), c = doc(db, "users", me, "following", uid);
      if (isF) { b.delete(a); b.delete(c); } else { b.set(a, { at: serverTimestamp() }); b.set(c, { at: serverTimestamp() }); }
      try { await b.commit(); if (!isF) notify(uid, { type: "follow" }); } catch { toast("Couldn't update", "err"); }
    };
    if (!settled) { settled = true; setTimeout(() => $(".prof")?.classList.add("settled"), 1400); }
  };
  $("#pBody").onclick = null;
  view.onclick = e => { const b = e.target.closest("[data-pt]"); if (b) { tab = b.dataset.pt; paint(); } };
  sub(() => { view.onclick = null; });
  sub(onSnapshot(doc(db, "users", uid), s => { u = s.exists() ? { id: s.id, ...s.data() } : null; mk("u"); }, () => mk("u")));
  sub(onSnapshot(query(collection(db, "stories"), where("ownerId", "==", uid)), s => { stories = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => ms(b.createdAt) - ms(a.createdAt)); mk("s"); }, () => mk("s")));
  sub(onSnapshot(query(collection(db, "posts"), where("authorId", "==", uid)), s => { thoughts = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(p => p.type === "thought").sort((a, b) => ms(b.createdAt) - ms(a.createdAt)); mk("p"); }, () => mk("p")));
  sub(onSnapshot(collection(db, "users", uid, "followers"), s => { followers = s.docs.map(d => d.id); mk("f"); }, () => mk("f")));
};
function toggleTheme() {
  const d = document.documentElement, next = d.dataset.theme === "dark" ? "light" : "dark";
  d.dataset.theme = next; localStorage.setItem("mk-theme", next);
}
document.documentElement.dataset.theme = localStorage.getItem("mk-theme") || "light";

function editProfile() {
  const p = S.profile; let avatarFile = null, coverFile = null, status = p.status || "nothing yet";
  const sh = openSheet(`<h3 class="sheet-title">Edit profile</h3>
    <div class="editpics"><button class="pickbox" id="pa">${avatar(p, 64)}<span>Change photo</span></button><button class="pickbox wide" id="pc">${ico("image")}<span id="pcl">Change cover</span></button></div>
    <input type="file" id="fa" accept="image/*" hidden><input type="file" id="fc" accept="image/*" hidden>
    <label class="lbl mono">NAME</label><input class="field" id="en" maxlength="30" value="${esc(p.name)}">
    <label class="lbl mono">BIO</label><textarea class="field area" id="eb" maxlength="120" rows="2" placeholder="chronically in the middle of something.">${esc(p.bio || "")}</textarea>
    <label class="lbl mono">WHAT'S UNFOLDING</label><div class="chips wrap" id="et">${TAGS.map(t => `<button type="button" class="chip ${status === t ? "on" : ""}" data-t="${t}">${t}</button>`).join("")}</div>
    <button class="btn" id="es" style="margin-top:18px">Save</button>`);
  $("#pa", sh).onclick = () => $("#fa", sh).click(); $("#pc", sh).onclick = () => $("#fc", sh).click();
  $("#fa", sh).onchange = e => { avatarFile = e.target.files[0]; if (avatarFile) $("#pa span", sh).textContent = "Photo ready ✓"; };
  $("#fc", sh).onchange = e => { coverFile = e.target.files[0]; if (coverFile) $("#pcl", sh).textContent = "Cover ready ✓"; };
  $("#et", sh).onclick = e => { const b = e.target.closest("[data-t]"); if (!b) return; status = b.dataset.t; $$("#et .chip", sh).forEach(c => c.classList.toggle("on", c === b)); };
  $("#es", sh).onclick = async e => {
    const b = e.currentTarget; const name = $("#en", sh).value.trim(); if (!name) return toast("Name can't be empty", "err");
    b.disabled = true; b.classList.add("loading");
    try {
      const data = { name, bio: $("#eb", sh).value.trim(), status };
      if (avatarFile) data.photoURL = await upload(avatarFile);
      if (coverFile) data.coverURL = await upload(coverFile);
      await updateDoc(doc(db, "users", S.user.uid), data); closeSheet(); toast("Profile updated");
    } catch (x) { toast(x.message || "Couldn't save", "err"); b.disabled = false; b.classList.remove("loading"); }
  };
}

/* ----- Activity ----- */
views.activity = () => {
  let items = [], filter = "all", first = true;
  view.innerHTML = `<section class="page"><h1 class="title pad-x rise">Activity</h1>
    <div class="chips" id="af">${[["all", "all"], ["chapter", "new chapters"], ["comment", "comments"], ["follow", "follows"]].map(([k, l]) => `<button class="chip ${k === "all" ? "on" : ""}" data-f="${k}">${l}</button>`).join("")}</div>
    <div id="alist"><div class="sk" style="height:70px;margin:12px 20px"></div><div class="sk" style="height:70px;margin:12px 20px"></div></div></section>`;
  const text = a => {
    const n = `<b>${esc(a.fromUsername || a.fromName)}</b>`;
    if (a.type === "chapter") return [`${n} added Ch. ${pad(a.chapter)} to ${esc(a.storyTitle)}`, "NEW CHAPTER"];
    if (a.type === "comment") return [`${n} commented: “${esc(a.text)}”`, "ON " + esc((a.storyTitle || "your post").toUpperCase())];
    if (a.type === "follow") return [`${n} started following you`, "NEW FOLLOWER"];
    if (a.type === "along") return [`${n} is following along with ${esc(a.storyTitle)}`, "STORY FOLLOW"];
    if (a.type === "like") return [`${n} liked your ${a.kind === "thought" ? "random thought" : "chapter"}`, esc((a.storyTitle || "").toUpperCase())];
    return [n, ""];
  };
  const render = () => {
    const match = a => filter === "all" || (filter === "chapter" && a.type === "chapter") || (filter === "comment" && a.type === "comment") || (filter === "follow" && (a.type === "follow" || a.type === "along"));
    const list = items.filter(match);
    if (!list.length) { $("#alist").innerHTML = emptyState("🔔", "All quiet", "When people react to your story, it shows up here."); return; }
    const now = new Date(), groups = { TODAY: [], "THIS WEEK": [], EARLIER: [] };
    list.forEach(a => { const d = toDate(a.createdAt) || now; (d.toDateString() === now.toDateString() ? groups.TODAY : now - d < 6048e5 ? groups["THIS WEEK"] : groups.EARLIER).push(a); });
    let i = 0;
    $("#alist").innerHTML = Object.entries(groups).filter(([, g]) => g.length).map(([k, g]) => `<p class="mono sechd">${k}</p>` + g.map(a => {
      const [t, m] = text(a), href = a.type === "follow" ? "profile/" + a.fromId : a.storyId ? "story/" + a.storyId : "profile/" + a.fromId;
      return `<a class="arow ${first && !a.read ? "unread" : ""} ${first ? "rise" : ""}" style="--i:${i++}" href="#/${href}">${avatar({ name: a.fromName, photoURL: a.fromPhoto }, 46, true)}<span class="atext"><span>${t}</span><i class="mono">${ago(a.createdAt)} · ${m}</i></span>${a.thumb ? `<img class="athumb" src="${esc(cl(a.thumb, 120))}" alt="">` : ""}</a>`;
    }).join("")).join("");
    first = false;
  };
  sub(onSnapshot(query(collection(db, "users", S.user.uid, "activity"), orderBy("createdAt", "desc"), limit(60)), s => {
    items = s.docs.map(d => ({ id: d.id, ref: d.ref, ...d.data() })); render();
    items.filter(a => !a.read).forEach(a => updateDoc(a.ref, { read: true }).catch(() => {}));
  }, () => { $("#alist").innerHTML = emptyState("⚠️", "Couldn't load activity", "Check your Firestore rules."); }));
  $("#af").onclick = e => { const b = e.target.closest("[data-f]"); if (!b) return; filter = b.dataset.f; $$("#af .chip").forEach(c => c.classList.toggle("on", c === b)); render(); };
};

/* ----- Messages ----- */
views.messages = () => {
  const tok = navToken; let chats = [], qtext = "";
  view.innerHTML = `<section class="page"><header class="bar">${backBtn()}<h1 class="mtitle">Messages</h1><a class="round me" href="#/profile" aria-label="Profile">${avatar(S.profile, 34)}</a></header>
    <label class="search rise">${ico("search")}<input id="ms" placeholder="search messages" autocomplete="off"></label>
    <p class="mono sechd pad-x">UNFOLDING NOW</p><div class="story-row" id="mRow"></div>
    <div id="mList"><div class="sk" style="height:64px;margin:12px 20px"></div></div></section>`;
  const render = () => {
    const q = qtext.toLowerCase(), uid = S.user.uid;
    const list = chats.filter(c => c.lastAt || c.lastMessage).sort((a, b) => ms(b.lastAt) - ms(a.lastAt)).filter(c => { const o = c.members.find(m => m !== uid); return !q || (c.memberInfo?.[o]?.name + c.memberInfo?.[o]?.username + c.lastMessage).toLowerCase().includes(q); });
    $("#mList").innerHTML = list.length ? list.map((c, i) => {
      const o = c.members.find(m => m !== uid), info = c.memberInfo?.[o] || {}, un = c.unread?.[uid] || 0;
      return `<a class="mrow rise" style="--i:${i}" href="#/chat/${o}">${avatar(info, 52, un > 0)}<span class="mtext"><b>${esc(info.name || "keeper")}</b><i class="${un ? "strong" : ""}">${c.lastFrom === uid ? "you: " : ""}${esc(c.lastMessage || "")}</i></span><span class="mmeta mono">${ago(c.lastAt)}${un ? `<em>${un}</em>` : ""}</span></a>`;
    }).join("") : emptyState("💌", "No messages yet", "Open someone's profile and say hi.");
  };
  sub(onSnapshot(query(collection(db, "chats"), where("members", "array-contains", S.user.uid)), s => { chats = s.docs.map(d => ({ id: d.id, ...d.data() })); render(); }, () => {}));
  getDocs(query(collection(db, "stories"), where("status", "==", "unfolding"), limit(30))).then(s => {
    if (tok !== navToken) return;
    const seen = new Map(); s.docs.forEach(d => { const x = d.data(); if (x.ownerId !== S.user.uid && !seen.has(x.ownerId)) seen.set(x.ownerId, x); });
    $("#mRow").innerHTML = seen.size ? [...seen.entries()].map(([id, x], i) => `<a class="srow-item rise" style="--i:${i}" href="#/chat/${id}"><span class="sring">${avatar({ name: x.ownerName, photoURL: x.ownerPhoto }, 62)}</span><span class="mono">${esc(x.ownerUsername).slice(0, 9)}</span></a>`).join("") : `<p class="muted pad-x">No one's unfolding yet.</p>`;
  }).catch(() => {});
  $("#ms").oninput = e => { qtext = e.target.value; render(); };
};

/* ----- Chat ----- */
views.chat = async r => {
  const tok = navToken, other = r.arg, uid = S.user.uid;
  if (!other || other === uid) return go("messages");
  const cid = [uid, other].sort().join("_"), cref = doc(db, "chats", cid);
  let ou = null; try { const s = await getDoc(doc(db, "users", other)); ou = s.exists() ? { id: s.id, ...s.data() } : null; } catch {}
  if (tok !== navToken) return;
  if (!ou) { view.innerHTML = notFound("That keeper doesn't exist."); return; }
  view.classList.add("fixed");
  view.innerHTML = `<section class="page chat">
    <header class="bar">${backBtn("messages")}<a class="chead" href="#/profile/${other}">${avatar(ou, 40, true)}<span><b>${esc(ou.name)}</b><i class="mono">@${esc(ou.username)}</i></span></a><button class="round" id="cm" aria-label="More">${ico("dots")}</button></header>
    <div class="msgs" id="msgs"></div>
    <form class="composer" id="cf" autocomplete="off"><button type="button" class="round" id="cam" aria-label="Photo">${ico("camera")}</button><input id="ci" placeholder="message…" maxlength="500"><button class="sendbtn" aria-label="Send">${ico("send")}</button></form>
    <input type="file" id="cfile" accept="image/*" hidden></section>`;
  const box = $("#msgs");
  let lastDay = "", firstPaint = true; const seenMsg = new Set();
  box.innerHTML = `<p class="muted center hi" style="margin-top:40px">Say hi to ${esc(ou.name)} 👋</p>`;
  sub(onSnapshot(query(collection(db, "chats", cid, "messages"), orderBy("createdAt", "asc"), limit(200)), s => {
    const nearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 140;
    let added = false, mineNew = false;
    s.docs.forEach(d => {
      if (seenMsg.has(d.id)) return;      // already on screen → leave it alone
      seenMsg.add(d.id); added = true;
      const m = d.data(), dt = toDate(m.createdAt) || new Date(), day = dt.toDateString();
      let div = "";
      if (day !== lastDay) { lastDay = day; div = `<div class="divider mono">${day === new Date().toDateString() ? "TODAY" : dt.toLocaleDateString([], { month: "short", day: "numeric" }).toUpperCase()} · ${esc(clock(dt))}</div>`; }
      box.querySelector(".hi")?.remove();
      box.insertAdjacentHTML("beforeend", div + `<div class="msg ${m.from === uid ? "me" : ""}" data-id="${d.id}">${m.image ? `<img class="mimg" src="${esc(cl(m.image, 500))}" alt="">` : ""}${m.text ? `<div class="bub">${esc(m.text)}</div>` : ""}</div>`);
      if (m.from === uid) mineNew = true;
    });
    if (added && (firstPaint || nearBottom || mineNew)) box.scrollTop = box.scrollHeight;
    firstPaint = false;
    const last = s.docs[s.docs.length - 1]?.data();
    if (added && last && last.from !== uid) setDoc(cref, { unread: { [uid]: 0 } }, { merge: true }).catch(() => {});
  }, () => { box.innerHTML = `<p class="muted center">Couldn't load messages.</p>`; }));
  const send = async (text, image = "") => {
    const me = S.profile;
    await addDoc(collection(db, "chats", cid, "messages"), { from: uid, text, image, createdAt: serverTimestamp() });
    await setDoc(cref, {
      members: [uid, other],
      memberInfo: { [uid]: { name: me.name, username: me.username, photoURL: me.photoURL || "" }, [other]: { name: ou.name, username: ou.username, photoURL: ou.photoURL || "" } },
      lastMessage: text || "📷 Photo", lastFrom: uid, lastAt: serverTimestamp(), unread: { [other]: increment(1) }
    }, { merge: true });
  };
  $("#cf").onsubmit = async e => { e.preventDefault(); const i = $("#ci"), t = i.value.trim(); if (!t) return; i.value = ""; try { await send(t); } catch { toast("Couldn't send", "err"); } };
  $("#cam").onclick = () => $("#cfile").click();
  $("#cfile").onchange = async e => { const f = e.target.files[0]; if (!f) return; toast("Sending photo…"); try { await send("", await upload(f)); } catch (x) { toast(x.message, "err"); } e.target.value = ""; };
  $("#cm").onclick = () => { const sh = openSheet(`<div class="menu"><button data-a="p">${ico("user")}View profile</button></div>`); sh.onclick = () => { closeSheet(); go("profile/" + other); }; };
};

/* ---------- 6. PWA ---------- */
let deferredInstall = null;
const installBtn = $("#installBtn");
window.addEventListener("beforeinstallprompt", e => {
  e.preventDefault(); deferredInstall = e;
  if (installBtn) installBtn.hidden = false;
});
window.addEventListener("appinstalled", () => { deferredInstall = null; if (installBtn) installBtn.hidden = true; toast("My Keep installed 🎉"); });
installBtn?.addEventListener("click", async () => {
  if (!deferredInstall) return;
  deferredInstall.prompt();
  await deferredInstall.userChoice.catch(() => {});
  deferredInstall = null; installBtn.hidden = true;
});
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(e => console.warn("SW", e)));
}

/* ---------- 7. Boot ---------- */
fillTabs();
if (!location.hash) history.replaceState(null, "", "#/");
