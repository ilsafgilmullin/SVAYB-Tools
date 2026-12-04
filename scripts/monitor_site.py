#!/usr/bin/env python3
"""Low-cost HTTP and SEO-readiness monitor for an already published static site."""
from html.parser import HTMLParser
from urllib.error import URLError, HTTPError
from urllib.request import Request, urlopen
from urllib.parse import urljoin
from pathlib import Path
import os, sys, xml.etree.ElementTree as ET

base = os.environ.get("SITE_URL", "").strip().rstrip("/")
if not base.startswith("https://"):
    print("Set SITE_URL to the published HTTPS base URL; no request made.")
    sys.exit(2)

class Metadata(HTMLParser):
    def __init__(self):
        super().__init__(); self.title=False; self.description=False; self.lang=False; self.viewport=False
    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        if tag=="html" and a.get("lang")=="ru": self.lang=True
        if tag=="meta" and a.get("name")=="description" and a.get("content"): self.description=True
        if tag=="meta" and a.get("name")=="viewport": self.viewport=True
    def handle_data(self,data):
        if data.strip() and self.get_starttag_text() and "<title" in self.get_starttag_text().lower(): self.title=True

def get(url):
    req=Request(url,headers={"User-Agent":"SVAYB-HealthCheck/0.1"})
    with urlopen(req,timeout=20) as res:
        body=res.read(500_000)
        if res.status != 200: raise RuntimeError(f"HTTP {res.status}: {url}")
        return body, res.headers.get("Content-Type","")

errors=[]
for path in ("", "trip/"):
    url=base+"/"+path
    try:
        body,ct=get(url)
        if "html" not in ct.lower(): errors.append(f"not HTML: {url} ({ct})")
        parser=Metadata(); parser.feed(body.decode("utf-8","replace"))
        for key in ("lang","description","viewport"):
            if not getattr(parser,key): errors.append(f"missing {key}: {url}")
        if b"<title" not in body.lower(): errors.append(f"missing title: {url}")
        print("OK page", url)
    except Exception as e: errors.append(f"page failed: {url}: {e}")

try:
    robots,_=get(base+"/robots.txt")
    text=robots.decode("utf-8","replace")
    line=next((x.split(":",1)[1].strip() for x in text.splitlines() if x.lower().startswith("sitemap:")),None)
    if not line: errors.append("robots.txt has no Sitemap directive")
    print("OK robots.txt")
except Exception as e: errors.append(f"robots failed: {e}")

try:
    xml,_=get(base+"/sitemap.xml")
    root=ET.fromstring(xml)
    locs=[e.text for e in root.iter() if e.tag.endswith("}loc") and e.text]
    if not locs: errors.append("sitemap.xml has no URL entries")
    if any("YOUR-ORGANIZATION" in x or "YOUR-REPOSITORY" in x for x in locs): errors.append("sitemap.xml still contains SourceCraft placeholder URL")
    for loc in locs:
        try: get(loc)
        except Exception as e: errors.append(f"sitemap URL failed: {loc}: {e}")
    print(f"OK sitemap.xml ({len(locs)} URLs)")
except Exception as e: errors.append(f"sitemap failed: {e}")

if errors:
    print("FAIL\n"+"\n".join("- "+e for e in errors)); sys.exit(1)
print("PASS: availability and SEO file checks complete. Search index coverage and visits require owner-authorized webmaster/analytics integrations.")
