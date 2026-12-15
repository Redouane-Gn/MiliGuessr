// Chargement des données du quiz depuis les fichiers JSON (scripts/categories.json,
// scripts/countries.json, scripts/vehicles.json). Ces fichiers sont aussi ceux que
// l'éditeur (editor.html) lit et modifie directement sur le disque.
// Nécessite un serveur local (voir README.md) : fetch() est bloqué en ouverture file://.

let CATEGORIES = [];
let COUNTRIES = [];
let VEHICLES = [];
let dataReady = false;
let dataFailed = false;

function onDataReady(callback) {
  if (dataReady) {
    callback();
  } else {
    document.addEventListener("data-ready", callback, { once: true });
  }
}

// Appelé si le chargement échoue (hors ligne, ouverture en file://, JSON invalide…).
function onDataError(callback) {
  if (dataFailed) {
    callback();
  } else {
    document.addEventListener("data-error", callback, { once: true });
  }
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(url + " : HTTP " + response.status);
  return response.json();
}

async function loadData() {
  try {
    const [categories, countries, vehicles] = await Promise.all([
      fetchJson("scripts/categories.json"),
      fetchJson("scripts/countries.json"),
      fetchJson("scripts/vehicles.json"),
    ]);
    CATEGORIES = categories;
    COUNTRIES = countries;
    VEHICLES = vehicles;
    dataReady = true;
    document.dispatchEvent(new Event("data-ready"));
  } catch (error) {
    console.error("Chargement des données impossible :", error);
    dataFailed = true;
    document.dispatchEvent(new Event("data-error"));
  }
}

loadData();
