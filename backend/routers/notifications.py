"""VTU Circulars & Notifications proxy router for CampusMate.

Fetches official circulars from vtu.ac.in server-side to avoid browser CORS
restrictions, caches recent results, and provides a resilient fallback feed.
"""

from datetime import datetime, timezone
from html import unescape
from html.parser import HTMLParser
import hashlib
import logging
import re
import time
import xml.etree.ElementTree as ET
from typing import List, Optional

from fastapi import APIRouter, Query
import requests

router = APIRouter(prefix="/api", tags=["notifications"])
logger = logging.getLogger(__name__)

VTU_CIRCULARS_URL = "https://vtu.ac.in/en/category/administration-circulars/"
VTU_CIRCULARS_FEED_URL = "https://vtu.ac.in/en/category/administration-circulars/feed/"
CACHE_TTL_SECONDS = 300  # 5 minutes

_CACHE = {
    "fetched_at_ts": 0.0,
    "fetched_at": None,
    "circulars": [],
    "status": "empty",
}

FALLBACK_CIRCULARS = [
    {
        "id": "vtu-admin-portal",
        "title": "VTU Administration Circulars — Official Portal",
        "date": "Official Feed",
        "published_iso": "",
        "url": VTU_CIRCULARS_URL,
        "pdf_url": VTU_CIRCULARS_URL,
        "category": "Administration Circular",
        "summary": "Live circulars could not be reached from this network. Open the official VTU Administration Circulars page directly.",
    },
    {
        "id": "vtu-exam-circulars",
        "title": "VTU Examination Circulars & Time Tables",
        "date": "Official Portal",
        "published_iso": "",
        "url": "https://vtu.ac.in/en/category/examination/",
        "pdf_url": "https://vtu.ac.in/en/category/examination/",
        "category": "Examination Circular",
        "summary": "Check VTU semester examination schedules, revaluation notifications, and hall ticket notices.",
    },
    {
        "id": "vtu-academic-calendar",
        "title": "VTU Academic Calendar & Regulations",
        "date": "Official Portal",
        "published_iso": "",
        "url": "https://vtu.ac.in/en/academic-calendar/",
        "pdf_url": "https://vtu.ac.in/en/academic-calendar/",
        "category": "Academic Circular",
        "summary": "View official VTU academic calendars, semester start/end dates, and CIE/SEE schedules.",
    },
]


class _VTUHtmlParser(HTMLParser):
    """Lightweight HTML parser for WordPress-style VTU circular listings."""

    def __init__(self):
        super().__init__()
        self.items: List[dict] = []
        self._in_article = False
        self._article_depth = 0
        self._current: Optional[dict] = None
        self._capture_title = False
        self._capture_date = False
        self._capture_excerpt = False
        self._title_buf: List[str] = []
        self._date_buf: List[str] = []
        self._excerpt_buf: List[str] = []
        self._current_heading = False

    def handle_starttag(self, tag, attrs):
        attr_dict = dict(attrs)
        cls = (attr_dict.get("class") or "").lower()

        if tag == "article":
            self._in_article = True
            self._article_depth = 1
            self._current = {
                "title": "",
                "date": "",
                "published_iso": attr_dict.get("datetime", ""),
                "url": "",
                "pdf_url": "",
                "category": "Administration Circular",
                "summary": "",
            }
            return

        if not self._in_article:
            return

        if tag in ("div", "section", "header", "footer"):
            self._article_depth += 1

        if tag in ("h1", "h2", "h3") and ("entry-title" in cls or "post-title" in cls or not self._current["title"]):
            self._current_heading = True

        if tag == "a" and self._current is not None:
            href = (attr_dict.get("href") or "").strip()
            if href and href.lower().endswith(".pdf") and not self._current["pdf_url"]:
                self._current["pdf_url"] = href
            if self._current_heading and href:
                if not self._current["url"]:
                    self._current["url"] = href
                self._capture_title = True
                self._title_buf = []

        if tag == "time" and self._current is not None:
            dt = (attr_dict.get("datetime") or "").strip()
            if dt and not self._current["published_iso"]:
                self._current["published_iso"] = dt
            self._capture_date = True
            self._date_buf = []
        elif tag in ("span", "div") and any(k in cls for k in ("posted-on", "entry-date", "date")) and not self._current["date"]:
            self._capture_date = True
            self._date_buf = []

        if tag == "p" and ("entry-summary" in cls or "excerpt" in cls or not self._current["summary"]):
            self._capture_excerpt = True
            self._excerpt_buf = []

    def handle_endtag(self, tag):
        if not self._in_article:
            return

        if tag == "a" and self._capture_title:
            self._capture_title = False
            title = " ".join("".join(self._title_buf).split())
            if title and self._current is not None and not self._current["title"]:
                self._current["title"] = unescape(title)

        if tag in ("h1", "h2", "h3"):
            self._current_heading = False

        if tag in ("time", "span", "div") and self._capture_date:
            self._capture_date = False
            date_text = " ".join("".join(self._date_buf).split())
            if date_text and self._current is not None and not self._current["date"]:
                self._current["date"] = unescape(date_text)

        if tag == "p" and self._capture_excerpt:
            self._capture_excerpt = False
            excerpt = " ".join("".join(self._excerpt_buf).split())
            if excerpt and self._current is not None and not self._current["summary"]:
                self._current["summary"] = unescape(excerpt)[:240]

        if tag == "article":
            if self._current and self._current["title"] and self._current["url"]:
                if not self._current["pdf_url"]:
                    self._current["pdf_url"] = self._current["url"]
                if not self._current["date"]:
                    self._current["date"] = self._current["published_iso"][:10] or "Recent"
                self._current["id"] = hashlib.sha1(
                    f"{self._current['title']}::{self._current['url']}".encode("utf-8")
                ).hexdigest()[:12]
                self.items.append(self._current)
            self._in_article = False
            self._current = None

    def handle_data(self, data):
        if not self._in_article:
            return
        if self._capture_title:
            self._title_buf.append(data)
        if self._capture_date:
            self._date_buf.append(data)
        if self._capture_excerpt:
            self._excerpt_buf.append(data)


def _parse_rss_feed(xml_text: str, limit: int = 12) -> List[dict]:
    items: List[dict] = []
    root = ET.fromstring(xml_text)
    for item in root.findall(".//item")[:limit]:
        title = unescape((item.findtext("title") or "").strip())
        link = (item.findtext("link") or "").strip()
        pub_date = (item.findtext("pubDate") or "").strip()
        desc_raw = item.findtext("description") or ""
        desc = unescape(re.sub(r"<[^>]+>", " ", desc_raw))
        desc = " ".join(desc.split())[:240]

        pdf_match = re.search(r'https?://[^\s"\'<>]+\.pdf', desc_raw, re.IGNORECASE)
        pdf_url = pdf_match.group(0) if pdf_match else link

        if title and link:
            items.append({
                "id": hashlib.sha1(f"{title}::{link}".encode("utf-8")).hexdigest()[:12],
                "title": title,
                "date": pub_date[:16] if pub_date else "Recent",
                "published_iso": pub_date,
                "url": link,
                "pdf_url": pdf_url,
                "category": "Administration Circular",
                "summary": desc,
            })
    return items


def _parse_html_fallback_links(html_text: str, limit: int = 12) -> List[dict]:
    """Regex fallback for non-standard WordPress themes on vtu.ac.in."""
    items: List[dict] = []
    seen = set()
    pattern = re.compile(
        r'<a[^>]+href=["\'](https?://vtu\.ac\.in/[^"\']+)["\'][^>]*>(.*?)</a>',
        re.IGNORECASE | re.DOTALL,
    )
    for href, inner in pattern.findall(html_text):
        clean_title = unescape(" ".join(re.sub(r"<[^>]+>", " ", inner).split()))
        if len(clean_title) < 12:
            continue
        lower_href = href.lower()
        if any(skip in lower_href for skip in ("/category/", "/tag/", "/author/", "/wp-content/themes/")):
            continue
        if not any(k in clean_title.lower() or k in lower_href for k in ("circular", "notification", "vtu", "exam", "calendar", "time", "revised", "ug", "pg", ".pdf")):
            continue
        if href in seen:
            continue
        seen.add(href)
        items.append({
            "id": hashlib.sha1(f"{clean_title}::{href}".encode("utf-8")).hexdigest()[:12],
            "title": clean_title[:200],
            "date": "Recent",
            "published_iso": "",
            "url": href,
            "pdf_url": href,
            "category": "Administration Circular",
            "summary": "",
        })
        if len(items) >= limit:
            break
    return items


def _fetch_live_circulars(limit: int = 10) -> List[dict]:
    headers = {
        "User-Agent": "Mozilla/5.0 (compatible; CampusMate-VTU-Portal/1.0)",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    }

    # 1. Try RSS feed first (structured XML with reliable dates & links)
    try:
        resp = requests.get(VTU_CIRCULARS_FEED_URL, headers=headers, timeout=8)
        if resp.ok and "<item>" in resp.text:
            parsed = _parse_rss_feed(resp.text, limit=limit)
            if parsed:
                return parsed
    except Exception as exc:
        logger.info(f"VTU RSS fetch skipped/failed: {exc}")

    # 2. Fall back to HTML page scraping
    resp = requests.get(VTU_CIRCULARS_URL, headers=headers, timeout=10)
    resp.raise_for_status()
    parser = _VTUHtmlParser()
    parser.feed(resp.text)
    if parser.items:
        return parser.items[:limit]

    # 3. Regex link extractor fallback
    return _parse_html_fallback_links(resp.text, limit=limit)


@router.get("/vtu-circulars")
def get_vtu_circulars(
    force: bool = Query(False, description="Bypass cache and fetch fresh circulars"),
    limit: int = Query(10, ge=1, le=25),
) -> dict:
    """Fetch official VTU administration circulars via server-side proxy."""
    now = time.time()
    if (
        not force
        and _CACHE["circulars"]
        and (now - _CACHE["fetched_at_ts"]) < CACHE_TTL_SECONDS
    ):
        return {
            "status": "cached",
            "source_url": VTU_CIRCULARS_URL,
            "fetched_at": _CACHE["fetched_at"],
            "circulars": _CACHE["circulars"][:limit],
            "error": None,
        }

    try:
        circulars = _fetch_live_circulars(limit=limit)
        if circulars:
            iso_now = datetime.now(timezone.utc).isoformat()
            _CACHE["fetched_at_ts"] = now
            _CACHE["fetched_at"] = iso_now
            _CACHE["circulars"] = circulars
            _CACHE["status"] = "live"
            return {
                "status": "live",
                "source_url": VTU_CIRCULARS_URL,
                "fetched_at": iso_now,
                "circulars": circulars[:limit],
                "error": None,
            }
        raise ValueError("No circular items parsed from VTU feed.")
    except Exception as exc:
        logger.warning(f"VTU live circular fetch failed: {exc}")
        if _CACHE["circulars"]:
            return {
                "status": "stale_cache",
                "source_url": VTU_CIRCULARS_URL,
                "fetched_at": _CACHE["fetched_at"],
                "circulars": _CACHE["circulars"][:limit],
                "error": f"Live fetch unavailable ({exc}); showing cached circulars.",
            }
        return {
            "status": "fallback",
            "source_url": VTU_CIRCULARS_URL,
            "fetched_at": datetime.now(timezone.utc).isoformat(),
            "circulars": FALLBACK_CIRCULARS[:limit],
            "error": f"Live fetch unavailable ({exc}); showing official VTU portal links.",
        }
