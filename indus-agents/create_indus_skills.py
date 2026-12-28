#!/usr/bin/env python3
"""Create the AlumnLink skills in Indus (Sarvam Managed Agents) and attach
them to the "AlumnLink Team Lead" agent.

Usage:
    export SARVAM_API_KEY="your-key"
    python3 indus-agents/create_indus_skills.py --dry-run   # list what would be created
    python3 indus-agents/create_indus_skills.py             # create/update, attach, deploy

Skills are read from indus-agents/skills/*.md (--- name / description --- body).
Inline sub-agents run as the lead, so attaching the skills to the lead gives
every sub-agent the same know-how.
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


def parse_md(path: Path):
    text = path.read_text(encoding="utf-8").strip()
    if not text.startswith("---"):
        return {}, text
    _, fm, body = text.split("---", 2)
    meta = {}
    for line in fm.strip().splitlines():
        if ":" in line:
            k, v = line.split(":", 1)
            meta[k.strip()] = v.strip()
    return meta, body.strip()


def load_skills():
    out = []
    for path in sorted((HERE / "skills").glob("*.md")):
        meta, body = parse_md(path)
        out.append(
            {
                "name": meta.get("name", path.stem),
                "description": meta.get("description", ""),
                "body": body,
            }
        )
    return out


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
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    skills = load_skills()
    print(f"{len(skills)} skills in indus-agents/skills/")
    for s in skills:
        print(f"  - {s['name']}: {s['description']}")
    if args.dry_run:
        return

    key = os.environ.get("SARVAM_API_KEY")
    if not key:
        sys.exit("SARVAM_API_KEY is not set. Export it, then run again.")

    status, listing = call("GET", "/v2/skills?limit=100", key=key)
    if status != 200:
        sys.exit(f"Could not list skills ({status}): {listing}")
    existing = {s["name"]: s for s in listing.get("data", [])}

    status, agents = call("GET", "/v2/agents?limit=100", key=key)
    if status != 200:
        sys.exit(f"Could not list agents ({status}): {agents}")
    agent = next((a for a in agents.get("data", []) if a.get("name") == AGENT_NAME), None)
    if not agent:
        sys.exit(f"No agent named '{AGENT_NAME}'. Run create_indus_agents.py first.")
    agent_id = agent["id"]

    status, attached = call("GET", f"/v1/agents/{agent_id}/skills", key=key)
    attached_ids = {s.get("id") for s in (attached.get("data", []) if status == 200 else [])}

    for s in skills:
        found = existing.get(s["name"])
        if found:
            skill_id = found["id"]
            st, res = call(
                "PATCH", f"/v2/skills/{skill_id}",
                {"name": s["name"], "description": s["description"], "body": s["body"]},
                key=key,
            )
            print(("updated " if st < 300 else "update failed ") + s["name"], "" if st < 300 else res)
        else:
            st, res = call("POST", "/v2/skills", s, key=key)
            if st >= 300:
                print("create failed", s["name"], st, res)
                continue
            skill_id = res["id"]
            print("created", s["name"], skill_id)

        if skill_id not in attached_ids:
            st, res = call("POST", f"/v1/agents/{agent_id}/skills/{skill_id}", key=key)
            print("  attach" + ("" if st < 300 else f" failed {st} {res}"))

    st, res = call("POST", f"/v2/agents/{agent_id}/versions",
                   {"note": "Attach AlumnLink skills"}, key=key)
    if st >= 300:
        print("version save failed:", st, res)
    st, res = call("POST", f"/v2/agents/{agent_id}/deploy", {}, key=key)
    print("Deployed." if st < 300 else f"deploy failed: {st} {res}")


if __name__ == "__main__":
    main()
