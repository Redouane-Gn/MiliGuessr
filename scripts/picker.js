// Écran « Choisir les véhicules » : pays, catégories entières ou véhicules un par un, avec recherche.

function picker() {
  let query = "";
  const play = button("", () => start(selection()), "btn--primary");
  // Ce qui est à l'écran : les véhicules des pays choisis qui répondent à la recherche.
  const visible = (v) => inLands(v) && (!query || searchText(v).includes(query));

  const refresh = () => {
    save();
    const total = selection().length;
    play.disabled = !total;
    play.textContent = total ? `Jouer avec ${plural(total, "véhicule")}` : "Aucun véhicule pour ces pays";
    groups.forEach((g) => {
      const shown = g.list.filter(visible);
      const n = shown.filter((v) => chosen.has(v.id)).length;
      g.node.hidden = !shown.length;
      g.all.checked = n > 0 && n === shown.length;
      g.all.indeterminate = n > 0 && n < shown.length;
      g.count.textContent = `${n}/${shown.length}`;
      g.list.forEach((v, i) => {
        g.items[i].hidden = !visible(v);
        g.boxes[i].checked = chosen.has(v.id);
      });
    });
    empty.hidden = groups.some((g) => !g.node.hidden);
  };
  const toggle = (list, on) => {
    list.forEach((v) => (on ? chosen.add(v.id) : chosen.delete(v.id)));
    refresh();
  };

  const groups = CATEGORIES.map((category) => {
    const list = VEHICLES.filter((v) => v.category === category.id).sort((a, b) => a.name.localeCompare(b.name));
    if (!list.length) return null;
    const all = el("input", { type: "checkbox", "aria-label": `Tout prendre : ${category.label}`, onchange: (e) => toggle(list.filter(visible), e.target.checked) });
    const count = el("span", { class: "muted" });
    const boxes = list.map((v) => el("input", { type: "checkbox", onchange: (e) => toggle([v], e.target.checked) }));
    const items = list.map((v, i) => el("label", { class: "pick" }, boxes[i], v.name));
    const details = el("details", {}, el("summary", {}, category.label, " ", count), el("div", { class: "picks" }, items));
    return { list, all, count, boxes, items, details, node: el("div", { class: "group" }, all, details) };
  }).filter(Boolean);

  const countries = el("div", { class: "lands", role: "group", "aria-label": "Pays" },
    COUNTRIES.filter((c) => VEHICLES.some((v) => v.country === c.id)).map((c) =>
      el("button", { type: "button", class: "chip", "aria-pressed": String(lands.has(c.id)), onclick: (e) => {
        if (!lands.delete(c.id)) lands.add(c.id);
        e.currentTarget.setAttribute("aria-pressed", String(lands.has(c.id)));
        refresh();
      } }, c.label)));

  const search = el("input", { type: "search", class: "field", placeholder: "Chercher un véhicule", "aria-label": "Chercher un véhicule", oninput: (e) => {
    query = normalize(e.target.value);
    groups.forEach((g) => (g.details.open = Boolean(query)));
    refresh();
  } });
  const empty = el("p", { class: "muted" }, "Aucun véhicule trouvé. Essaie un autre nom.");

  const reset = () => {
    chosen.clear();
    lands.clear();
    countries.querySelectorAll(".chip").forEach((b) => b.setAttribute("aria-pressed", "false"));
    refresh();
  };

  refresh();
  show(el("div", { class: "picker" },
    el("h1", {}, "Choisis tes véhicules"),
    el("h2", {}, "Pays"), el("p", { class: "muted" }, "Aucun pays coché : tous les pays."), countries,
    el("h2", {}, "Véhicules"), el("p", { class: "muted" }, "Coche une catégorie entière, ou ouvre-la pour choisir un par un. Rien de coché : tous."),
    search, groups.map((g) => g.node), empty,
    el("div", { class: "picker-bar" }, button("Retour", () => home()), button("Tout effacer", reset), play)), "home", () => home());
}
