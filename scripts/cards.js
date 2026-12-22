// Révision : liste filtrable des véhicules et fiche de chacun (photos et caractéristiques).

const SPEC_FIELDS = [
  ["armementPrincipal", "Armement principal"],
  ["armementSecondaire", "Armement secondaire"],
  ["equipage", "Équipage"],
  ["masse", "Masse"],
  ["vitesse", "Vitesse max."],
  ["autonomie", "Autonomie"],
  ["utilisateurs", "Utilisateurs"],
];
// Pour ces catégories, le champ « autonomie » désigne une portée de tir, pas un rayon d'action.
const RANGE_CATEGORIES = ["artillerie", "lrm", "anti-char", "anti-aerien", "armement-leger"];

const filter = { query: "", category: "", country: "", scrollY: 0 };

// restore : retour depuis une fiche, on retrouve la position dans la liste.
function cards(restore) {
  const results = el("div", {});
  const count = el("p", { class: "muted" });
  const nodes = new Map(); // les vignettes sont créées une fois, puis réutilisées à chaque filtrage
  let list = []; // ordre affiché, suivi aussi par Précédent / Suivant

  const card = (v) => {
    if (!nodes.has(v.id)) {
      nodes.set(v.id, el("button", { type: "button", class: "card", onclick: () => { filter.scrollY = window.scrollY; sheet(v, list); } },
        thumbImg(imagesOf(v)[0], "", { loading: "lazy" }),
        el("span", {}, el("i", { class: `swatch l${level(v)}`, title: LEVELS[level(v)] }), v.name)));
    }
    return nodes.get(v.id);
  };

  const render = () => {
    const query = normalize(filter.query);
    const matches = VEHICLES.filter((v) =>
      (!filter.category || v.category === filter.category) &&
      (!filter.country || v.country === filter.country) &&
      (!query || searchText(v).includes(query)));
    list = [];
    const groups = CATEGORIES.map((category) => {
      const inCategory = matches.filter((v) => v.category === category.id).sort((a, b) => a.name.localeCompare(b.name));
      if (!inCategory.length) return null;
      list.push(...inCategory);
      return el("section", {}, el("h2", {}, `${category.label} (${inCategory.length})`), el("div", { class: "grid" }, inCategory.map(card)));
    });
    count.textContent = plural(list.length, "véhicule");
    results.replaceChildren(...groups.filter(Boolean));
    if (!list.length) results.append(el("p", {}, "Aucun véhicule trouvé. Essaie un autre nom ou retire un filtre."));
  };

  const set = (key, value) => {
    filter[key] = value;
    render();
  };
  const select = (key, all, items) =>
    el("select", { "aria-label": all, onchange: (e) => set(key, e.target.value) },
      el("option", { value: "" }, all),
      items.map((item) => el("option", { value: item.id, selected: filter[key] === item.id }, item.label)));

  render();
  show(el("div", {},
    el("div", { class: "filters" },
      el("input", { type: "search", class: "field", placeholder: "Rechercher un nom ou un alias", "aria-label": "Rechercher", value: filter.query, oninput: (e) => set("query", e.target.value) }),
      select("category", "Toutes catégories", CATEGORIES.filter((c) => VEHICLES.some((v) => v.category === c.id))),
      select("country", "Tous pays", COUNTRIES)),
    count, results), "cards", () => home());
  if (restore) window.scrollTo(0, filter.scrollY);
}

// origin : écran à retrouver quand la fiche n'est pas ouverte depuis la Révision (voir keepScreen).
function sheet(v, list, origin) {
  const index = list.indexOf(v);
  const images = imagesOf(v);
  const main = photoImg(images[0], v.name);
  const photo = zoomPhoto(main);
  const thumbs = images.length > 1
    ? el("div", { class: "thumbs" }, images.map((path, i) =>
        el("button", { type: "button", "aria-label": `Photo ${i + 1}`, "aria-pressed": String(i === 0), onclick: (e) => {
          main.src = path;
          photo.classList.remove("zoom");
          e.currentTarget.parentNode.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === e.currentTarget)));
        } }, thumbImg(path, "", { loading: "lazy" }))))
    : null;

  const specs = SPEC_FIELDS.filter(([key]) => v.specs && v.specs[key]).map(([key, label]) => [
    el("dt", {}, key === "autonomie" && RANGE_CATEGORIES.includes(v.category) ? "Portée" : label),
    el("dd", {}, v.specs[key]),
  ]);
  const aliases = v.aliases && v.aliases.length ? "Aussi appelé " + v.aliases.join(", ") : "";

  const back = origin ? origin.back : () => cards(true);
  const nav = [button(origin ? origin.label : "Toutes les fiches", back, origin ? "btn--primary" : "")];
  if (list.length > 1) {
    const previous = button("Précédent", () => sheet(list[index - 1], list, origin));
    const next = button("Suivant", () => sheet(list[index + 1], list, origin));
    previous.disabled = index <= 0;
    next.disabled = index === list.length - 1;
    nav.push(previous, el("span", { class: "muted position" }, `${index + 1} / ${list.length}`), next);
  }

  show(el("div", {},
    el("div", { class: "actions" }, nav),
    el("h1", { class: "sheet-title" }, v.name),
    el("p", { class: "muted" }, [labelOf(CATEGORIES, v.category), labelOf(COUNTRIES, v.country), aliases].filter(Boolean).join(" · ")),
    el("div", { class: "sheet-cols" },
      el("div", {}, photo, thumbs),
      specs.length ? el("dl", { class: "facts" }, specs) : el("p", { class: "muted" }, "Caractéristiques à compléter."))), origin ? origin.name : "cards", back);
}
