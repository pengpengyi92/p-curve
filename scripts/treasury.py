"""US Treasury nominal par daily feed. No requests at import time."""
from datetime import date
from http.client import HTTPException
import re
from time import sleep
from urllib.error import HTTPError
from urllib.request import build_opener, HTTPRedirectHandler
from xml.etree import ElementTree as ET

CATALOG = "https://catalog.data.gov/dataset/interest-rate-statistics-daily-treasury-yield-curve-rates"
BASE = "https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml"
DATA = "http://schemas.microsoft.com/ado/2007/08/dataservices"
D, M, A = "{" + DATA + "}", "{" + DATA + "/metadata}", "{http://www.w3.org/2005/Atom}"
LIMIT = 1_000_000
GRID = {f"BC_{str(t).replace('.', '_')}MONTH": (f"{t}M", t / 12) for t in (1, 1.5, 2, 3, 4, 6)}
GRID.update({f"BC_{t}YEAR": (f"{t}Y", t) for t in (1, 2, 3, 5, 7, 10, 20, 30)})


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def download(url, *, opener=None, wait=sleep):
    opener = opener or build_opener(NoRedirect)
    for attempt in range(3):
        try:
            with opener.open(url, timeout=10) as response:
                if response.status != 200 or response.geturl() != url:
                    raise ValueError("unexpected Treasury response")
                return response.read(LIMIT + 1)
        except (OSError, HTTPException) as exc:
            if isinstance(exc, HTTPError) and exc.code not in (408, 429, 500, 502, 503, 504):
                raise OSError("Treasury HTTP failure") from exc
            if attempt == 2:
                raise OSError("Treasury unavailable") from exc
            wait(0.5 * (2 ** attempt))


def rate(element):
    if element is None:
        return None
    text = (element.text or "").strip()
    null = element.get(M + "null")
    if null == "true" and not text:
        return None
    if null not in (None, "false") or len(element) or not re.fullmatch(r"[+-]?\d+(?:\.\d+)?", text):
        raise ValueError("invalid source rate")
    value = float(text)
    if not -100 <= value <= 100:
        raise ValueError("out of bounds")
    return value


class Treasury:
    source_id = "us-treasury-daily-par"
    market = "ust"
    currency = "USD"
    curve_type = "US Treasury nominal daily par yield curve"
    units = "percent_per_annum"
    compounding = "Bond-equivalent yield, simple annualization on a semiannual basis; not APY."
    rights = {"status": "APPROVED_PUBLIC_DISPLAY", "source_url": CATALOG,
              "reason": "Data.gov lists this Treasury dataset under CC0 1.0. Daily observations only."}
    group = "developed/united-states"

    @staticmethod
    def url(month):
        return f"{BASE}?data=daily_treasury_yield_curve&field_tdr_date_value_month={month:%Y%m}"

    @staticmethod
    def parse(raw, month, retrieved):
        if not 0 < len(raw) <= LIMIT or b"\0" in raw or b"<!" in raw:
            raise ValueError("invalid XML size or markup")
        try:
            feed = ET.fromstring(raw.decode("utf-8-sig"))
        except ET.ParseError as exc:
            raise ValueError("invalid XML") from exc
        if (feed.tag != A + "feed" or feed.findtext(A + "title") != "DailyTreasuryYieldCurveRateData"
                or feed.find(A + "link[@rel='next']") is not None):
            raise ValueError("unexpected or truncated feed")
        rows = {}
        entries = feed.findall(A + "entry")
        if len(entries) > 31:
            raise ValueError("not a monthly response")
        for entry in entries:
            props = entry.findall(A + "content/" + M + "properties")
            if len(props) != 1:
                raise ValueError("missing or duplicate properties")
            fields = {e.tag.removeprefix(D): e for e in props[0]}
            if (len(fields) != len(props[0]) or any(not e.tag.startswith(D) for e in props[0])
                    or "NEW_DATE" not in fields or not GRID.keys() & fields.keys()
                    or any(k.startswith("BC_") and k not in GRID and k != "BC_30YEARDISPLAY"
                           for k in fields)):
                raise ValueError("review the Treasury schema")
            stamp = fields["NEW_DATE"].text or ""
            if not re.fullmatch(r"\d{4}-\d\d-\d\dT00:00:00", stamp):
                raise ValueError("invalid observation timestamp")
            day = date.fromisoformat(stamp[:10])
            if (day.replace(day=1) != month.replace(day=1) or day in rows
                    or day > retrieved.date() or day.weekday() > 4):
                raise ValueError("misdated or duplicate observation")
            nodes = [dict(tenor=t, years=y, yield_pct=rate(fields.get(k)))
                     for k, (t, y) in GRID.items()]
            if not any(n["yield_pct"] is not None for n in nodes):
                raise ValueError("observation has no rates")
            # Atom updated is a feed timestamp, not a point-in-time release time.
            rows[day] = {"published_at": None, "nodes": nodes}
        return rows
