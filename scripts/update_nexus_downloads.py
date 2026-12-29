#!/usr/bin/env python3
"""Refresh Nexus Mods download counters in the portfolio project data.

Uses the public Nexus Mods GraphQL v2 endpoint. The API is currently documented
as work in progress, so every response is validated and failures leave the
project data untouched.
"""
from __future__ import annotations

import json
import re
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
PROJECTS_FILE = ROOT / "assets" / "proyects.json"
API_URL = "https://api.nexusmods.com/v2/graphql"
USER_AGENT = "MarcMeRu-Portfolio/1.0 (scheduled download counter)"
TIMEOUT_SECONDS = 20

GAME_QUERY = """
query PortfolioGameId($domainName: String) {
  game(domainName: $domainName) {
    id
    domainName
  }
}
"""

MOD_QUERY = """
query PortfolioModDownloads($modId: ID!, $gameId: ID!) {
  mod(modId: $modId, gameId: $gameId) {
    id
    downloads
  }
}
"""


def graphql(query: str, variables: dict) -> dict:
    payload = json.dumps({"query": query, "variables": variables}).encode("utf-8")
    request = urllib.request.Request(
        API_URL,
        data=payload,
        headers={
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": USER_AGENT,
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:
            result = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        detail = error.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Nexus API returned HTTP {error.code}: {detail}") from error
    except (urllib.error.URLError, TimeoutError) as error:
        raise RuntimeError(f"Could not reach Nexus Mods API: {error}") from error
    except json.JSONDecodeError as error:
        raise RuntimeError("Nexus Mods API returned invalid JSON") from error

    if result.get("errors"):
        raise RuntimeError("Nexus GraphQL error: " + json.dumps(result["errors"]))
    if not isinstance(result.get("data"), dict):
        raise RuntimeError("Nexus API response did not contain GraphQL data")
    return result["data"]


def nexus_identity(project: dict) -> tuple[str, str] | None:
    link = project.get("link")
    if not isinstance(link, str) or not link:
        return None
    parsed = urlparse(link)
    if parsed.hostname not in {"nexusmods.com", "www.nexusmods.com"}:
        return None
    match = re.fullmatch(r"/([a-zA-Z0-9_-]+)/mods/(\d+)/?", parsed.path)
    if not match:
        return None
    return match.group(1), match.group(2)


def main() -> int:
    projects = json.loads(PROJECTS_FILE.read_text(encoding="utf-8"))
    targets = [(project, nexus_identity(project)) for project in projects]
    targets = [(project, identity) for project, identity in targets if identity]

    if not targets:
        print("No Nexus Mods projects found; nothing to update.")
        return 0

    # Fetch every counter before changing the file. A partial API failure must
    # never leave the portfolio JSON half-updated.
    game_ids: dict[str, str] = {}
    fetched: list[tuple[dict, int]] = []
    for project, identity in targets:
        assert identity is not None
        domain, mod_id = identity
        if domain not in game_ids:
            game_data = graphql(GAME_QUERY, {"domainName": domain}).get("game")
            if not isinstance(game_data, dict) or game_data.get("id") is None:
                raise RuntimeError(f"Could not resolve Nexus game domain: {domain}")
            game_ids[domain] = str(game_data["id"])

        mod_data = graphql(
            MOD_QUERY,
            {"modId": mod_id, "gameId": game_ids[domain]},
        ).get("mod")
        if not isinstance(mod_data, dict) or mod_data.get("downloads") is None:
            raise RuntimeError(
                f"No download count returned for project {project.get('title')} "
                f"(Nexus mod {mod_id})"
            )
        count = mod_data["downloads"]
        if isinstance(count, bool) or not isinstance(count, int) or count < 0:
            raise RuntimeError(f"Invalid download count for Nexus mod {mod_id}: {count!r}")
        fetched.append((project, count))

    checked_at = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    changed = False
    for project, count in fetched:
        if project.get("downloads") != count:
            project["downloads"] = count
            project["downloadsUpdatedAt"] = checked_at
            changed = True
            print(f"Updated {project.get('title')}: {count:,} downloads")
        else:
            print(f"Unchanged {project.get('title')}: {count:,} downloads")

    if changed:
        PROJECTS_FILE.write_text(
            json.dumps(projects, ensure_ascii=False, indent=4) + "\n",
            encoding="utf-8",
        )
        print(f"Updated {PROJECTS_FILE.relative_to(ROOT)}")
    else:
        print("All Nexus Mods counters are already current; no commit is needed.")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as error:
        print(f"ERROR: {error}", file=sys.stderr)
        raise SystemExit(1)
