# Read-only tests: sign-out origin check, CSRF on mutating APIs, new super-admin route gating (NO DB writes)
import os
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/") or os.environ["APP_URL"].rstrip("/")
HOST = BASE_URL.split("://", 1)[1]


# Sign-out: same-origin POST -> 303 to "/" on public host
def test_signout_same_origin_redirects():
    r = requests.post(f"{BASE_URL}/auth/signout", headers={"Origin": BASE_URL}, allow_redirects=False, timeout=15)
    assert r.status_code == 303, r.text
    loc = r.headers["location"]
    assert "localhost" not in loc, loc
    assert loc.rstrip("/") in (BASE_URL, "") or loc == "/", loc


def test_signout_form_content_type_same_origin():
    r = requests.post(f"{BASE_URL}/auth/signout", headers={"Origin": BASE_URL, "Content-Type": "application/x-www-form-urlencoded"},
                      data="", allow_redirects=False, timeout=15)
    assert r.status_code == 303


def test_signout_follow_lands_home():
    r = requests.post(f"{BASE_URL}/auth/signout", headers={"Origin": BASE_URL}, allow_redirects=True, timeout=20)
    assert r.status_code == 200
    assert r.url.rstrip("/") == BASE_URL


def test_signout_foreign_origin_blocked():
    r = requests.post(f"{BASE_URL}/auth/signout", headers={"Origin": "https://evil.com"}, allow_redirects=False, timeout=15)
    assert r.status_code == 403
    assert r.json()["error"] == "Cross-origin request blocked."


def test_signout_no_origin_blocked():
    r = requests.post(f"{BASE_URL}/auth/signout", allow_redirects=False, timeout=15)
    assert r.status_code == 403


def test_signout_null_origin_blocked():
    r = requests.post(f"{BASE_URL}/auth/signout", headers={"Origin": "null"}, allow_redirects=False, timeout=15)
    assert r.status_code == 403


def test_signout_lookalike_origin_blocked():
    r = requests.post(f"{BASE_URL}/auth/signout", headers={"Origin": f"https://{HOST}.evil.com"}, allow_redirects=False, timeout=15)
    assert r.status_code == 403


def test_signout_get_not_allowed():
    r = requests.get(f"{BASE_URL}/auth/signout", allow_redirects=False, timeout=15)
    assert r.status_code == 405


# Mutating APIs: foreign origin 403, same-origin anonymous 401
@pytest.mark.parametrize("path", ["/api/invites/create", "/api/fcm/register"])
def test_api_foreign_origin_403(path):
    r = requests.post(f"{BASE_URL}{path}", json={}, headers={"Origin": "https://evil.com"}, timeout=15)
    assert r.status_code == 403
    assert "Cross-origin" in r.json()["error"]


@pytest.mark.parametrize("path", ["/api/invites/create", "/api/fcm/register"])
def test_api_anonymous_401(path):
    r = requests.post(f"{BASE_URL}{path}", json={"email": "x@y.com", "role": "FACULTY"}, headers={"Origin": BASE_URL}, timeout=15)
    assert r.status_code == 401


# New super-admin routes gated
@pytest.mark.parametrize("path", ["/super-admin/colleges", "/super-admin/invite", "/super-admin/universities"])
def test_super_admin_routes_gated(path):
    r = requests.get(f"{BASE_URL}{path}", allow_redirects=False, timeout=15)
    assert r.status_code in (302, 307)
    assert f"/login?next=" in r.headers["location"]
    assert "localhost" not in r.headers["location"]
