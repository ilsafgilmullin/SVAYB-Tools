#!/usr/bin/env python3
"""Set public URLs and optional Yandex verification metadata before publishing."""
from pathlib import Path
from urllib.parse import urlsplit
import html
import os
import re
import sys
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
base = os.environ.get("SITE_BASE_URL", "").strip().rstrip("/")
verification = os.environ.get("YANDEX_VERIFICATION_CODE", "").strip()

try:
    parsed = urlsplit(base)
except ValueError:
    sys.exit("SITE_BASE_URL is not a valid URL.")
if (parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password
        or parsed.query or parsed.fragment or not parsed.hostname.endswith((".sourcecraft.site", ".gitverse.site"))):
    sys.exit("SITE_BASE_URL must be an HTTPS SourceCraft or GitVerse Pages URL, including its repository path if present.")
if parsed.path and not re.fullmatch(r"(?:/[A-Za-z0-9._~-]+)+", parsed.path):
    sys.exit("SITE_BASE_URL path contains unsupported characters.")
if verification and not re.fullmatch(r"[A-Za-z0-9_-]{4,200}", verification):
    sys.exit("YANDEX_VERIFICATION_CODE contains unsupported characters.")

home = base + "/"
trip = base + "/trip/"
robots = ROOT / "robots.txt"
robots.write_text(f"User-agent: *\nAllow: /\nSitemap: {base}/sitemap.xml\n", encoding="utf-8")

ns = "http://www.sitemaps.org/schemas/sitemap/0.9"
ET.register_namespace("", ns)
urlset = ET.Element(f"{{{ns}}}urlset")
for loc in (home, trip):
    url = ET.SubElement(urlset, f"{{{ns}}}url")
    ET.SubElement(url, f"{{{ns}}}loc").text = loc
ET.ElementTree(urlset).write(ROOT / "sitemap.xml", encoding="utf-8", xml_declaration=True)

def upsert_tag(document: str, pattern: str, tag: str) -> str:
    if re.search(pattern, document, re.I):
        return re.sub(pattern, tag, document, count=1, flags=re.I)
    match = re.search(r"</head\s*>", document, re.I)
    if not match:
        sys.exit("Could not find </head> while updating page metadata.")
    return document[:match.start()] + tag + "\n" + document[match.start():]

for rel, canonical in (("index.html", home), ("trip/index.html", trip)):
    path = ROOT / rel
    document = path.read_text(encoding="utf-8")
    escaped = html.escape(canonical, quote=True)
    document = upsert_tag(document, r"<link\b(?=[^>]*\brel=['\"]canonical['\"])[^>]*>",
                          f'<link rel="canonical" href="{escaped}">')
    document = upsert_tag(document, r"<meta\b(?=[^>]*\bproperty=['\"]og:url['\"])[^>]*>",
                          f'<meta property="og:url" content="{escaped}">')
    if verification:
        code = html.escape(verification, quote=True)
        document = upsert_tag(document, r"<meta\b(?=[^>]*\bname=['\"]yandex-verification['\"])[^>]*>",
                              f'<meta name="yandex-verification" content="{code}">')
    path.write_text(document, encoding="utf-8")

print(f"Configured canonical URLs for {parsed.netloc}{parsed.path}")
print("Yandex meta tag:", "updated" if verification else "not supplied (site URL/robots/sitemap only)")
