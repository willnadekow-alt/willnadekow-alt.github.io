const $ = (s, el = document) => el.querySelector(s);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};

// A silent, looping 5-second snippet.
// YouTube draws its title and buttons over a video for a few seconds after every seek.
// So each screen has two players: the hidden one starts LEAD seconds early and
// takes over once it reaches the snippet, with the overlay already gone.
const LEAD = 4;
const snippets = new Map(); // screen element -> { clip, players, front, visible }

function thumb(id) {
  const img = el("img");
  img.alt = "";
  img.src = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
  // Older uploads have no maxres: YouTube answers with a 120px grey placeholder.
  img.onload = () => { if (img.naturalWidth <= 120) img.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`; };
  return img;
}

function snippet(box, clip) {
  box.setAttribute("role", "img");
  box.setAttribute("aria-label", `${clip.title}, ${SITE.seconds} second preview`);
  box.append(el("div"), el("div"), thumb(clip.id));
  snippets.set(box, { clip, players: [], front: -1, visible: false });
}

function player(target, s) {
  const { id, start } = s.clip;
  return new YT.Player(target, {
    host: "https://www.youtube-nocookie.com",
    videoId: id,
    playerVars: { autoplay: 1, mute: 1, controls: 0, playsinline: 1, rel: 0, disablekb: 1, start: Math.max(0, start - LEAD) },
    events: { onReady: e => { e.target.mute(); e.target.ready = true; if (s.visible) rewind(e.target, s.clip); } }
  });
}

function rewind(p, clip) {
  p.mute();
  p.seekTo(Math.max(0, clip.start - LEAD), true);
  p.playVideo();
  p.asked = Date.now();
}

function show(box, s, i) {
  s.players.forEach((p, n) => p.getIframe().classList.toggle("front", n === i));
  box.classList.toggle("playing", i >= 0);
  s.front = i;
  s.rewound = false;
}

// Only what is on screen, or about to be, loads and plays.
const watcher = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    const s = snippets.get(target);
    s.visible = isIntersecting;
    if (!s.players.length) {
      if (isIntersecting) s.players = [...target.querySelectorAll("div")].map(d => player(d, s));
      continue;
    }
    if (!s.players.every(p => p.ready)) continue;
    show(target, s, -1);
    s.players.forEach(p => p.pauseVideo());
    if (isIntersecting) rewind(s.players[0], s.clip);
  }
}, { rootMargin: "300px" });

function tick(box, s) {
  if (!s.visible || !s.players.length || !s.players.every(p => p.ready)) return;
  const at = p => p.getCurrentTime() - s.clip.start;
  const ready = p => p.getPlayerState() === 1 && at(p) >= 0 && at(p) < SITE.seconds;

  if (s.front < 0) {
    const first = s.players[0];
    if (ready(first)) show(box, s, 0);
    // Browsers sometimes refuse the first autoplay: keep asking.
    else if (first.getPlayerState() !== 1 && Date.now() - (first.asked || 0) > 1500) rewind(first, s.clip);
    s.players[1].pauseVideo();
    return;
  }

  const front = s.players[s.front], back = s.players[1 - s.front];
  const t = at(front);
  if (!s.rewound && t >= SITE.seconds - LEAD) { rewind(back, s.clip); s.rewound = true; }
  if (s.rewound && ready(back)) { show(box, s, 1 - s.front); front.pauseVideo(); }
  // The next loop is late (slow network): fall back to the thumbnail, not the wrong footage.
  else if (t > SITE.seconds + 1.5 || front.getPlayerState() === 0) show(box, s, -1);

  if (box === hero) $(".track b").style.left = `${Math.max(0, Math.min(1, t / SITE.seconds)) * 100}%`;
}

const [newest, ...rest] = SITE.clips;
const hero = $("#hero-screen");
snippet(hero, newest);
$("#hero-title").textContent = `Latest: ${newest.title}`;

for (const clip of rest) {
  const card = el("article", "card");
  const screen = el("div", "screen");
  snippet(screen, clip);
  const meta = el("div", "meta");
  meta.append(el("h3", "", clip.title), el("p", "", clip.tag));
  card.append(screen, meta);
  $("#grid").append(card);
}

window.onYouTubeIframeAPIReady = () => {
  snippets.forEach((s, box) => watcher.observe(box));
  setInterval(() => snippets.forEach((s, box) => tick(box, s)), 100);
};
document.head.append(Object.assign(el("script"), { src: "https://www.youtube.com/iframe_api" }));

if (SITE.xHandle) {
  document.querySelectorAll(".x-link").forEach(a => {
    a.href = `https://x.com/${SITE.xHandle}`;
    a.hidden = false;
  });
}
