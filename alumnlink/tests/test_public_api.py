# Read-only regression tests for AlumnLink public endpoints (NO DB writes - live Supabase)
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/") or os.environ["APP_URL"].rstrip("/")
EXPECTED_STAT_KEYS = {"verified_users", "universities", "colleges", "open_jobs", "upcoming_events", "connections"}


# Health
def test_health():
    r = requests.get(f"{BASE_URL}/api/health", timeout=15)
    assert r.status_code == 200 and r.json()["ok"] is True


# Stats contract must match PublicStats type used by landing page
def test_stats_keys_match_frontend_contract():
    r = requests.get(f"{BASE_URL}/api/stats", timeout=15)
    assert r.status_code == 200
    stats = r.json()["stats"]
    assert stats is not None
    assert EXPECTED_STAT_KEYS.issubset(stats.keys()), f"live public_stats() returned {list(stats.keys())}"
    assert all(isinstance(stats[k], int) for k in EXPECTED_STAT_KEYS)


# Security headers
def test_security_headers():
    h = requests.get(f"{BASE_URL}/", timeout=15).headers
    assert "content-security-policy" in h and "frame-ancestors 'none'" in h["content-security-policy"]
    assert "strict-transport-security" in h
    assert h.get("x-frame-options") == "DENY"


# Invite create rejects anonymous/cross-origin
@pytest.mark.parametrize("origin,expected", [(None, 403), ("https://evil.com", 403), ("SELF", 401)])
def test_invite_create_rejected(origin, expected):
    headers = {"Content-Type": "application/json"}
    if origin == "SELF":
        headers["Origin"] = BASE_URL
    elif origin:
        headers["Origin"] = origin
    r = requests.post(f"{BASE_URL}/api/invites/create", json={}, headers=headers, timeout=15)
    assert r.status_code == expected
    assert "error" in r.json()


# Protected routes redirect anonymous to /login
@pytest.mark.parametrize("path", ["/dashboard", "/feed", "/mentorship", "/super-admin/universities"])
def test_protected_redirect(path):
    r = requests.get(f"{BASE_URL}{path}", allow_redirects=False, timeout=15)
    assert r.status_code in (302, 307)
    assert "/login?next=" in r.headers["location"]


# Public pages render
@pytest.mark.parametrize("path", ["/", "/login", "/jobs", "/events", "/directory"])
def test_public_pages(path):
    r = requests.get(f"{BASE_URL}{path}", timeout=15)
    assert r.status_code == 200
    assert "NaN" not in r.text.replace("NaN</", "X") or path != "/"


# Landing must never render NaN for stats
def test_landing_no_nan():
    r = requests.get(f"{BASE_URL}/", timeout=15)
    assert ">NaN<" not in r.text
