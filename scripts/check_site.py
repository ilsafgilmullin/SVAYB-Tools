#!/usr/bin/env python3
"""Dependency-free checks for SVAYB Tools static files."""
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
errors = []

for rel in ("index.html", "trip/index.html", "robots.txt", "sitemap.xml"):
    if not (ROOT / rel).is_file():
        errors.append(f"missing: {rel}")

site_config = ROOT / ".sourcecraft/sites.yaml"
if not site_config.is_file() or not re.search(r"(?m)^\s*ref:\s*main\s*$", site_config.read_text(encoding="utf-8")):
    errors.append(".sourcecraft/sites.yaml: SourceCraft Sites must publish the main branch")

for rel in ("index.html", "trip/index.html"):
    path = ROOT / rel
    if not path.exists():
        continue
    html = path.read_text(encoding="utf-8")
    if not re.search(r"<!doctype html>", html, re.I):
        errors.append(f"{rel}: doctype missing")
    if not re.search(r'<html\s+lang="ru"', html, re.I):
        errors.append(f"{rel}: Russian document language missing")
    if "<title>" not in html or 'name="description"' not in html:
        errors.append(f"{rel}: title or description missing")
    if 'name="viewport"' not in html:
        errors.append(f"{rel}: responsive viewport missing")
    # Only the exact public purchase link is permitted on the home page.
    checked_html = html
    if rel == "index.html":
        purchase_href = 'href="https://app.lava.top/products/8b0cf19b-5ecb-42d0-800c-8462332267cd"'
        if html.count(purchase_href) != 1 or not re.search(r'<a\b[^>]*\b' + re.escape(purchase_href) + r'[^>]*>', html):
            errors.append("index.html: expected one exact Trip Pro purchase anchor")
        checked_html = html.replace(purchase_href, "", 1)
    # Data URLs in the inline favicon are local and do not create a network dependency.
    urls = [u for u in re.findall(r"https?://[\w.-]+", checked_html) if u != "http://www.w3.org" and not u.endswith((".sourcecraft.site", ".gitverse.site"))]
    if urls:
        errors.append(f"{rel}: review embedded absolute URLs before publishing: {', '.join(urls)}")

try:
    tree = ET.parse(ROOT / "sitemap.xml")
    locs = [x.text or "" for x in tree.iter() if x.tag.endswith("}loc")]
    parsed = [urlsplit(x) for x in locs]
    if len(parsed) != 2 or any(u.scheme != "https" or not u.hostname or u.username or u.password or u.query or u.fragment for u in parsed):
        errors.append("sitemap.xml: expected two valid HTTPS URLs")
    elif len({u.netloc.lower() for u in parsed}) != 1:
        errors.append("sitemap.xml: expected home and Trip URLs on the same host")
    else:
        base_path = parsed[0].path.rstrip("/")
        expected_paths = {base_path + "/", base_path + "/trip/"}
        if {u.path for u in parsed} != expected_paths:
            errors.append("sitemap.xml: expected home and Trip URLs under the same site path")
        base = f"https://{parsed[0].netloc}{base_path}"
        robots = (ROOT / "robots.txt").read_text(encoding="utf-8")
        directives = [line.split(":", 1)[1].strip() for line in robots.splitlines() if line.lower().startswith("sitemap:")]
        if directives != [base + "/sitemap.xml"]:
            errors.append("robots.txt: Sitemap URL must match sitemap.xml host")
except (ET.ParseError, OSError) as exc:
    errors.append(f"sitemap.xml: invalid XML ({exc})")

trip = (ROOT / "trip/index.html").read_text(encoding="utf-8") if (ROOT / "trip/index.html").exists() else ""
for marker in ("localStorage", "svayb-trip-v1", "Скачать копию", "Открыть копию", "Печать / PDF", "function validate", "storageBlocked"):
    if marker not in trip:
        errors.append(f"trip/index.html: expected feature missing: {marker}")
if "Math.min(100,spent/s.budget*100)" not in trip:
    errors.append("trip/index.html: progress bar must be capped at 100 percent")

if errors:
    print("FAIL")
    print("\n".join(f"- {e}" for e in errors))
    sys.exit(1)
print("PASS: required pages, metadata, sitemap XML, and core Trip features found")
