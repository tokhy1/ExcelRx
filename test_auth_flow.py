import json, re, time, uuid, quopri
from pathlib import Path
from playwright.sync_api import sync_playwright, APIRequestContext, Playwright, Browser, BrowserContext, Page

API_BASE = "http://localhost:4000/api/v1"
MAILHOG_API = "http://localhost:8025/api/v2"

def generate_email():
    return f"test_{uuid.uuid4().hex[:8]}@example.com"

def get_csrf_token(page: Page) -> str:
    """Fetch CSRF token and let Playwright store the cookie."""
    resp = page.request.get(f"{API_BASE}/auth/csrf-token")
    data = resp.json()
    return data["token"]

def poll_mailhog(page: Page, email: str, subject_keyword: str, timeout: int = 30) -> str:
    """Poll MailHog for a message containing `subject_keyword` and return the token from the URL in the body.
    Raises if not found within `timeout` seconds.
    """
    deadline = time.time() + timeout
    while time.time() < deadline:
        resp = page.request.get(f"{MAILHOG_API}/search?kind=to&query={email}")
        data = resp.json()
        items = data.get("items") or []
        for msg in items:
            # MailHog returns headers with lists, e.g. {'Subject': ['Verify your ExcelRx account']}
            subject = msg.get("Content", {}).get("Headers", {}).get("Subject", [])
            if subject and subject_keyword.lower() in subject[0].lower():
                body = msg.get("Content", {}).get("Body", "")
                # MailHog returns the raw MIME part, which is quoted-printable
                # encoded (=3D for =, soft line breaks as =\n). Decode so that
                # the token URL is intact before extracting the token.
                try:
                    body = quopri.decodestring(body.encode("utf-8", "replace")).decode("utf-8", "replace")
                except Exception:
                    pass
                m = re.search(r"token=([A-Za-z0-9\-]+)", body)
                if m:
                    return m.group(1)
        time.sleep(1)
    raise RuntimeError(f"MailHog: no email with subject containing '{subject_keyword}' for {email}")

def register_user(page: Page, email: str, password: str, csrf_token: str) -> None:
    payload = {
        "email": email,
        "password": password,
        "firstName": "Test",
        "lastName": "User",
    }
    headers = {"x-csrf-token": csrf_token, "Content-Type": "application/json"}
    resp = page.request.post(f"{API_BASE}/auth/register", data=json.dumps(payload), headers=headers)
    if resp.status != 201:
        raise RuntimeError(f"Register failed: {resp.status} {resp.text()}")

def verify_email(page: Page, token: str) -> None:
    resp = page.request.post(f"{API_BASE}/auth/verify-email", data=json.dumps({"token": token}), headers={"Content-Type": "application/json"})
    if resp.status != 200:
        raise RuntimeError(f"Verify email failed: {resp.status} {resp.text()}")

def login_user(page: Page, email: str, password: str, csrf_token: str) -> dict:
    payload = {"email": email, "password": password}
    headers = {"x-csrf-token": csrf_token, "Content-Type": "application/json"}
    resp = page.request.post(f"{API_BASE}/auth/login", data=json.dumps(payload), headers=headers)
    if resp.status != 200:
        raise RuntimeError(f"Login failed: {resp.status} {resp.text()}")
    return resp.json()

def logout_user(page: Page, csrf_token: str, access_token: str, sess_id: str = None) -> None:
    # Authenticated endpoint: send Bearer JWT + CSRF header (cookie is sent automatically).
    headers = {"x-csrf-token": csrf_token, "Authorization": f"Bearer {access_token}"}
    resp = page.request.post(f"{API_BASE}/auth/logout", headers=headers)
    if resp.status != 200:
        raise RuntimeError(f"Logout failed: {resp.status} {resp.text()}")

def refresh_token(page: Page, csrf_token: str) -> dict:
    headers = {"x-csrf-token": csrf_token}
    resp = page.request.post(f"{API_BASE}/auth/refresh", data=json.dumps({}), headers=headers)
    try:
        data = resp.json()
    except Exception:
        data = None
    return {"status": resp.status, "data": data}

def forgot_password(page: Page, email: str, csrf_token: str) -> None:
    payload = {"email": email}
    headers = {"x-csrf-token": csrf_token, "Content-Type": "application/json"}
    resp = page.request.post(f"{API_BASE}/auth/forgot-password", data=json.dumps(payload), headers=headers)
    if resp.status != 200:
        raise RuntimeError(f"Forgot password failed: {resp.status} {resp.text()}")

def reset_password(page: Page, token: str, new_password: str, csrf_token: str) -> None:
    payload = {"token": token, "password": new_password}
    headers = {"x-csrf-token": csrf_token, "Content-Type": "application/json"}
    resp = page.request.post(f"{API_BASE}/auth/reset-password", data=json.dumps(payload), headers=headers)
    if resp.status != 200:
        raise RuntimeError(f"Reset password failed: {resp.status} {resp.text()}")

def main():
    email = generate_email()
    password = "StrongPass123!"
    new_password = "NewStrongPass123!"
    print(f"Testing flow for {email}")

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context()
        page = context.new_page()
        # 1) CSRF token
        csrf = get_csrf_token(page)
        # 2) Register
        register_user(page, email, password, csrf)
        print("[OK] Registered")
        # 3) Verify email (poll MailHog)
        verification_token = poll_mailhog(page, email, "Verify your ExcelRx account")
        verify_email(page, verification_token)
        print("[OK] Email verified")
        # 4) Login
        login_res = login_user(page, email, password, csrf)
        print("[OK] Logged in, got access token", login_res.get("accessToken")[:8])
        # 5) Logout (needs CSRF header)
        logout_user(page, csrf, login_res["accessToken"])
        print("[OK] Logged out")
        # 6) Refresh should now fail (no refresh cookie)
        refresh_res = refresh_token(page, csrf)
        print(f"Refresh attempt after logout: status {refresh_res['status']}")
        # 7) Forgot password
        forgot_password(page, email, csrf)
        print("[OK] Forgot password request sent")
        reset_token = poll_mailhog(page, email, "Reset your ExcelRx password")
        reset_password(page, reset_token, new_password, csrf)
        print("[OK] Password reset")
        # 8) Login with new password
        login_res2 = login_user(page, email, new_password, csrf)
        print("[OK] Re-login with new password succeeded")
        browser.close()

if __name__ == "__main__":
    main()
