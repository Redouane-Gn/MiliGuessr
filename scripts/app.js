// Socle de l'application : réglages et progression enregistrés, fabrique d'éléments,
// changement d'écran et accueil. Les autres écrans sont dans picker.js, game.js et cards.js.

const STORE = "miliguessr";
const ROUND_CHOICES = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
const SECOND_CHOICES = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60];
const LEVELS = ["Jamais vu", "À revoir", "En cours", "Acquis"];

const $ = (selector, root = document) => root.querySelector(selector);

function readStore() {
  try {
    return JSON.parse(localStorage.getItem(STORE)) || {};
  } catch (error) {
    return {}; // stockage désactivé ou illisible : on repart de zéro
  }
}

const saved = readStore();
const progress = saved.progress || {};
// rounds : nombre de questions, 0 = toute la sélection. seconds : 0 = sans chronomètre.
// theme : "auto" suit le réglage de l'appareil, "light" ou "dark" l'impose.
const prefs = Object.assign({ answer: "qcm", rounds: 20, seconds: 0, theme: "auto" }, saved.prefs);
const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
const chosen = new Set(saved.chosen); // véhicules choisis ; aucun = tous
const lands = new Set(saved.lands); // pays choisis ; aucun = tous
let timer = 0;
let goBack = null; // action du bouton « retour » du téléphone ou du navigateur, pour l'écran courant

function save() {
  try {
    localStorage.setItem(STORE, JSON.stringify({ progress, prefs, chosen: [...chosen], lands: [...lands] }));
  } catch (error) {
    // stockage plein ou désactivé : la partie continue, sans mémoire
  }
}

// Niveau de maîtrise : 0 jamais vu, 1 à revoir, 2 en cours, 3 acquis (deux réussites d'affilée).
function level(vehicle) {
  const p = progress[vehicle.id];
  if (!p) return 0;
  return p.streak >= 2 ? 3 : p.streak === 1 ? 2 : 1;
}

const inLands = (v) => !lands.size || lands.has(v.country);
const selection = () => VEHICLES.filter((v) => inLands(v) && (!chosen.size || chosen.has(v.id)));
const labelOf = (list, id) => (list.find((item) => item.id === id) || {}).label || id;
const searchCache = new Map();
function searchText(v) {
  if (!searchCache.has(v.id)) searchCache.set(v.id, [v.name, ...(v.aliases || [])].map(normalize).join("|"));
  return searchCache.get(v.id);
}
// Miniature d'une photo (créée au déploiement, voir scripts/make-thumbs.py).
const thumbOf = (path) => (/^img\/.+\.(jpe?g|jfif|png|webp|avif)$/i.test(path) ? `thumbs/${path.slice(4)}.webp` : path);
const imagesOf = (v) => (v.images && v.images.length ? v.images : ["img/placeholder.svg"]);
const plural = (n, word) => `${n} ${word}${n > 1 ? "s" : ""}`;

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else if (key === "class" || key === "style" || key.startsWith("aria-") || key.startsWith("data-")) node.setAttribute(key, value);
    else node[key] = value;
  }
  node.append(...children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false));
  return node;
}

// Essaie les sources dans l'ordre, puis l'image « introuvable ».
function fallbackImg(sources, alt, props = {}) {
  const img = el("img", { alt, decoding: "async", ...props });
  const rest = [...new Set([...sources, "img/placeholder.svg"])];
  img.onerror = () => {
    if (rest.length) img.src = rest.shift();
    else img.onerror = null;
  };
  img.src = rest.shift();
  return img;
}

const photoImg = (path, alt, props) => fallbackImg([path], alt, props);
// Pour les listes : la miniature, ou la photo entière si elle n'existe pas (site lancé en local).
const thumbImg = (path, alt, props) => fallbackImg([thumbOf(path), path], alt, props);

// Photo cliquable : un clic l'agrandit à l'endroit visé, un second la réduit.
function zoomPhoto(img) {
  const photo = el("button", { type: "button", class: "photo", "aria-label": "Agrandir la photo" }, img);
  photo.addEventListener("click", (e) => {
    const box = photo.getBoundingClientRect();
    if (e.clientX) img.style.transformOrigin = `${((e.clientX - box.left) / box.width) * 100}% ${((e.clientY - box.top) / box.height) * 100}%`;
    photo.classList.toggle("zoom");
  });
  return photo;
}

const button = (text, onClick, extra = "") => el("button", { type: "button", class: "btn " + extra, onclick: onClick }, text);
const bar = (part, total) => el("div", { class: "bar" }, el("i", { style: `width:${total ? (100 * part) / total : 0}%` }));

// back : où mène le bouton « retour » depuis cet écran (absent sur l'accueil).
function show(view, name, back) {
  if (name !== "play") clearInterval(timer); // quitter la partie arrête le chronomètre
  document.body.dataset.view = name;
  document.querySelectorAll("[data-tab]").forEach((tab) => {
    if (tab.dataset.tab === name) tab.setAttribute("aria-current", "page");
    else tab.removeAttribute("aria-current");
  });
  $("#app").replaceChildren(view);
  window.scrollTo(0, 0);
  goBack = back || null;
  syncHistory();
}

// Tant qu'on n'est pas sur l'accueil, une entrée d'historique retient le bouton « retour » dans le site.
function syncHistory() {
  if (goBack && !(history.state && history.state.sub)) history.pushState({ sub: true }, "");
}

window.addEventListener("popstate", () => {
  if (history.state && history.state.sub) return;
  if (!goBack) return history.back(); // déjà sur l'accueil : on laisse quitter le site
  goBack();
  syncHistory(); // la sortie a pu être refusée : on reste retenu
});

// Garde l'écran courant (question ou bilan) pour y revenir tel quel depuis une fiche.
function keepScreen(name, label, back) {
  const node = $("#app").firstChild;
  const scroll = window.scrollY;
  return { name, label, back: () => {
    show(node, name, back);
    window.scrollTo(0, scroll);
  } };
}

// Toute sortie d'une partie en cours demande confirmation.
function leave(go) {
  if (document.body.dataset.view === "play") {
    const asked = Date.now();
    if (!window.confirm("Quitter la partie en cours ?")) {
      if (game) game.deadline += Date.now() - asked; // le chronomètre ne court pas pendant la question
      return;
    }
  }
  go();
}

/* ---------- Accueil ---------- */
function segmented(name, options, value, onPick) {
  const buttons = options.map(([key, text]) => el("button", { type: "button", "aria-pressed": String(key === value), onclick: (e) => {
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b === e.currentTarget)));
    onPick(key);
  } }, text));
  return el("div", {}, el("span", { class: "field-label" }, name), el("div", { class: "seg", role: "group", "aria-label": name }, buttons));
}

function choice(name, options, value, onPick) {
  return el("label", {}, el("span", { class: "field-label" }, name),
    el("select", { onchange: (e) => onPick(Number(e.target.value)) },
      options.map(([key, text]) => el("option", { value: key, selected: key === value }, text))));
}

function setPref(key, value) {
  prefs[key] = value;
  save();
}

function home() {
  const errors = VEHICLES.filter((v) => level(v) === 1);
  const acquired = VEHICLES.filter((v) => level(v) === 3).length;
  const picked = selection();
  const narrowed = chosen.size || lands.size;

  const rows = CATEGORIES.map((category) => {
    const list = VEHICLES.filter((v) => v.category === category.id);
    if (!list.length) return null;
    const done = list.filter((v) => level(v) === 3).length;
    return el("div", { class: "row" }, el("span", {}, category.label), bar(done, list.length), el("span", { class: "muted" }, `${done}/${list.length}`));
  });

  const play = button(narrowed ? `Jouer (${plural(picked.length, "choisi")})` : "Jouer", () => start(selection()), "btn--primary big");
  play.disabled = !picked.length;

  show(el("div", { class: "home" },
    el("h1", {}, "Identifie le matériel militaire."),
    play,
    button("Choisir les véhicules", picker, "big"),
    errors.length ? button(`Revoir mes erreurs (${errors.length})`, () => start(errors, true), "big") : null,
    el("details", {}, el("summary", {}, "Réglages"),
      el("div", { class: "options" },
        segmented("Réponse", [["qcm", "4 choix"], ["text", "Écrite"]], prefs.answer, (v) => setPref("answer", v)),
        choice("Questions", [...ROUND_CHOICES.map((n) => [n, String(n)]), [0, "Toute la sélection"]], prefs.rounds, (v) => setPref("rounds", v)),
        choice("Chronomètre", [[0, "Sans temps"], ...SECOND_CHOICES.map((n) => [n, `${n} s par question`])], prefs.seconds, (v) => setPref("seconds", v)))),
    el("details", {}, el("summary", {}, `Ma progression : ${acquired} acquis sur ${VEHICLES.length}`),
      el("p", { class: "muted" }, "Un véhicule est acquis après deux bonnes réponses d'affilée. Les ratés reviennent en premier."),
      bar(acquired, VEHICLES.length), rows)), "home");
}

/* ---------- Démarrage ---------- */
const isNight = () => prefs.theme === "dark" || (prefs.theme !== "light" && systemDark.matches);

function applyNight() {
  const night = isNight();
  document.documentElement.toggleAttribute("data-night", night);
  $("#night").setAttribute("aria-pressed", String(night));
  $('meta[name="theme-color"]').content = night ? "#1c1c1e" : "#ffffff";
}

// Revenir à l'apparence de l'appareil remet le site en automatique.
function toggleNight() {
  const night = !isNight();
  setPref("theme", night === systemDark.matches ? "auto" : night ? "dark" : "light");
  applyNight();
}

document.addEventListener("DOMContentLoaded", () => {
  applyNight();
  $("#night").addEventListener("click", toggleNight);
  systemDark.addEventListener("change", applyNight);
  document.querySelectorAll("[data-go]").forEach((node) => {
    node.addEventListener("click", () => {
      if (dataReady) leave(node.dataset.go === "cards" ? () => cards() : () => home());
    });
  });
  onDataReady(() => {
    // Oublie les véhicules et pays retirés des données depuis la dernière visite.
    [...chosen].filter((id) => !VEHICLES.some((v) => v.id === id)).forEach((id) => chosen.delete(id));
    [...lands].filter((id) => !COUNTRIES.some((c) => c.id === id)).forEach((id) => lands.delete(id));
    home();
  });
  onDataError(() => {
    $("#app").replaceChildren(el("p", { class: "loading", role: "alert" },
      "Impossible de charger les données. Vérifie ta connexion puis recharge la page (en local, passe par le serveur : voir le README)."));
  });
});
