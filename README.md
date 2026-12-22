# MiliGuessr

Quiz de reconnaissance de matériel militaire : une photo s'affiche, à vous de trouver le véhicule.
223 véhicules, 13 catégories, avec une fiche de révision pour chacun.

**▶ Jouer en ligne : https://redouane-gn.github.io/MiliGuessr/**

---

## Comment jouer

| Bouton | Ce qu'il fait |
|---|---|
| **Jouer** | Lance une série de 20 questions |
| **Choisir les véhicules** | Limite les séries à certains pays, catégories ou véhicules |
| **Revoir mes erreurs** | Rejoue les véhicules ratés (apparaît après une erreur) |
| **Révision** (onglet) | Montre les photos et les caractéristiques de chaque véhicule |

**Réglages** : 4 choix ou réponse écrite, nombre de questions (10 à 100, ou toute la sélection), chronomètre (5 à 60 s).

**Bon à savoir**
- Les véhicules ratés reviennent en premier.
- Dans **Révision**, la pastille passe au vert après deux bonnes réponses d'affilée.
- La progression reste sur l'appareil : le téléphone et l'ordinateur ont chacun la leur.
- En réponse écrite, les majuscules, accents, espaces et tirets ne comptent pas : « t72b3 » vaut « T-72 B3 ».
- Au clavier : **1** à **4** pour répondre, **Entrée** pour continuer.
- **Mode sombre** : suit le réglage de l'appareil ; le bouton en haut permet d'en changer.

---

## Lancer sur son ordinateur

1. Récupérer le projet (une seule fois) :
   ```bash
   git clone https://github.com/Redouane-Gn/MiliGuessr.git
   ```
2. Dans le dossier `MiliGuessr`, démarrer le serveur :
   - **Windows** : `powershell -ExecutionPolicy Bypass -File scripts\serve.ps1`
   - **Mac / Linux** : `python3 -m http.server 8000`
3. Ouvrir http://localhost:8000

`Ctrl + C` arrête le serveur. Un double-clic sur `index.html` ne fonctionne pas.

---

## Ajouter ou modifier un véhicule

L'éditeur fonctionne seulement sur votre ordinateur, avec **Chrome ou Edge**.

1. Lancez le site, puis cliquez sur **Éditer les véhicules** en bas de l'accueil.
2. Cliquez sur **Connecter le dossier du projet** et choisissez-le (c'est celui qui contient `index.html`).
3. Ajoutez ou modifiez le véhicule. Les photos sont copiées, renommées et allégées (1600 px au plus) automatiquement.
4. Vérifiez sur le site, puis publiez.

---

## Publier

```bash
git add -A
git commit -m "Ce qui a changé"
git push
```

Le site en ligne se met à jour tout seul, en quelques minutes (jusqu'à 10). L'éditeur n'est jamais publié.

---

## En cas de problème

| Problème | Solution |
|---|---|
| « Chargement… » ou « Impossible de charger les données » | Passez par le serveur (voir [ci-dessus](#lancer-sur-son-ordinateur)) |
| Une modification n'apparaît pas | Rechargez avec `Ctrl + F5` (Mac : `Cmd + Shift + R`) |
| L'éditeur refuse le dossier | Choisissez le dossier du projet, pas `scripts/` ni `img/` |
| Le site en ligne n'a pas changé | Sur GitHub, onglet **Actions** : le dernier déploiement doit avoir une coche verte |

---

## Détails techniques

Site statique en HTML, CSS et JavaScript, sans framework ni serveur applicatif.

<details>
<summary><b>Format d'un véhicule</b> (pour modifier à la main)</summary>

Mettez les photos dans `img/<categorie>/`, puis ajoutez une entrée dans `scripts/vehicles.json` :

```json
{
  "id": "leclerc",
  "name": "LECLERC",
  "category": "chars",
  "country": "france",
  "images": ["img/chars/leclerc.jpg", "img/chars/leclerc-2.jpg"],
  "aliases": ["AMX-56"],
  "specs": {
    "armementPrincipal": "Canon 120 mm CN120-26",
    "armementSecondaire": "Mitrailleuse 12,7 mm ; mitrailleuse 7,62 mm",
    "equipage": "3",
    "masse": "56,5 t",
    "vitesse": "71 km/h",
    "autonomie": "550 km (650 km avec réservoirs)",
    "utilisateurs": "France, Émirats arabes unis, Jordanie"
  }
}
```

- `id` : unique, en minuscules avec tirets.
- `category` et `country` : des `id` de `categories.json` et `countries.json`.
- `aliases` (facultatif) : autres réponses acceptées, par exemple « T72 » ou « HIND ». Évitez les fragments trop vagues (« A1 »).
- `specs` (facultatif) : texte libre avec les unités. Pour les armes (artillerie, LRM, antichar, antiaérien, armement léger), `autonomie` s'affiche comme **Portée**.

</details>

<details>
<summary><b>Contrôle des données et miniatures</b></summary>

```bash
python scripts/check-data.py
```

Signale les **erreurs** (photo absente, doublon, réponse valable pour deux véhicules…) et les **avertissements** (photo trop lourde…). Ce contrôle est refait à chaque publication : en cas d'erreur, rien n'est publié.

Les miniatures de la Révision sont créées à la publication. Pour les générer en local : `pip install pillow`, puis `python scripts/make-thumbs.py`.

</details>

<details>
<summary><b>Structure du projet</b></summary>

| Fichier ou dossier | Rôle |
|---|---|
| `index.html` | La page du site |
| `scripts/app.js` | Accueil, réglages, mémoire des réponses |
| `scripts/picker.js` | Choix des véhicules |
| `scripts/game.js` | Partie et bilan |
| `scripts/cards.js` | Révision et fiches |
| `scripts/data.js`, `utils.js` | Chargement des données, comparaison des réponses |
| `scripts/*.json` | Véhicules, catégories, pays |
| `editor.html`, `scripts/editor.js` | Éditeur (non publié) |
| `style/` | Apparence du site et de l'éditeur |
| `img/` | Photos |
| `.github/workflows/deploy.yml` | Publication automatique |

</details>

<details>
<summary><b>Réglage GitHub Pages</b> (pour un nouveau dépôt seulement)</summary>

**Settings → Pages → Deploy from a branch**, branche `gh-pages`, dossier `/ (root)`. La branche est créée à la première publication.

</details>

---

Powered by PRD-1RS.
