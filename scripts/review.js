// Révision : liste filtrable des véhicules et fiche détaillée de chacun (photos + caractéristiques).

const SPEC_FIELDS = [
  ["armementPrincipal", "Armement principal"],
  ["armementSecondaire", "Armement secondaire"],
  ["equipage", "Équipage"],
  ["masse", "Masse"],
  ["vitesse", "Vitesse max."],
  ["autonomie", "Autonomie"],
  ["utilisateurs", "Utilisateurs"],
];

// Pour ces catégories, le champ "autonomie" désigne une portée de tir, pas un rayon d'action.
const RANGE_CATEGORIES = ["artillerie", "lrm", "anti-char", "anti-aerien", "armement-leger"];

const review = { list: [], index: 0, scrollY: 0 };

function reviewLabel(list, id) {
  const item = list.find((entry) => entry.id === id);
  return item ? item.label : id;
}

function setImageWithFallback(imgEl, src) {
  imgEl.onerror = () => {
    imgEl.onerror = null;
    imgEl.src = "img/placeholder.svg";
  };
  imgEl.src = src;
}

function vehicleImages(vehicle) {
  return vehicle.images && vehicle.images.length ? vehicle.images : ["img/placeholder.svg"];
}

function filterReviewVehicles() {
  const query = normalize(document.getElementById("review-search").value);
  const category = document.getElementById("review-category").value;
  const country = document.getElementById("review-country").value;
  const ceitoOnly = document.getElementById("review-ceito").checked;
  return VEHICLES.filter(
    (v) =>
      (!category || v.category === category) &&
      (!country || v.country === country) &&
      (!ceitoOnly || CEITO_VEHICLE_IDS.includes(v.id)) &&
      (!query || normalize([v.name, ...(v.aliases || [])].join(" ")).includes(query))
  );
}

function createReviewCard(vehicle, index) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "review-card";
  card.addEventListener("click", () => openSheet(index));

  const img = document.createElement("img");
  img.loading = "lazy";
  img.alt = "";
  setImageWithFallback(img, vehicleImages(vehicle)[0]);

  const name = document.createElement("span");
  name.className = "review-card-name";
  name.textContent = vehicle.name;

  const meta = document.createElement("span");
  meta.className = "review-card-meta";
  meta.textContent = reviewLabel(COUNTRIES, vehicle.country);

  card.append(img, name, meta);
  return card;
}

// La liste affichée (dans l'ordre catégorie puis nom) sert aussi à l'enchaînement Précédent / Suivant des fiches.
function renderReviewList() {
  const container = document.getElementById("review-list");
  clearChildren(container);
  const matches = filterReviewVehicles();
  review.list = [];

  CATEGORIES.forEach((cat) => {
    const inCategory = matches.filter((v) => v.category === cat.id).sort((a, b) => a.name.localeCompare(b.name));
    if (!inCategory.length) return;

    const group = document.createElement("section");
    group.className = "review-group";
    const heading = document.createElement("h2");
    heading.className = "vehicle-picker-heading";
    heading.textContent = cat.label + " (" + inCategory.length + ")";
    const grid = document.createElement("div");
    grid.className = "review-grid";
    inCategory.forEach((vehicle) => {
      grid.appendChild(createReviewCard(vehicle, review.list.length));
      review.list.push(vehicle);
    });
    group.append(heading, grid);
    container.appendChild(group);
  });

  const n = review.list.length;
  document.getElementById("review-count").textContent = n + (n > 1 ? " véhicules" : " véhicule");
  document.getElementById("review-empty").classList.toggle("hidden", n > 0);
}

function showSheetImage(vehicle, imageIndex) {
  setImageWithFallback(document.getElementById("sheet-image"), vehicleImages(vehicle)[imageIndex]);
  document.querySelectorAll(".sheet-thumb").forEach((thumb, i) => {
    thumb.classList.toggle("sheet-thumb--active", i === imageIndex);
  });
}

function renderSheetSpecs(vehicle) {
  const dl = document.getElementById("sheet-specs");
  clearChildren(dl);
  const specs = vehicle.specs || {};
  SPEC_FIELDS.forEach(([key, label]) => {
    if (!specs[key]) return;
    const row = document.createElement("div");
    const dt = document.createElement("dt");
    dt.textContent = key === "autonomie" && RANGE_CATEGORIES.includes(vehicle.category) ? "Portée" : label;
    const dd = document.createElement("dd");
    dd.textContent = specs[key];
    row.append(dt, dd);
    dl.appendChild(row);
  });
  const empty = !dl.children.length;
  dl.classList.toggle("hidden", empty);
  document.getElementById("sheet-specs-empty").classList.toggle("hidden", !empty);
}

function openSheet(index) {
  if (document.getElementById("screen-review").classList.contains("screen--active")) {
    review.scrollY = window.scrollY;
  }
  review.index = index;
  const vehicle = review.list[index];

  document.getElementById("sheet-name").textContent = vehicle.name;
  document.getElementById("sheet-meta").textContent =
    reviewLabel(CATEGORIES, vehicle.category) + " · " + reviewLabel(COUNTRIES, vehicle.country);
  const aliases = document.getElementById("sheet-aliases");
  aliases.textContent = vehicle.aliases && vehicle.aliases.length ? "Aussi appelé : " + vehicle.aliases.join(", ") : "";
  aliases.classList.toggle("hidden", !aliases.textContent);

  document.getElementById("sheet-image").alt = vehicle.name;
  const thumbs = document.getElementById("sheet-thumbs");
  clearChildren(thumbs);
  const images = vehicleImages(vehicle);
  if (images.length > 1) {
    images.forEach((src, i) => {
      const thumb = document.createElement("button");
      thumb.type = "button";
      thumb.className = "sheet-thumb";
      thumb.setAttribute("aria-label", "Photo " + (i + 1));
      const img = document.createElement("img");
      img.alt = "";
      setImageWithFallback(img, src);
      thumb.appendChild(img);
      thumb.addEventListener("click", () => showSheetImage(vehicle, i));
      thumbs.appendChild(thumb);
    });
  }
  thumbs.classList.toggle("hidden", images.length <= 1);
  showSheetImage(vehicle, 0);
  renderSheetSpecs(vehicle);

  document.getElementById("btn-sheet-prev").disabled = index === 0;
  document.getElementById("btn-sheet-next").disabled = index === review.list.length - 1;
  document.getElementById("sheet-position").textContent = index + 1 + " / " + review.list.length;

  showScreen("sheet");
  window.scrollTo(0, 0);
}

function initReview() {
  const reviewBtn = document.getElementById("btn-review");
  const categorySelect = document.getElementById("review-category");
  const countrySelect = document.getElementById("review-country");

  reviewBtn.disabled = true;
  onDataReady(() => {
    CATEGORIES.filter((c) => VEHICLES.some((v) => v.category === c.id)).forEach((c) => {
      categorySelect.add(new Option(c.label, c.id));
    });
    COUNTRIES.forEach((c) => countrySelect.add(new Option(c.label, c.id)));
    renderReviewList();
    reviewBtn.disabled = false;
  });

  reviewBtn.addEventListener("click", () => {
    showScreen("review");
    window.scrollTo(0, 0);
  });
  document.getElementById("btn-review-home").addEventListener("click", () => {
    showScreen("menu");
    window.scrollTo(0, 0);
  });
  document.getElementById("btn-sheet-back").addEventListener("click", () => {
    showScreen("review");
    window.scrollTo(0, review.scrollY);
  });
  document.getElementById("btn-sheet-prev").addEventListener("click", () => openSheet(review.index - 1));
  document.getElementById("btn-sheet-next").addEventListener("click", () => openSheet(review.index + 1));

  document.getElementById("review-search").addEventListener("input", renderReviewList);
  [categorySelect, countrySelect, document.getElementById("review-ceito")].forEach((el) => {
    el.addEventListener("change", renderReviewList);
  });
}

document.addEventListener("DOMContentLoaded", initReview);
