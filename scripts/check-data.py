#!/usr/bin/env python3
"""Vérifie la cohérence des données de MiliGuessr (vehicles.json, catégories, pays, photos, mode CEITO).

Usage : python scripts/check-data.py
Code de sortie 1 s'il y a au moins une ERREUR (le déploiement GitHub Pages est alors bloqué),
0 sinon. Les AVERTISSEMENTS sont affichés mais ne bloquent rien.
"""
import json
import os
import re
import subprocess
import sys
import unicodedata
from collections import Counter, defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
sys.stdout.reconfigure(encoding="utf-8")

SPEC_KEYS = {"armementPrincipal", "armementSecondaire", "equipage", "masse", "vitesse", "autonomie", "utilisateurs"}
VEHICLE_KEYS = {"id", "name", "category", "country", "images", "aliases", "specs"}
HEAVY_IMAGE_BYTES = 1_500_000


def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def norm(text):  # identique à normalize() de scripts/utils.js
    text = unicodedata.normalize("NFD", text)
    text = re.sub("[̀-ͯ]", "", text).strip().lower()
    text = re.sub(r"[-_]", " ", text)
    return re.sub(r"\s+", " ", text)


errors = defaultdict(list)
warnings = defaultdict(list)

vehicles = load("scripts/vehicles.json")
category_ids = {c["id"] for c in load("scripts/categories.json")}
country_ids = {c["id"] for c in load("scripts/countries.json")}

try:
    tracked = set(subprocess.run(["git", "ls-files", "-z"], capture_output=True, check=True).stdout.decode("utf-8").split("\0"))
except (OSError, subprocess.CalledProcessError):
    tracked = None  # pas de dépôt git : on saute la vérification de casse

ids = Counter()
names = defaultdict(list)
photo_owner = defaultdict(set)

for v in vehicles:
    vid = v.get("id", "?")
    ids[vid] += 1
    names[norm(v.get("name", ""))].append(vid)
    for key in v:
        if key not in VEHICLE_KEYS:
            warnings["clé inconnue dans un véhicule (ignorée)"].append(f"{vid}: {key}")
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", vid):
        errors["identifiant mal formé"].append(vid)
    name = v.get("name", "")
    if not name or name != name.strip() or "  " in name:
        errors["nom vide ou avec espaces parasites"].append(vid)
    if v.get("category") not in category_ids:
        errors["catégorie inconnue"].append(f"{vid}: {v.get('category')}")
    if v.get("country") not in country_ids:
        errors["pays inconnu"].append(f"{vid}: {v.get('country')}")

    images = v.get("images") or []
    if not images:
        errors["véhicule sans photo"].append(vid)
    if len(images) != len(set(images)):
        errors["photo listée deux fois"].append(vid)
    for path in images:
        photo_owner[path].add(vid)
        if not os.path.isfile(path):
            errors["fichier photo absent"].append(f"{vid}: {path}")
            continue
        if tracked is not None and path not in tracked:
            errors["photo non suivie par git (ou casse différente : 404 en ligne)"].append(f"{vid}: {path}")
        if os.path.getsize(path) > HEAVY_IMAGE_BYTES:
            warnings["photo de plus de 1,5 Mo (lente sur mobile)"].append(f"{path} ({os.path.getsize(path) // 1000} Ko)")

    aliases = v.get("aliases", [])
    if len({norm(a) for a in aliases}) != len(aliases):
        warnings["alias redondants"].append(f"{vid}: {aliases}")
    for alias in aliases:
        if not alias.strip() or alias != alias.strip():
            errors["alias vide ou avec espaces"].append(f"{vid}: {alias!r}")
        elif norm(alias) == norm(name):
            warnings["alias identique au nom"].append(f"{vid}: {alias}")
        elif len(norm(alias).replace(" ", "")) <= 2:
            warnings["alias de 2 caractères ou moins"].append(f"{vid} ({name}): {alias}")

    specs = v.get("specs")
    if not specs:
        warnings["véhicule sans caractéristiques"].append(vid)
    else:
        for key, value in specs.items():
            if key not in SPEC_KEYS:
                warnings["clé de specs inconnue (non affichée)"].append(f"{vid}: {key}")
            if not isinstance(value, str) or not value.strip():
                errors["valeur de specs vide ou non texte"].append(f"{vid}: {key}")

for vid, count in ids.items():
    if count > 1:
        errors["identifiant en double"].append(vid)
for name, owners in names.items():
    if len(owners) > 1:
        errors["nom en double"].append(f"{name}: {owners}")
for path, owners in photo_owner.items():
    if len(owners) > 1:
        warnings["photo partagée entre véhicules"].append(f"{path}: {sorted(owners)}")

# Une réponse écrite ne doit valoir que pour un seul véhicule.
forms = defaultdict(set)
for v in vehicles:
    for form in {norm(v["name"])} | {norm(a) for a in v.get("aliases", [])}:
        forms[form].add(v["name"])
for form, owners in sorted(forms.items()):
    if len(owners) > 1:
        errors["réponse ambiguë (valable pour plusieurs véhicules)"].append(f"'{form}' -> {sorted(owners)}")

# Mode CEITO : ids existants, sans doublon, et option « toute la liste » à jour.
with open("scripts/nav.js", encoding="utf-8") as f:
    block = re.search(r"CEITO_VEHICLE_IDS = \[(.*?)\];", f.read(), re.S).group(1)
ceito = re.findall(r'"([^"]+)"', block)
for cid in ceito:
    if cid not in ids:
        errors["CEITO : identifiant introuvable"].append(cid)
for cid, count in Counter(ceito).items():
    if count > 1:
        errors["CEITO : identifiant en double"].append(cid)
with open("index.html", encoding="utf-8") as f:
    option = re.search(r'<option value="(\d+)">\d+ \(toute la liste\)', f.read())
if not option or int(option.group(1)) != len(ceito):
    errors["CEITO : l'option « toute la liste » de index.html ne vaut pas " + str(len(ceito))].append(
        option.group(1) if option else "option absente"
    )

# Photos présentes sur le disque mais utilisées par aucun véhicule.
on_disk = [os.path.join(d, f).replace("\\", "/") for d, _, files in os.walk("img") for f in files]
for path in sorted(on_disk):
    if path not in photo_owner and not path.startswith("img/credits") and path not in ("img/placeholder.svg", "img/favicon.svg"):
        warnings["photo orpheline (aucun véhicule ne l'utilise)"].append(path)

print(f"{len(vehicles)} véhicules, {sum(len(v.get('images') or []) for v in vehicles)} photos, "
      f"{len(category_ids)} catégories, {len(country_ids)} pays, CEITO : {len(ceito)} véhicules")


def report(title, groups):
    for label, items in groups.items():
        print(f"[{title}] {label} ({len(items)})")
        for item in items[:15]:
            print("    ", item)
        if len(items) > 15:
            print(f"     … et {len(items) - 15} autres")


report("AVERTISSEMENT", warnings)
report("ERREUR", errors)
if errors:
    print("Vérification ÉCHOUÉE.")
    sys.exit(1)
print("Vérification réussie" + (" (avec avertissements)." if warnings else "."))
