#!/usr/bin/env python3
"""Create the AlumnLink team in Indus (Sarvam Managed Agents).

One agent — "AlumnLink Team Lead" — with the 11 specialist agents attached as
inline sub-agents, so the lead can delegate with delegate_task.

Usage:
    export SARVAM_API_KEY="your-key"          # from the Sarvam dashboard
    python3 indus-agents/create_indus_agents.py            # create or update + deploy
    python3 indus-agents/create_indus_agents.py --dry-run  # write payload.json only

The key is read from the environment and never written to disk.
"""
import argparse
import json
import os
import sys
import urllib.error
import urllib.request
from pathlib import Path

BASE = "https://chat.sarvamclaw.sarvam.ai"
HERE = Path(__file__).resolve().parent
AGENT_NAME = "AlumnLink Team Lead"

# Order the lead sees its sub-agents in: the delivery flow from CLAUDE.md.
ORDER = [
    "product-manager", "architect", "ui-designer", "frontend-dev", "backend-dev",
    "qa-tester", "code-reviewer", "security-auditor", "performance-engineer",
    "devops", "tech-writer",
]

SETTINGS = {
    "version": 1,
    "model": "deepseekv4.1-flash-1017",
    "reasoning": "medium",
    "temperature": 0.2,
    "max_output_tokens": 8000,
    "limits": {
        "max_turns": 60,
        "max_tool_calls_per_turn": 100,
        "max_tokens_per_turn": 500000,
    },
    "builtin_tools": {
        "web_search": True,
        "sandbox": True,
        "code_mode": True,
        "todo": True,
        "schedules": False,
        "clarify": True,
        "subagents": True,
    },
}


def parse_md(path: Path):
    """Read a small markdown file with --- front matter."""
    text = path.read_text(encoding="utf-8").strip()
    meta = {}
    body = text
    if text.startswith("---"):
        _, fm, body = text.split("---", 2)
        for line in fm.strip().splitlines():
            if ":" in line:
                k, v = line.split(":", 1)
                meta[k.strip()] = v.strip()
        body = body.strip()
    return meta, body


def build_payload():
    lead_meta, lead_body = parse_md(HERE / "team-lead.md")
    subagents = []
    for path in sorted((HERE / "agents").glob("*.md")):
        meta, body = parse_md(path)
        subagents.append(
            {
                "name": meta.get("name", path.stem),
                "description": meta.get("description", ""),
                "instructions": body,
            }
        )
    subagents.sort(
        key=lambda s: ORDER.index(s["name"]) if s["name"] in ORDER else len(ORDER)
    )
    settings = dict(SETTINGS)
    settings["subagents"] = subagents
    return {
        "name": AGENT_NAME,
        "instructions": lead_body,
        "settings": settings,
    }


def call(method, path, body=None, key=None):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method)
    req.add_header("Authorization", "Bearer " + key)
    req.add_header("X-Panja-Origin", "managed_agents")
    if data is not None:
        req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=120) as res:
            raw = res.read().decode() or "{}"
            return res.status, json.loads(raw)
    except urllib.error.HTTPError as e:
        raw = e.read().decode()
        try:
            return e.code, json.loads(raw)
        except ValueError:
            return e.code, {"error": raw}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true", help="write payload.json and stop")
    args = ap.parse_args()

    payload = build_payload()
    (HERE / "payload.json").write_text(json.dumps(payload, indent=2), encoding="utf-8")
    subs = payload["settings"]["subagents"]
    print(f"Built payload: 1 lead + {len(subs)} sub-agents -> {HERE / 'payload.json'}")
    if args.dry_run:
        for s in subs:
            print("  -", s["name"], "—", s["description"])
        return

    key = os.environ.get("SARVAM_API_KEY")
    if not key:
        sys.exit("SARVAM_API_KEY is not set. Export it, then run again.")

    status, listing = call("GET", "/v2/agents?limit=100", key=key)
    if status != 200:
        sys.exit(f"Could not list agents ({status}): {listing}")

    existing = next(
        (a for a in listing.get("data", []) if a.get("name") == AGENT_NAME), None
    )

    if existing:
        agent_id = existing["id"]
        print(f"Found existing agent {agent_id} — updating it")
        status, res = call(
            "PUT", f"/v1/agents/{agent_id}/instructions",
            {"instructions": payload["instructions"]}, key=key,
        )
        if status >= 300:
            print("  instructions update failed:", status, res)
        status, res = call(
            "PATCH", f"/v2/agents/{agent_id}",
            {"name": AGENT_NAME, "settings": payload["settings"]}, key=key,
        )
        if status >= 300:
            print("  settings update failed:", status, res)
            print("  -> update the settings (sub-agents) once in the Indus UI, then rerun")
    else:
        status, res = call("POST", "/v2/agents", payload, key=key)
        if status >= 300:
            sys.exit(f"Create failed ({status}): {res}")
        agent_id = res["id"]
        print(f"Created agent {agent_id}")

    status, res = call(
        "POST", f"/v2/agents/{agent_id}/versions", {"note": "AlumnLink team setup"}, key=key
    )
    if status >= 300:
        print("  version save failed:", status, res)
    status, res = call("POST", f"/v2/agents/{agent_id}/deploy", {}, key=key)
    if status >= 300:
        print("  deploy failed:", status, res)
    else:
        print("Deployed.")

    print(f"\nAgent id: {agent_id}")
    print("Open Indus -> Agents, pick 'AlumnLink Team Lead', connect the GitHub connector,")
    print("and upload PROJECT_CONTEXT.md + alumnlink/docs/ as knowledge for the lead.")


if __name__ == "__main__":
    main()
