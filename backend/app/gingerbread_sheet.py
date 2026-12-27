"""Reads and writes the gingerbread contest Google Sheet.

The sheet does all the scoring with its own formulas (Ballots status, Teams
averages, places). This module only reads those results and writes the six
score cells of a ballot row.
"""

import base64
import json
import threading
import time
from functools import lru_cache
from urllib.parse import quote

from google.auth.transport.requests import AuthorizedSession
from google.oauth2 import service_account

from app.config import settings

SHEETS_API = "https://sheets.googleapis.com/v4/spreadsheets"
SCOPES = ["https://www.googleapis.com/auth/spreadsheets"]

TEAMS_RANGE = "Teams!A4:M19"
RUBRIC_RANGE = "Rubric!A4:G9"
JUDGES_PER_HOUSE_RANGE = "Rubric!B17"
LEVEL_NAMES_RANGE = "Rubric!D3:G3"
RULES_RANGE = "Rubric!A13:A16"  # the "How scoring works" lines
BALLOTS_FIRST_ROW = 5
BALLOTS_LAST_ROW = 65
BALLOTS_RANGE = f"Ballots!A{BALLOTS_FIRST_ROW}:J{BALLOTS_LAST_ROW}"
CATEGORY_COUNT = 6
CACHE_SECONDS = 15


class SheetNotConfigured(Exception):
    pass


class BallotsFull(Exception):
    pass


_cache: dict = {"at": 0.0, "data": None}
_lock = threading.Lock()  # serializes writes so two new ballots never claim the same empty row


@lru_cache(maxsize=1)
def _session() -> AuthorizedSession:
    raw = settings.google_service_account_json.strip()
    if not raw:
        raise SheetNotConfigured("GOOGLE_SERVICE_ACCOUNT_JSON is not set")
    info = json.loads(raw if raw.startswith("{") else base64.b64decode(raw))
    creds = service_account.Credentials.from_service_account_info(info, scopes=SCOPES)
    return AuthorizedSession(creds)


def _url(suffix: str) -> str:
    return f"{SHEETS_API}/{settings.gingerbread_sheet_id}{suffix}"


def _batch_get(ranges: list[str]) -> list[list[list]]:
    res = _session().get(
        _url("/values:batchGet"),
        params={"ranges": ranges, "valueRenderOption": "UNFORMATTED_VALUE"},
        timeout=15,
    )
    res.raise_for_status()
    return [vr.get("values", []) for vr in res.json()["valueRanges"]]


def _pad(row: list, width: int) -> list:
    return row + [""] * (width - len(row))


def _number(value):
    return value if isinstance(value, (int, float)) and not isinstance(value, bool) else None


def _parse_ballots(rows: list[list]) -> list[dict]:
    ballots = []
    for offset, row in enumerate(rows):
        judge, house, *scores, total, status = _pad(row, 10)
        ballots.append(
            {
                "row": BALLOTS_FIRST_ROW + offset,
                "judge": str(judge).strip(),
                "house": str(house).strip(),
                "scores": [_number(s) for s in scores],
                "total": _number(total),
                "status": str(status),
            }
        )
    # The value range stops at the last non-empty row, so add the trailing empty rows back.
    for row_number in range(BALLOTS_FIRST_ROW + len(rows), BALLOTS_LAST_ROW + 1):
        ballots.append(
            {"row": row_number, "judge": "", "house": "", "scores": [None] * CATEGORY_COUNT,
             "total": None, "status": ""}
        )
    return ballots


def _load() -> dict:
    teams, rubric, judges_per_house, ballot_rows, level_names, rules = _batch_get(
        [TEAMS_RANGE, RUBRIC_RANGE, JUDGES_PER_HOUSE_RANGE, BALLOTS_RANGE,
         LEVEL_NAMES_RANGE, RULES_RANGE]
    )

    builders = []
    for row in teams:
        name, house_name, theme, received, judged, *_category_avgs, total, place = _pad(row, 13)
        if not str(name).strip():
            continue
        builders.append(
            {
                "name": str(name).strip(),
                "house_name": str(house_name),
                "theme": str(theme),
                "ballots_received": _number(received) or 0,
                "houses_judged": _number(judged) or 0,
                "total": _number(total),
                "place": _number(place),
            }
        )

    categories = []
    for row in rubric:
        name, max_points, description, *levels = _pad(row, 7)
        categories.append(
            {
                "name": str(name),
                "max": _number(max_points) or 0,
                "description": str(description),
                "levels": [str(level) for level in levels],
            }
        )

    per_house = _number(judges_per_house[0][0]) if judges_per_house and judges_per_house[0] else 3
    ballots = _parse_ballots(ballot_rows)
    return {
        "builders": builders,
        "categories": categories,
        "ballots": ballots,
        "judges_per_house": per_house,
        "level_names": [str(name) for name in (level_names[0] if level_names else [])],
        "rules": [str(row[0]).strip() for row in rules if row and str(row[0]).strip()],
        "ballots_counted": sum(1 for b in ballots if b["status"] == "Counted"),
        "ballots_expected": len(builders) * per_house,
    }


def get_contest(fresh: bool = False) -> dict:
    now = time.time()
    if fresh or _cache["data"] is None or now - _cache["at"] > CACHE_SECONDS:
        _cache["data"] = _load()
        _cache["at"] = now
    return _cache["data"]


def save_ballot(judge: str, house: str, scores: list[int | None]) -> dict:
    """Update the judge's latest ballot for this house, or start one in the next empty row."""
    with _lock:
        ballots = get_contest(fresh=True)["ballots"]

        existing = [b for b in ballots if b["judge"] == judge and b["house"] == house]
        if existing:
            row = existing[-1]["row"]  # the sheet only counts the latest one
        else:
            empty = next(
                (b for b in ballots
                 if not b["judge"] and not b["house"] and all(s is None for s in b["scores"])),
                None,
            )
            if empty is None:
                raise BallotsFull()
            row = empty["row"]

        cell_range = f"Ballots!A{row}:H{row}"
        values = [judge, house] + ["" if s is None else s for s in scores]
        res = _session().put(
            _url(f"/values/{quote(cell_range)}"),
            params={"valueInputOption": "RAW"},
            json={"range": cell_range, "majorDimension": "ROWS", "values": [values]},
            timeout=15,
        )
        res.raise_for_status()

        updated = get_contest(fresh=True)["ballots"]
        return next(b for b in updated if b["row"] == row)


def clear_ballot(judge: str, house: str) -> int:
    """Clear every ballot this judge has for this house, so none of them counts.

    Clears all of them, not only the latest: clearing just the latest would let an
    older one start counting again. Only columns A-H are cleared; the Total and
    Status formulas in I-J stay in place.
    """
    with _lock:
        ballots = get_contest(fresh=True)["ballots"]
        rows = [b["row"] for b in ballots if b["judge"] == judge and b["house"] == house]
        if not rows:
            return 0

        res = _session().post(
            _url("/values:batchClear"),
            json={"ranges": [f"Ballots!A{row}:H{row}" for row in rows]},
            timeout=15,
        )
        res.raise_for_status()
        get_contest(fresh=True)
        return len(rows)
