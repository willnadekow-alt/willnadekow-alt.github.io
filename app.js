const $ = (s, el = document) => el.querySelector(s);
const el = (tag, cls, text) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text) n.textContent = text;
  return n;
};

// A silent, looping 5-second snippet. The thumbnail covers it until it is really playing.
const snippets = new Map(); // screen element -> { clip, player, visible }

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
  box.append(el("div"), thumb(clip.id));
  snippets.set(box, { clip, visible: false });
}

// Only what is on screen loads and plays.
const watcher = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    const s = snippets.get(target);
    s.visible = isIntersecting;
    if (!window.YT?.Player) continue;
    if (!s.player) { if (isIntersecting) create(target, s); }
    else if (s.player.playVideo) s.player[isIntersecting ? "playVideo" : "pauseVideo"]();
  }
}, { threshold: 0.25 });

function create(box, s) {
  const { id, start } = s.clip;
  s.player = new YT.Player(box.firstElementChild, {
    host: "https://www.youtube-nocookie.com",
    videoId: id,
    playerVars: { autoplay: 1, mute: 1, controls: 0, playsinline: 1, rel: 0, disablekb: 1, start },
    events: {
      onReady: e => { e.target.mute(); if (s.visible) e.target.playVideo(); },
      onStateChange: e => {
        if (e.data === YT.PlayerState.PLAYING) box.classList.add("playing");
        if (e.data === YT.PlayerState.ENDED) { e.target.seekTo(start, true); e.target.playVideo(); }
      }
    }
  });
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
  // Loop each snippet and move the playhead under the hero.
  setInterval(() => {
    snippets.forEach((s, box) => {
      if (!s.visible || !s.player?.getCurrentTime) return;
      // Browsers sometimes refuse the first autoplay: keep asking while it is on screen.
      if ([-1, 2, 5].includes(s.player.getPlayerState?.()) && Date.now() > (s.retry || 0)) {
        s.retry = Date.now() + 1500;
        s.player.mute();
        s.player.playVideo();
      }
      const t = s.player.getCurrentTime() - s.clip.start;
      if (t >= SITE.seconds || t < -1) s.player.seekTo(s.clip.start, true);
      if (box === hero) $(".track b").style.left = `${Math.max(0, Math.min(1, t / SITE.seconds)) * 100}%`;
    });
  }, 100);
};
document.head.append(Object.assign(el("script"), { src: "https://www.youtube.com/iframe_api" }));

if (SITE.xHandle) {
  document.querySelectorAll(".x-link").forEach(a => {
    a.href = `https://x.com/${SITE.xHandle}`;
    a.hidden = false;
  });
}
