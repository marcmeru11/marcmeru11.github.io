#!/usr/bin/env python3
"""Refresh public project metrics using configurable provider adapters.

To add another platform:
1. Implement a fetch_<provider>() adapter returning an integer metric.
2. Register it in ADAPTERS.
3. Add its host and display label to config/download_sources.json.
"""
from __future__ import annotations

import html
import json
import re
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parents[1]
PROJECTS_FILE = ROOT / "assets" / "proyects.json"
CONFIG_FILE = ROOT / "config" / "download_sources.json"
TIMEOUT_SECONDS = 30
USER_AGENT = "Mozilla/5.0 (compatible; MarcMeRuPortfolioMetrics/1.0)"

GAME_QUERY = """
query PortfolioGameId($domainName: String) {
  game(domainName: $domainName) { id domainName }
}
"""
MOD_QUERY = """
query PortfolioModDownloads($modId: ID!, $gameId: ID!) {
  mod(modId: $modId, gameId: $gameId) { id downloads }
}
"""


def get_text(url: str) -> str:
    request = urllib.request.Request(
        url, headers={"User-Agent": USER_AGENT, "Accept": "text/html,application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=TIMEOUT_SECONDS) as response:
            return response.read().decode("utf-8", errors="replace")
    except (urllib.error.URLError, TimeoutError) as error:
        raise RuntimeError(f"Could not fetch {url}: {error}") from error


def nexus_graphql(query: str, variables: dict) -> dict:
    payload = json.dumps({"query": query, "variables": variables}).encode("utf-8")
    request = urllib.request.Request(
        "https://api.nexusmods.com/v2/graphql",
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
    if result.get("errors") or not isinstance(result.get("data"), dict):
        raise RuntimeError("Invalid Nexus GraphQL response: " + json.dumps(result.get("errors", result)))
    return result["data"]


def fetch_nexus_mods(url: str) -> int:
    parsed = urlparse(url)
    match = re.fullmatch(r"/([a-zA-Z0-9_-]+)/mods/(\d+)/?", parsed.path)
    if not match:
        raise RuntimeError(f"Unsupported Nexus Mods URL: {url}")
    domain, mod_id = match.groups()
    game = nexus_graphql(GAME_QUERY, {"domainName": domain}).get("game")
    if not isinstance(game, dict) or game.get("id") is None:
        raise RuntimeError(f"Could not resolve Nexus game domain: {domain}")
    mod = nexus_graphql(
        MOD_QUERY, {"modId": mod_id, "gameId": str(game["id"])},
    ).get("mod")
    count = mod.get("downloads") if isinstance(mod, dict) else None
    if isinstance(count, bool) or not isinstance(count, int) or count < 0:
        raise RuntimeError(f"Invalid Nexus download count for mod {mod_id}: {count!r}")
    return count


class VisibleText(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.parts: list[str] = []

    def handle_data(self, data: str) -> None:
        self.parts.append(data)


def fetch_chrome_web_store(url: str) -> int:
    parsed = urlparse(url)
    match = re.search(r"/detail/(?:[^/]+/)?([a-p]{32})(?:/|$)", parsed.path)
    if not match:
        # The current Formulane URL is /detail/<extension-id>.
        match = re.search(r"/detail/([a-p]{32})(?:/|$)", parsed.path)
    if not match:
        raise RuntimeError(f"Could not identify Chrome extension ID from URL: {url}")
    page = get_text(f"https://chromewebstore.google.com/detail/{match.group(1)}")
    parser = VisibleText()
    parser.feed(page)
    visible = " ".join(html.unescape(part) for part in parser.parts)
    # The public listing's figure is an installed-user count, not lifetime downloads.
    counts = re.findall(r"(?<![\w])([\d,]+)\s+users?\b", visible, flags=re.IGNORECASE)
    if not counts:
        raise RuntimeError("Chrome Web Store listing did not expose a public user count")
    normalized = counts[0].replace(",", "")
    if not normalized.isdigit():
        raise RuntimeError(f"Invalid Chrome Web Store user count: {counts[0]!r}")
    return int(normalized)


ADAPTERS = {
    "nexus_mods": fetch_nexus_mods,
    "chrome_web_store": fetch_chrome_web_store,
}


def main() -> int:
    config = json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
    projects = json.loads(PROJECTS_FILE.read_text(encoding="utf-8"))
    if not isinstance(projects, list):
        raise RuntimeError("Project data must be a JSON array")

    providers = config.get("providers", {})
    targets: list[tuple[dict, str, dict, str]] = []
    for project in projects:
        link = project.get("link")
        if not isinstance(link, str) or not link:
            continue
        host = (urlparse(link).hostname or "").lower()
        for name, settings in providers.items():
            if not settings.get("enabled", False):
                continue
            if host in [item.lower() for item in settings.get("hosts", [])]:
                if name not in ADAPTERS:
                    raise RuntimeError(f"No adapter registered for configured provider: {name}")
                targets.append((project, name, settings, link))
                break

    if not targets:
        print("No configured project metrics found.")
        return 0

    # Fetch all metrics before writing anything, so failures cannot partially update JSON.
    fetched: list[tuple[dict, int, str]] = []
    errors: list[str] = []
    for project, provider, settings, link in targets:
        try:
            count = ADAPTERS[provider](link)
            fetched.append((project, count, settings.get("metric_label", "downloads")))
            print(f"Fetched {project.get('title')} ({provider}): {count:,}")
        except Exception as error:
            errors.append(f"{project.get('title')} ({provider}): {error}")

    if errors:
        raise RuntimeError("One or more providers failed; no project data was changed:\n- " + "\n- ".join(errors))

    checked_at = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    changed = False
    for project, count, label in fetched:
        if project.get("downloads") != count or project.get("downloadsLabel", "downloads") != label:
            project["downloads"] = count
            project["downloadsLabel"] = label
            project["downloadsUpdatedAt"] = checked_at
            changed = True

    if changed:
        PROJECTS_FILE.write_text(
            json.dumps(projects, ensure_ascii=False, indent=4) + "\n",
            encoding="utf-8",
        )
        print(f"Updated {PROJECTS_FILE.relative_to(ROOT)}")
    else:
        print("All configured metrics are already current; no commit is needed.")
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except Exception as error:
        print(f"ERROR: {error}", file=sys.stderr)
        raise SystemExit(1)
