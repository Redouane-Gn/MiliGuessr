// Partie : tirage, question, chronomètre, correction et bilan.

let game = null;
const quitGame = () => leave(() => home());

// Compose la série. Les véhicules à revoir passent d'abord, puis les nouveaux, puis les autres ;
// hasard à l'intérieur d'un même niveau. Aucun véhicule ne revient tant que la sélection n'est
// pas épuisée, et chaque retour montre si possible une autre photo.
function buildDeck(pool, size) {
  const rank = [1, 0, 2, 3]; // position de chaque niveau de maîtrise
  const deck = [];
  const shown = new Set();
  while (deck.length < size) {
    const batch = shuffle(shuffle(pool).sort((a, b) => rank.indexOf(level(a)) - rank.indexOf(level(b))).slice(0, size - deck.length));
    const last = deck[deck.length - 1];
    if (last && batch.length > 1 && batch[0].id === last.v.id) [batch[0], batch[1]] = [batch[1], batch[0]];
    batch.forEach((v) => {
      const unseen = imagesOf(v).filter((path) => !shown.has(path));
      const candidates = unseen.length ? unseen : imagesOf(v);
      const image = candidates[Math.floor(Math.random() * candidates.length)];
      shown.add(image);
      deck.push({ v, image });
    });
  }
  return deck;
}

// capped : la série ne dépasse pas le nombre de véhicules (utile pour rejouer ses erreurs).
function start(pool, capped) {
  if (!pool.length) return;
  let size = prefs.rounds || pool.length;
  if (capped) size = Math.min(size, pool.length);
  game = { pool, capped, deck: buildDeck(pool, size), i: 0, results: [] };
  question();
}

// 4 propositions de la même catégorie, d'abord dans la sélection, puis dans toute la base.
// Une catégorie de moins de 4 véhicules est complétée avec les autres.
function propositions(target) {
  const names = new Set([target.name]);
  const sameCategory = (list) => shuffle(list.filter((v) => v.category === target.category));
  const others = [...sameCategory(game.pool), ...sameCategory(VEHICLES), ...shuffle(VEHICLES)].filter((v) => !names.has(v.name) && names.add(v.name));
  return shuffle([target, ...others.slice(0, 3)]);
}

function question() {
  const { v, image } = game.deck[game.i];
  game.current = { v, image, done: false };
  const next = game.deck[game.i + 1];
  if (next) new Image().src = next.image; // la photo suivante est prête avant le clic

  const photo = zoomPhoto(photoImg(image, "Véhicule à identifier"));

  const size = game.deck.length;
  const track = el("div", { class: "track" + (size > 40 ? " track--long" : ""), "aria-hidden": "true" },
    game.deck.map((_, i) => el("i", { class: i < game.i ? (game.results[i].ok ? "ok" : "ko") : i === game.i ? "now" : "" })));

  let field = null;
  let answers;
  if (prefs.answer === "qcm") {
    answers = el("div", { class: "answers" }, propositions(v).map((p, i) =>
      el("button", { type: "button", class: "btn answer", "data-id": p.id, onclick: () => answer(p) }, el("kbd", {}, String(i + 1)), p.name)));
  } else {
    field = el("input", { type: "text", class: "field", placeholder: "Nom du véhicule", autocomplete: "off", autocapitalize: "off", "aria-label": "Nom du véhicule" });
    field.spellcheck = false;
    field.setAttribute("autocorrect", "off"); // sinon le clavier du téléphone réécrit les désignations
    answers = el("form", { class: "type-form", onsubmit: (e) => {
      e.preventDefault();
      if (!field.value.trim()) return;
      answer(isCorrectAnswer(field.value, v) ? v : VEHICLES.find((other) => isCorrectAnswer(field.value, other)) || null);
    } }, field, el("button", { class: "btn btn--primary" }, "Valider"));
  }

  show(el("div", { class: "play" },
    el("div", { class: "play-head" },
      button("Quitter", quitGame),
      track, el("span", { class: "count" }, `${game.i + 1}/${size}`)),
    prefs.seconds ? el("div", { class: "clock", "aria-hidden": "true" }, el("i", {})) : null,
    photo, answers, el("div", { id: "debrief", "aria-live": "polite" })), "play", quitGame);
  if (field) field.focus();
  startTimer();
}

// Calculé sur l'horloge réelle : un onglet ralenti ne donne pas de temps en plus.
function startTimer() {
  clearInterval(timer);
  if (!prefs.seconds) return;
  const total = prefs.seconds * 1000;
  game.deadline = Date.now() + total;
  const fill = $(".clock i");
  timer = setInterval(() => {
    const left = Math.max(0, game.deadline - Date.now());
    fill.style.width = `${(100 * left) / total}%`;
    if (!left) answer(null, true);
  }, 100);
}

function answer(picked, timedOut) {
  const current = game.current;
  if (current.done) return;
  current.done = true;
  clearInterval(timer);

  const { v, image } = current;
  const ok = Boolean(picked) && picked.name === v.name;
  const p = progress[v.id] || { seen: 0, right: 0, streak: 0 };
  p.seen += 1;
  p.right += ok ? 1 : 0;
  p.streak = ok ? p.streak + 1 : 0;
  progress[v.id] = p;
  save();
  game.results.push({ v, ok, image });

  document.querySelectorAll(".answer").forEach((b) => {
    b.disabled = true;
    if (b.dataset.id === v.id) b.classList.add("ok");
    else if (picked && b.dataset.id === picked.id) b.classList.add("ko");
  });
  document.querySelectorAll(".type-form input, .type-form button").forEach((n) => (n.disabled = true));
  $(".track").children[game.i].className = ok ? "ok" : "ko";

  const last = game.i === game.deck.length - 1;
  const nextButton = button(last ? "Voir le bilan" : "Question suivante", () => {
    if (last) return end();
    game.i += 1;
    question();
  }, "btn--primary next");
  const figure = (x, path, text) => el("figure", {}, photoImg(path, x.name), el("figcaption", {}, `${text} : `, el("b", {}, x.name)));
  const verdict = ok ? `Oui, ${v.name}` : `${timedOut ? "Temps écoulé. " : ""}C'était : ${v.name}`;

  $("#debrief").replaceChildren(el("div", { class: `debrief ${ok ? "ok" : "ko"}` },
    el("h2", {}, verdict),
    el("div", { class: "muted" }, `${labelOf(CATEGORIES, v.category)} · ${labelOf(COUNTRIES, v.country)}`),
    !ok && picked ? el("div", { class: "compare" }, figure(picked, imagesOf(picked)[0], "Ta réponse"), figure(v, image, "La bonne")) : null,
    el("div", { class: "actions" }, button("Voir la fiche", () => sheet(v, [v], keepScreen("play", "Revenir à la partie", quitGame))), nextButton)));
  nextButton.focus({ preventScroll: true });
  $("#debrief").scrollIntoView({ block: "nearest", behavior: "smooth" });
}

function appreciation(percent) {
  if (percent >= 90) return "Excellent !";
  if (percent >= 70) return "Très bien !";
  if (percent >= 50) return "Passable";
  if (percent >= 25) return "Insuffisant";
  return "Raté !";
}

// Couleur d'un taux de réussite : vert dès 70 %, rouge sous 50 %.
const tier = (percent) => (percent >= 70 ? "good" : percent >= 50 ? "mid" : "bad");

// Réussite par catégorie ou par pays, seulement si la sélection en comptait plusieurs.
function stats(title, key, reference) {
  if (new Set(game.pool.map((v) => v[key])).size < 2) return null;
  const rows = reference.map((item) => {
    const answered = game.results.filter((r) => r.v[key] === item.id);
    if (!answered.length) return null;
    const good = answered.filter((r) => r.ok).length;
    return { label: item.label, good, total: answered.length, percent: Math.round((100 * good) / answered.length) };
  }).filter(Boolean).sort((a, b) => b.percent - a.percent);
  return el("section", { class: "stats" }, el("h2", {}, title), rows.map((r) =>
    el("div", { class: `row ${tier(r.percent)}` }, el("span", {}, r.label), bar(r.good, r.total), el("span", { class: "muted" }, `${r.percent} %`))));
}

function end() {
  const good = game.results.filter((r) => r.ok).length;
  const percent = Math.round((100 * good) / game.results.length);
  const missed = [...new Map(game.results.filter((r) => !r.ok).map((r) => [r.v.id, r])).values()];
  const { pool, capped } = game;

  show(el("div", { class: "result" },
    el("h1", {}, "Test terminé"),
    el("div", { class: `ring ${tier(percent)}`, style: `--pct:${percent}` }, el("span", {}, `${percent} %`)),
    el("p", { class: "score" }, `${good} / ${game.results.length}`),
    el("p", { class: `badge ${tier(percent)}` }, appreciation(percent)),
    stats("Par catégorie", "category", CATEGORIES),
    stats("Par pays", "country", COUNTRIES),
    missed.length ? el("section", {}, el("h2", {}, `À revoir (${missed.length})`), el("div", { class: "grid" }, missed.map((r) =>
      el("button", { type: "button", class: "card", onclick: () => sheet(r.v, missed.map((m) => m.v), keepScreen("end", "Revenir au bilan", () => home())) },
        thumbImg(r.image, ""), el("span", {}, r.v.name))))) : null,
    el("div", { class: "bottom-bar" },
      button("Accueil", () => home()),
      missed.length ? button("Rejouer mes erreurs", () => start(missed.map((r) => r.v), true), "btn--primary") : null,
      button("Rejouer", () => start(pool, capped), missed.length ? "" : "btn--primary"))), "end", () => home());
}

// Clavier pendant une partie : 1 à 4 pour répondre, Entrée pour passer à la suite.
document.addEventListener("keydown", (e) => {
  // Entrée maintenue : ne pas faire défiler la correction toute seule.
  if (e.key === "Enter" && e.repeat && document.body.dataset.view === "play") e.preventDefault();
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.body.dataset.view !== "play") return;
  if (e.key === "Enter") {
    const next = $("#app .next");
    // Sur un bouton, le navigateur déclenche déjà le clic : ne pas le doubler.
    if (next && !(document.activeElement instanceof HTMLButtonElement)) {
      e.preventDefault();
      next.click();
    }
  } else if (/^[1-4]$/.test(e.key)) {
    const b = document.querySelectorAll(".answer")[Number(e.key) - 1];
    if (b && !b.disabled) b.click();
  }
});
