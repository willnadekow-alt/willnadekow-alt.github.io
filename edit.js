// Owner-only editor. Visitors can open this page, but only GitHub decides who may save:
// without a key that can write to the repository, nothing changes.
const REPO = "willnadekow-alt/willnadekow-alt.github.io";
const STORE = "ownerKey";
const MIN = 4; // the player starts 4s early to hide YouTube's overlay
const $ = s => document.querySelector(s);
const say = text => { $("#status").textContent = text; };

async function github(path, options = {}) {
  const res = await fetch(`https://api.github.com/repos/${REPO}${path}`, {
    cache: "no-store",
    ...options,
    headers: { Authorization: `Bearer ${localStorage.getItem(STORE)}`, Accept: "application/vnd.github+json" }
  });
  if (res.ok) return res.json();
  const { message = "" } = await res.json().catch(() => ({}));
  throw new Error(`${explain(res.status, options.method)} (GitHub said: ${res.status} ${message})`);
}

function explain(status, method) {
  if (status === 401) return "GitHub does not recognise that key. Copy the whole key again, or make a new one.";
  if (status === 409) return "The file changed while saving. Press Save again.";
  if (status !== 403 && status !== 404) return "GitHub had a problem. Try again.";
  const fix = `On GitHub, edit your key: Repository access "Only select repositories" with ${REPO.split("/")[1]}, then Permissions, add Contents, "Read and write".`;
  return method === "PUT" ? `Your key can read the site but cannot save to it. ${fix} Then press Save again.` : `Your key cannot open this site. ${fix}`;
}

// The saved config.js, straight from the repository (the published copy can lag behind).
async function load() {
  const file = await github("/contents/config.js");
  const bytes = Uint8Array.from(atob(file.content.replace(/\s/g, "")), c => c.charCodeAt(0));
  return { sha: file.sha, text: new TextDecoder().decode(bytes) };
}

const startOf = id => new RegExp(`(id: "${id}"[^}]*?start: )(\\d+)`);

function setStarts(text, starts) {
  for (const [id, start] of Object.entries(starts)) text = text.replace(startOf(id), `$1${start}`);
  return text;
}

function row(clip, start) {
  const card = document.createElement("article");
  const screen = document.createElement("div");
  screen.className = "screen";
  const title = document.createElement("h3");
  title.textContent = clip.title;

  const input = document.createElement("input");
  Object.assign(input, { type: "number", min: MIN, step: 1, value: start });
  input.dataset.id = clip.id;
  input.setAttribute("aria-label", `Start second for ${clip.title}`);

  const preview = () => {
    const from = Math.max(MIN, Math.floor(+input.value || 0));
    input.value = from;
    const f = document.createElement("iframe");
    f.className = "front";
    f.title = clip.title;
    f.loading = "lazy";
    f.allow = "autoplay; encrypted-media";
    f.referrerPolicy = "strict-origin-when-cross-origin";
    f.src = `https://www.youtube-nocookie.com/embed/${clip.id}?autoplay=1&mute=1&rel=0&playsinline=1&start=${from}&end=${from + SITE.seconds}`;
    screen.replaceChildren(f);
  };
  const button = (label, act) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "btn ghost";
    b.textContent = label;
    b.onclick = act;
    return b;
  };
  const nudge = by => () => { input.value = +input.value + by; preview(); };

  const controls = document.createElement("p");
  controls.className = "row";
  controls.append(button("-1s", nudge(-1)), input, button("+1s", nudge(1)), button("Preview", preview));
  preview();
  card.append(screen, title, controls);
  return card;
}

async function unlock() {
  say("Checking your key...");
  try {
    const repo = await github("");
    if (!repo.permissions?.push) throw new Error("That key cannot write to this site.");
    const { text } = await load();
    $("#list").replaceChildren(...SITE.clips.map(c => row(c, +(text.match(startOf(c.id))?.[2] ?? c.start))));
    $("#login").hidden = true;
    $("#editor").hidden = false;
    say("");
  } catch (e) {
    localStorage.removeItem(STORE);
    say(e.message);
  }
}

$("#login").onsubmit = e => {
  e.preventDefault();
  localStorage.setItem(STORE, $("#key").value.trim());
  $("#key").value = "";
  unlock();
};

$("#save").onclick = async () => {
  $("#save").disabled = true;
  say("Saving...");
  try {
    const starts = {};
    document.querySelectorAll("#list input").forEach(i => { starts[i.dataset.id] = Math.max(MIN, Math.floor(+i.value || 0)); });
    const { sha, text } = await load();
    const next = setStarts(text, starts);
    if (next === text) return say("Nothing changed.");
    const content = btoa(String.fromCharCode(...new TextEncoder().encode(next)));
    await github("/contents/config.js", { method: "PUT", body: JSON.stringify({ message: "Change clip moments", content, sha }) });
    say("Saved. The site updates within about 10 minutes.");
  } catch (e) {
    say(e.message);
  } finally {
    $("#save").disabled = false;
  }
};

$("#lock").onclick = () => {
  localStorage.removeItem(STORE);
  location.reload();
};

if (localStorage.getItem(STORE)) unlock();
