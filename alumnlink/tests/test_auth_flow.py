# Read-only tests for OAuth code forwarding, callback errors and login role chooser (NO DB writes)
import os
import re
import pytest
import requests

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/") or os.environ["APP_URL"].rstrip("/")


# Middleware: ?code on any page forwards to /auth/callback
@pytest.mark.parametrize("path", ["/", "/login", "/jobs", "/dashboard"])
def test_code_forward(path):
    r = requests.get(f"{BASE_URL}{path}?code=abc", allow_redirects=False, timeout=15)
    assert r.status_code == 307
    loc = r.headers["location"]
    assert "/auth/callback?code=abc" in loc, loc


# API routes are not hijacked by code forward
def test_api_not_forwarded():
    r = requests.get(f"{BASE_URL}/api/health?code=abc", allow_redirects=False, timeout=15)
    assert r.status_code == 200


# Invalid code -> /login?error=exchange on the same public host
def test_callback_invalid_code():
    r = requests.get(f"{BASE_URL}/auth/callback?code=abc", allow_redirects=False, timeout=15)
    assert r.status_code in (302, 307)
    loc = r.headers["location"]
    assert "/login?error=exchange" in loc, loc
    assert "localhost" not in loc, f"callback redirects to localhost: {loc}"


def test_callback_missing_code():
    r = requests.get(f"{BASE_URL}/auth/callback", allow_redirects=False, timeout=15)
    assert "/login?error=missing_code" in r.headers["location"]


# Full chain: /?code=abc ends on login error page
def test_full_chain_shows_error():
    r = requests.get(f"{BASE_URL}/?code=abc", timeout=20)
    assert r.status_code == 200
    assert "/login" in r.url and "error=exchange" in r.url
    assert 'data-testid="login-error"' in r.text


# Login role chooser SSR
@pytest.mark.parametrize("as_,needle", [("student", "Choose your college"), ("alumni", "Choose your college"), ("staff", "invite-only")])
def test_login_role_hint(as_, needle):
    r = requests.get(f"{BASE_URL}/login?as={as_}", timeout=15)
    assert r.status_code == 200
    for k in ("student", "alumni", "staff"):
        assert f'data-testid="login-role-{k}"' in r.text
    m = re.search(r'data-testid="login-role-hint"[^>]*>([^<]+)<', r.text)
    assert m and needle in m.group(1)
    checked = re.search(r'aria-checked="true"[^>]*data-testid="login-role-(\w+)"', r.text)
    assert checked and checked.group(1) == as_


# Onboarding anonymous -> /login
def test_role_select_anon():
    r = requests.get(f"{BASE_URL}/onboarding/role-select", allow_redirects=False, timeout=15)
    assert r.status_code in (302, 307)
    assert "/login" in r.headers["location"]
