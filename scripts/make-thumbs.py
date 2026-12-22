#!/usr/bin/env python3
"""Crée les miniatures (400 px max, WebP) de toutes les photos : thumbs/<categorie>/<photo>.webp.

Le déploiement les génère automatiquement ; elles ne sont pas versionnées. En local c'est facultatif
(sans miniature, le site affiche la photo entière) : python scripts/make-thumbs.py  (Pillow requis)
"""
import os
import sys

from PIL import Image, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE = os.path.join(ROOT, "img")
TARGET = os.path.join(ROOT, "thumbs")
MAX_SIDE = 400
EXTENSIONS = (".jpg", ".jpeg", ".jfif", ".png", ".webp", ".avif")

made = skipped = failed = 0
for folder, _, files in os.walk(SOURCE):
    for name in files:
        if not name.lower().endswith(EXTENSIONS):
            continue
        source = os.path.join(folder, name)
        # L'extension d'origine est conservée : « x.jpg » et « x.png » ne se confondent pas.
        target = os.path.join(TARGET, os.path.relpath(source, SOURCE)) + ".webp"
        if os.path.exists(target) and os.path.getmtime(target) >= os.path.getmtime(source):
            skipped += 1
            continue
        try:
            with Image.open(source) as original:
                image = ImageOps.exif_transpose(original)
                image.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
                if image.mode not in ("RGB", "RGBA"):
                    image = image.convert("RGBA" if "transparency" in image.info else "RGB")
                os.makedirs(os.path.dirname(target), exist_ok=True)
                image.save(target, "WEBP", quality=72, method=6)
            made += 1
        except Exception as error:  # une photo illisible ne bloque pas : le site affichera l'originale
            failed += 1
            print(f"miniature impossible : {os.path.relpath(source, ROOT)} ({error})", file=sys.stderr)

print(f"miniatures : {made} créées, {skipped} déjà à jour, {failed} en échec")
