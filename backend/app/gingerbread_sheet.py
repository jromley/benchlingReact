"""Reads and writes the gingerbread contest Google Sheet.

The sheet does all the scoring with its own formulas (Ballots status, Teams
averages, places). This module only reads those results and writes the score
cells of a ballot row. The Rubric tab decides how many categories there are:
Ballots and Teams have one column for each.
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

TEAMS_FIRST_ROW = 4
TEAMS_LAST_ROW = 19  # 16 participant slots, each with its scoring formulas already in place
TEAMS_RANGE = f"Teams!{TEAMS_FIRST_ROW}:{TEAMS_LAST_ROW}"
RUBRIC_RANGE = "Rubric!A3:G"  # header, categories, a Total row, then a heading and the contest rules
BALLOTS_FIRST_ROW = 5
BALLOTS_LAST_ROW = 504  # 500 ballots; the sheet has formulas and dropdowns down to this row
BALLOTS_RANGE = f"Ballots!{BALLOTS_FIRST_ROW}:{BALLOTS_LAST_ROW}"
CACHE_SECONDS = 15


class SheetNotConfigured(Exception):
    pass


class BallotsFull(Exception):
    pass


class CategoriesChanged(Exception):
    pass


class ParticipantsFull(Exception):
    pass


class ParticipantExists(Exception):
    pass


class ParticipantNotFound(Exception):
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


def _parse_rubric(rows: list[list]) -> tuple[list[str], list[dict], list[str]]:
    """Split the Rubric tab into level names, categories and contest rules."""
    header, *rows = [_pad(row, 7) for row in rows]
    total_row = next(i for i, row in enumerate(rows) if str(row[0]).strip() == "Total")
    categories = [
        {
            "name": str(name),
            "max": _number(max_points) or 0,
            "description": str(description),
            "levels": [str(level) for level in levels],
        }
        for name, max_points, description, *levels in rows[:total_row]
    ]
    _heading, *rules = [str(row[0]).strip() for row in rows[total_row + 1:] if str(row[0]).strip()] or [""]
    return [str(name) for name in header[3:]], categories, rules


def _ballot_cells(row: int, category_count: int) -> str:
    """The typed-in cells of a ballot: judge, house and scores, but not the Total and Status formulas."""
    return f"Ballots!A{row}:{chr(ord('B') + category_count)}{row}"


def _parse_ballots(rows: list[list], category_count: int) -> list[dict]:
    ballots = []
    for offset, row in enumerate(rows):
        judge, house, *scores, total, status = _pad(row, category_count + 4)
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
            {"row": row_number, "judge": "", "house": "", "scores": [None] * category_count,
             "total": None, "status": ""}
        )
    return ballots


def _load() -> dict:
    teams, rubric, ballot_rows = _batch_get([TEAMS_RANGE, RUBRIC_RANGE, BALLOTS_RANGE])
    level_names, categories, rules = _parse_rubric(rubric)

    builders = []
    for offset, row in enumerate(teams):
        name, house_name, theme, received, judged, *_category_avgs, total, place = _pad(row, len(categories) + 7)
        if not str(name).strip():
            continue
        builders.append(
            {
                "row": TEAMS_FIRST_ROW + offset,
                "name": str(name).strip(),
                "house_name": str(house_name),
                "theme": str(theme),
                "ballots_received": _number(received) or 0,
                "houses_judged": _number(judged) or 0,
                "total": _number(total),
                "place": _number(place),
            }
        )

    ballots = _parse_ballots(ballot_rows, len(categories))
    return {
        "builders": builders,
        "categories": categories,
        "ballots": ballots,
        "level_names": level_names,
        "rules": rules,
        "ballots_counted": sum(1 for b in ballots if b["status"] == "Counted"),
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
        contest = get_contest(fresh=True)
        ballots = contest["ballots"]
        if len(scores) != len(contest["categories"]):
            raise CategoriesChanged()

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

        cell_range = _ballot_cells(row, len(scores))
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
    older one start counting again. The Total and Status formulas stay in place.
    """
    with _lock:
        contest = get_contest(fresh=True)
        ballots = contest["ballots"]
        rows = [b["row"] for b in ballots if b["judge"] == judge and b["house"] == house]
        if not rows:
            return 0

        _clear([_ballot_cells(row, len(contest["categories"])) for row in rows])
        get_contest(fresh=True)
        return len(rows)


def _clear(ranges: list[str]) -> None:
    res = _session().post(_url("/values:batchClear"), json={"ranges": ranges}, timeout=15)
    res.raise_for_status()


def find_builder(builders: list[dict], name: str) -> dict | None:
    """Match a participant by name, ignoring case and extra spaces."""
    wanted = " ".join(name.split()).casefold()
    return next((b for b in builders if b["name"].casefold() == wanted), None)


def add_participant(name: str) -> dict:
    """Put a new participant in the first empty slot on the Teams tab."""
    with _lock:
        builders = get_contest(fresh=True)["builders"]
        if find_builder(builders, name):
            raise ParticipantExists()

        taken = {b["row"] for b in builders}
        row = next((r for r in range(TEAMS_FIRST_ROW, TEAMS_LAST_ROW + 1) if r not in taken), None)
        if row is None:
            raise ParticipantsFull()

        cell = f"Teams!A{row}"
        res = _session().put(
            _url(f"/values/{quote(cell)}"),
            params={"valueInputOption": "RAW"},
            json={"range": cell, "majorDimension": "ROWS", "values": [[name]]},
            timeout=15,
        )
        res.raise_for_status()
        get_contest(fresh=True)
        return {"name": name, "row": row}


def remove_participant(name: str) -> dict:
    """Take a participant off the Teams tab, along with every ballot they're part of.

    Clears the ballots they cast and the ballots for their house. Left in place, those
    would keep counting toward the leaderboard with no visible participant behind them.
    Only name, house name and theme (A-C) are cleared on Teams, so the row's formulas
    stay ready for the next person added.
    """
    with _lock:
        contest = get_contest(fresh=True)
        builder = find_builder(contest["builders"], name)
        if builder is None:
            raise ParticipantNotFound()

        stored = builder["name"]
        ballot_rows = [
            b["row"] for b in contest["ballots"] if stored in (b["judge"], b["house"])
        ]
        _clear(
            [f"Teams!A{builder['row']}:C{builder['row']}"]
            + [_ballot_cells(row, len(contest["categories"])) for row in ballot_rows]
        )
        get_contest(fresh=True)
        return {"name": stored, "ballots_cleared": len(ballot_rows)}
