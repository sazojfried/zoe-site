// zoefriedman.com: every feature here enhances markup that works without it.
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia("(prefers-reduced-motion: reduce)");

$("#year").textContent = new Date().getFullYear();

/* Header: show the name once the big one has scrolled away; slide the marker to the current section. */
const nav = $(".top nav"), marker = $(".ink"), name = $("#name");
new IntersectionObserver(([e]) => $(".top").classList.toggle("past", !e.isIntersecting), { rootMargin: "-60px 0px 0px" }).observe(name);
const links = $$("a", nav);
const sections = links.map(a => $(a.hash));
function mark() {
  const line = innerHeight * 0.4;
  let i = sections.findLastIndex(s => s.getBoundingClientRect().top <= line);
  if (scrollY + innerHeight >= document.documentElement.scrollHeight - 4) i = sections.length - 1;
  links.forEach((a, n) => n === i ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"));
  marker.style.opacity = i < 0 ? 0 : 1;
  if (i >= 0) marker.style.transform = `translateX(${links[i].offsetLeft}px) scaleX(${links[i].offsetWidth})`;
}
addEventListener("scroll", () => requestAnimationFrame(mark), { passive: true });
addEventListener("resize", mark);
document.fonts?.ready.then(mark);

/* The name: letters near the pointer gain weight, easing back when it leaves. */
if (matchMedia("(hover: hover)").matches && !calm.matches) {
  name.setAttribute("aria-label", name.textContent);
  name.innerHTML = `<span aria-hidden="true">${$$("i", name).map(w => `<i>${[...w.textContent].map(c => `<span>${c}</span>`).join("")}</i>`).join(" ")}</span>`;
  const letters = $$("span span", name).map(el => ({ el, w: 420, to: 420 }));
  let running = false;
  const tick = () => {
    let moving = false;
    for (const l of letters) {
      l.w += (l.to - l.w) * 0.14;
      if (Math.abs(l.to - l.w) > 0.5) moving = true; else l.w = l.to;
      l.el.style.setProperty("--w", l.w.toFixed(1));
    }
    running = moving;
    if (moving) requestAnimationFrame(tick);
  };
  const go = () => { if (!running) { running = true; requestAnimationFrame(tick); } };
  name.addEventListener("pointermove", e => {
    const reach = name.offsetWidth / 2.2;
    for (const l of letters) {
      const r = l.el.getBoundingClientRect();
      const near = Math.max(0, 1 - Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) / reach);
      l.to = 420 + 380 * near * near;
    }
    go();
  });
  name.addEventListener("pointerleave", () => { letters.forEach(l => l.to = 420); go(); });
}

/* Experience chart: months are counted from January 2024. */
const chart = $(".chart"), time = $("#time"), axis = $(".axis"), hair = $(".hair"), rows = $$(".row");
const month = s => { const [y, m] = s.split("-"); return (y - 2024) * 12 + (m - 1); };
const today = new Date();
const last = Math.max(35, (today.getFullYear() - 2024) * 12 + today.getMonth());
const span = last + 1;
const fmt = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" });
time.max = last; time.value = last;
for (let y = 2024; (y - 2024) * 12 <= last; y++) {
  const s = document.createElement("span");
  s.textContent = y; s.style.left = `${(y - 2024) * 12 / span * 100}%`;
  $(".years").append(s);
}
for (const r of rows) {
  r.from = month(r.dataset.start);
  r.to = r.dataset.end ? month(r.dataset.end) : last;
  r.classList.toggle("now", !r.dataset.end);
  const from = Math.max(0, r.from);
  r.style.setProperty("--l", `${from / span * 100}%`);
  r.style.setProperty("--s", `${(r.to + 1 - from) / span * 100}%`);
}
function show(m) {
  const all = m === null;
  chart.classList.toggle("scrubbing", !all);
  let n = 0;
  for (const r of rows) {
    const on = all || (r.from <= m && r.to >= m);
    r.classList.toggle("off", !on);
    if (on && !r.hidden) n++;
  }
  $("#when").textContent = all ? "All dates" : fmt.format(new Date(2024, m));
  $("#count").textContent = all ? "Drag the marker to see any month" : `${n} active`;
  time.setAttribute("aria-valuetext", all ? "All dates" : `${fmt.format(new Date(2024, m))}, ${n} active`);
  if (!all) hair.style.transform = `translateX(${axis.offsetLeft + (m + 0.5) / span * axis.offsetWidth}px)`;
}
let pinned = null;
time.addEventListener("input", () => { pinned = +time.value; show(pinned); });
time.addEventListener("keydown", e => { if (e.key === "Escape") reset(); });
function reset() { pinned = null; time.value = last; show(null); }
chart.addEventListener("pointermove", e => {
  if (e.pointerType !== "mouse" || e.buttons) return;
  const r = axis.getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
  if (x < 0 || x > 1) return show(pinned);
  const m = Math.min(last, Math.floor(x * span));
  time.value = m; show(m);
});
chart.addEventListener("pointerleave", reset);
addEventListener("resize", () => show(pinned));
show(null);

/* Animate a DOM change where the browser can; just make it where it can't. */
const morph = fn => document.startViewTransition && !calm.matches ? document.startViewTransition(fn).finished : Promise.resolve(fn());

$$("[data-filter]").forEach(b => b.addEventListener("click", () => {
  rows.forEach((r, i) => r.style.viewTransitionName = `row-${i}`);
  morph(() => {
    $$("[data-filter]").forEach(x => x.setAttribute("aria-pressed", x === b));
    rows.forEach(r => r.hidden = b.dataset.filter !== "all" && r.dataset.kind !== b.dataset.filter);
    show(pinned);
  }).then(() => rows.forEach(r => r.style.viewTransitionName = ""));
}));

/* Photos open from their place on the page and return to it. */
const viewer = $(".viewer"), big = $("img", viewer), shots = $$(".shot");
let at = 0;
const load = i => {
  at = (i + shots.length) % shots.length;
  const thumb = $("img", shots[at]);
  big.src = thumb.currentSrc || shots[at].href; big.alt = thumb.alt;
  $(".cap").textContent = `${shots[at].dataset.caption} (${at + 1} of ${shots.length})`;
  return big.decode?.().catch(() => {});
};
shots.forEach((a, i) => a.addEventListener("click", async e => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  const thumb = $("img", a);
  await load(i);
  thumb.style.viewTransitionName = "photo";
  morph(() => { thumb.style.viewTransitionName = ""; big.style.viewTransitionName = "photo"; viewer.showModal(); });
}));
const shut = () => {
  const thumb = $("img", shots[at]);
  morph(() => { big.style.viewTransitionName = ""; thumb.style.viewTransitionName = "photo"; viewer.close(); }).then(() => thumb.style.viewTransitionName = "");
  shots[at].focus({ preventScroll: true });
};
viewer.addEventListener("cancel", e => { e.preventDefault(); shut(); });
viewer.addEventListener("click", e => {
  const go = e.target.closest("[data-go]");
  if (go) load(at + +go.dataset.go); else if (!e.target.closest(".ctl")) shut();
  if (e.target.closest("[data-close]")) shut();
});
viewer.addEventListener("keydown", e => {
  if (e.key === "ArrowRight") load(at + 1);
  if (e.key === "ArrowLeft") load(at - 1);
});

/* Copy email */
const copy = $(".copy");
if (navigator.clipboard) {
  copy.hidden = false;
  copy.addEventListener("click", async () => {
    let ok = true;
    try { await navigator.clipboard.writeText(copy.dataset.copy); } catch { ok = false; }
    copy.textContent = ok ? "Copied" : "Select and copy";
    copy.classList.toggle("done", ok);
    setTimeout(() => { copy.textContent = "Copy email"; copy.classList.remove("done"); }, 1800);
  });
}
