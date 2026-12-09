const $ = (s, el = document) => el.querySelector(s);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

function thumb(id, alt) {
  const img = el("img");
  img.alt = alt;
  img.loading = "lazy";
  img.src = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
  // Older uploads have no maxres: YouTube answers with a 120px grey placeholder.
  img.onload = () => { if (img.naturalWidth <= 120) img.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`; };
  return img;
}

function embed(id, params) {
  const f = el("iframe");
  f.src = `https://www.youtube-nocookie.com/embed/${id}?` + new URLSearchParams(params);
  f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  f.referrerPolicy = "strict-origin-when-cross-origin";
  f.title = "YouTube video";
  return f;
}

// Muted loop of one segment. Reloading on a timer is the whole loop logic.
function startPreview(box, clip) {
  stopPreview(box);
  const load = () => {
    $("iframe", box)?.remove();
    const f = embed(clip.id, { autoplay: 1, mute: 1, controls: 0, playsinline: 1, rel: 0, disablekb: 1, start: clip.start, end: clip.end });
    f.tabIndex = -1;
    box.append(f);
  };
  load();
  box.timer = setInterval(load, (clip.end - clip.start + 1.5) * 1000);
}
function stopPreview(box) {
  clearInterval(box.timer);
  $("iframe", box)?.remove();
}

const player = $("#player");
function openVideo(id) {
  document.querySelectorAll(".screen").forEach(stopPreview);
  $(".frame", player).replaceChildren(embed(id, { autoplay: 1, rel: 0 }));
  player.showModal();
}
$(".close", player).onclick = () => player.close();
player.addEventListener("click", e => { if (e.target === player) player.close(); });
player.addEventListener("close", () => {
  $(".frame", player).replaceChildren();
  if (!calm) startPreview(hero, SITE.hero);
});

const hero = $("#hero-screen");
hero.append(thumb(SITE.hero.id, "Frame from a featured animation"));
if (!calm) startPreview(hero, SITE.hero);
$("#hero-play").onclick = () => openVideo(SITE.hero.id);

for (const clip of SITE.clips) {
  const card = el("article", "card");
  const screen = el("button", "screen");
  screen.setAttribute("aria-label", `Preview ${clip.title}`);
  screen.append(thumb(clip.id, ""));
  const on = () => {
    if (screen.querySelector("iframe")) return;
    document.querySelectorAll(".card .screen").forEach(stopPreview);
    startPreview(screen, clip);
  };
  screen.onpointerenter = e => { if (e.pointerType === "mouse") on(); };
  screen.onclick = on;
  card.onpointerleave = e => { if (e.pointerType === "mouse") stopPreview(screen); };

  const meta = el("div", "meta");
  const text = el("div");
  text.append(el("h3", "", clip.title), el("p", "", clip.tag));
  const full = el("button", "link", "Full video");
  full.onclick = () => openVideo(clip.id);
  meta.append(text, full);
  card.append(screen, meta);
  $("#grid").append(card);
}

if (SITE.xHandle) {
  document.querySelectorAll(".x-link").forEach(a => {
    a.href = `https://x.com/${SITE.xHandle}`;
    a.hidden = false;
  });
}
