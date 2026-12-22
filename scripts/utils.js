// Fonctions utilitaires : normalisation de texte, mélange aléatoire.

// Clé de comparaison : accents, majuscules, espaces, tirets, points et barres ne comptent pas
// (« t72b3 » et « T-72 B3 » désignent la même chose). Reprise par check-data.py.
function normalize(str) {
  return str
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[\s\-_./]+/g, "");
}

function isCorrectAnswer(inputText, vehicle) {
  const norm = normalize(inputText);
  const accepted = [vehicle.name, ...(vehicle.aliases || [])].map(normalize);
  return accepted.includes(norm);
}

function shuffle(array) {
  const result = array.slice();
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function clearChildren(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
}
