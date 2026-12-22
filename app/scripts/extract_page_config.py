#!/usr/bin/env python3
"""Read the base map and the site navigation out of a live council page.
usage: extract_page_config.py <page.html> <base map out.json> <navigation out.json>"""
import html, json, re, sys
page, basemap_out, nav_out = sys.argv[1:]
text = open(page, encoding="utf-8").read()
payload = json.loads(re.search(r"const EMBEDDED_PAYLOAD = (\{.*?\});?\n", text)[1])
json.dump(payload["basemap"], open(basemap_out, "w"), separators=(",", ":"))
groups = []
for label, body in re.findall(r'<div class="site-nav-group" role="group" aria-label="([^"]+)">(.*?)</div>', text, re.S):
    links = re.findall(r'<a href="([^"]+)"[^>]*>(.*?)</a>', body)
    groups.append({"label": label, "links": [{"page": h, "label": html.unescape(t)} for h, t in links]})
json.dump(groups, open(nav_out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(sum(len(g["links"]) for g in groups), "links")
