"""Windows/Linux Playwright browser QA & smoke suite for RMS Stage 3.

Starts disposable MongoDB database, API (:5015), and Next.js (:3115) in one process
so sandbox cleanup terminates child servers automatically and leaves rms_dev untouched.
"""

from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import time
import traceback
import urllib.error
import urllib.request
from datetime import date, timedelta
from pathlib import Path
from typing import Any

from playwright.sync_api import Page, expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
API_DIR = ROOT / "apps" / "api"
WEB_DIR = ROOT / "apps" / "web"
CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"

API_PORT = 5000
WEB_PORT = 3115
API_BASE = f"http://127.0.0.1:{API_PORT}"
WEB_BASE = f"http://127.0.0.1:{WEB_PORT}"
DB_NAME = f"rms_stage3_qa_{int(time.time())}"
MONGO_URI = f"mongodb://127.0.0.1:27017/{DB_NAME}"

SCREENSHOT_DIR = Path(
    os.environ.get(
        "QA_SCREENSHOT_DIR",
        r"C:\Users\utkarsh kumar singh\.gemini\antigravity\brain\7b7eac63-50c0-449c-9f57-c58a5ae5808d\scratch\stage3-qa",
    )
)


_NO_PROXY_OPENER = urllib.request.build_opener(urllib.request.ProxyHandler({}))


def log(msg: str) -> None:
    print(f"[QA] {msg}", flush=True)


def http_json(method: str, url: str, body: dict[str, Any] | None = None, token: str | None = None) -> dict[str, Any]:
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with _NO_PROXY_OPENER.open(req, timeout=10) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"{method} {url} failed HTTP {exc.code}: {detail}") from exc


def wait_for_http(url: str, timeout_s: float = 45.0) -> None:
    deadline = time.time() + timeout_s
    last_err: Exception | None = None
    while time.time() < deadline:
        try:
            with _NO_PROXY_OPENER.open(urllib.request.Request(url), timeout=2) as resp:
                if resp.status < 500:
                    return
        except Exception as exc:  # noqa: BLE001
            last_err = exc
        time.sleep(0.4)
    raise TimeoutError(f"Timed out waiting for {url}: {last_err}")


def kill_proc(proc: subprocess.Popen[bytes] | None) -> None:
    if proc is None or proc.poll() is not None:
        return
    try:
        proc.terminate()
        proc.wait(timeout=3)
    except Exception:  # noqa: BLE001
        try:
            proc.kill()
            proc.wait(timeout=3)
        except Exception:  # noqa: BLE001
            pass


def drop_test_db() -> None:
    log(f"Dropping test DB {DB_NAME}...")
    script = (
        "const mongoose = require('mongoose');"
        f"mongoose.connect({json.dumps(MONGO_URI)}, {{ serverSelectionTimeoutMS: 5000 }})"
        ".then((m) => m.connection.dropDatabase())"
        ".then(() => mongoose.disconnect())"
        ".then(() => process.exit(0))"
        ".catch((e) => { console.error(e); process.exit(1); });"
    )
    subprocess.run(
        ["node", "-e", script],
        cwd=str(API_DIR),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        timeout=15,
        check=False,
    )


def seed_workspace() -> dict[str, str]:
    email = f"qa-owner-{int(time.time())}@rms.dev"
    password = "Password123!"
    reg = http_json(
        "POST",
        f"{API_BASE}/api/v1/auth/register",
        {
            "email": email,
            "password": password,
            "name": "QA Owner",
            "businessName": "Bombay Bistro & Suites",
            "usageType": "hotel_restaurant",
            "currency": "INR",
            "timezone": "Asia/Kolkata",
            "tagline": "Craft Kitchen & Stay",
            "branchName": "Colaba Flagship",
            "branchAddress": "14 Causeway Road, Mumbai",
            "branchPhone": "+91 98200 12345",
        },
    )
    token = reg["data"]["tokens"]["accessToken"]
    log("Registered QA owner; seeding business modules, menu, table, and attendance...")

    cat = http_json(
        "POST",
        f"{API_BASE}/api/v1/menu/categories",
        {"name": "Signatures", "sortOrder": 1},
        token=token,
    )
    cat_id = cat["data"].get("id") or cat["data"].get("_id")

    http_json(
        "POST",
        f"{API_BASE}/api/v1/menu/items",
        {
            "categoryId": cat_id,
            "name": "Paneer Tikka",
            "description": "Char-grilled cottage cheese",
            "priceInPaise": 25000,
            "station": "kitchen",
            "isVeg": True,
        },
        token=token,
    )

    http_json(
        "POST",
        f"{API_BASE}/api/v1/tables",
        {"number": "T-01", "capacity": 4, "floor": "Main Floor"},
        token=token,
    )

    http_json(
        "POST",
        f"{API_BASE}/api/v1/staff/attendance/check-in",
        {
            "photoUrl": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
            "notes": "Morning QA shift",
        },
        token=token,
    )

    return {"email": email, "password": password}


def goto_ready(page: Page, url: str) -> None:
    page.goto(url, wait_until="domcontentloaded", timeout=25000)
    try:
        page.wait_for_load_state("networkidle", timeout=3500)
    except Exception:
        pass
    page.wait_for_timeout(700)


def audit_page(page: Page, route: str, viewport_name: str, save_shot: bool = True) -> dict[str, Any]:
    log(f"Auditing {viewport_name} {route}")
    page_errors: list[str] = []
    console_errors: list[str] = []
    failed_http: list[str] = []

    def on_pageerror(err: Any) -> None:
        page_errors.append(str(err))

    def on_console(msg: Any) -> None:
        if msg.type == "error":
            text = msg.text
            if "401" not in text:  # unauthenticated /login or probe check may log 401
                console_errors.append(text)

    def on_response(res: Any) -> None:
        if res.status >= 500:
            failed_http.append(f"{res.status} {res.url}")
        elif res.status >= 400 and route != "/login" and "/auth/me" not in res.url:
            failed_http.append(f"{res.status} {res.url}")

    page.on("pageerror", on_pageerror)
    page.on("console", on_console)
    page.on("response", on_response)

    goto_ready(page, f"{WEB_BASE}{route}")

    metrics = page.evaluate(
        """() => {
            const overflowPx = Math.max(0, document.documentElement.scrollWidth - window.innerWidth);
            const brokenImages = Array.from(document.querySelectorAll('img')).filter(
              (img) => !img.complete || img.naturalWidth === 0
            ).length;
            const slate400Elements = Array.from(document.querySelectorAll('[class*="text-slate-400"]')).filter((el) => {
              const style = window.getComputedStyle(el);
              if (style.display === 'none' || style.visibility === 'hidden') return false;
              const tag = el.tagName.toLowerCase();
              const isIconOnly = (tag === 'svg' || tag === 'path' || (el.innerText || '').trim().length === 0);
              return !isIconOnly;
            });
            return {
              overflowPx,
              brokenImages,
              slate400TextCount: slate400Elements.length,
              slate400Samples: slate400Elements.slice(0, 5).map((el) => ({
                tag: el.tagName.toLowerCase(),
                text: (el.innerText || '').trim().slice(0, 40),
                cls: (typeof el.className === 'string' ? el.className : '').slice(0, 80),
              })),
              h1: (document.querySelector('h1')?.innerText || '').trim(),
            };
        }"""
    )

    shot_path = None
    if save_shot:
        slug = route.strip("/").replace("/", "_") or "home"
        shot_file = SCREENSHOT_DIR / f"{viewport_name}__{slug}.png"
        page.screenshot(path=str(shot_file), full_page=True)
        shot_path = str(shot_file)

    page.remove_listener("pageerror", on_pageerror)
    page.remove_listener("console", on_console)
    page.remove_listener("response", on_response)

    return {
        "route": route,
        "viewport": viewport_name,
        "url": page.url,
        "h1": metrics["h1"],
        "overflowPx": metrics["overflowPx"],
        "brokenImages": metrics["brokenImages"],
        "slate400TextCount": metrics["slate400TextCount"],
        "slate400Samples": metrics["slate400Samples"],
        "pageErrors": page_errors,
        "consoleErrors": console_errors,
        "failedHttp": failed_http,
        "screenshot": shot_path,
    }


def run_smoke_flows(page: Page, creds: dict[str, str]) -> list[dict[str, str]]:
    results: list[dict[str, str]] = []

    # 1. Unauthenticated /dashboard -> redirects to /login
    log("Smoke 1: unauthenticated /dashboard -> /login")
    goto_ready(page, f"{WEB_BASE}/dashboard")
    expect(page).to_have_url(re.compile(r"/login"), timeout=15000)
    results.append({"test": "unauthenticated redirect to /login", "status": "PASS"})

    # 2. Login as seeded owner
    log("Smoke 2: login")
    page.get_by_label("Email Address").fill(creds["email"])
    page.get_by_label("Password").fill(creds["password"])
    page.get_by_role("button", name="Sign In").click()
    expect(page).to_have_url(re.compile(r"/dashboard"), timeout=15000)
    expect(page.get_by_text("Bombay Bistro & Suites").first).to_be_visible(timeout=10000)
    results.append({"test": "login flow + workspace hydration", "status": "PASS"})

    # 3. Escape key closes modal + Order creation + 10% Discount + Persistence
    log("Smoke 3: modal Escape + order create + 10% discount")
    goto_ready(page, f"{WEB_BASE}/orders")
    page.get_by_role("button", name="New Order").click()
    dialog = page.get_by_role("dialog")
    expect(dialog).to_be_visible()
    page.keyboard.press("Escape")
    expect(dialog).to_be_hidden(timeout=5000)
    results.append({"test": "keyboard Escape closes Modal", "status": "PASS"})

    page.get_by_role("button", name="New Order").click()
    expect(page.get_by_role("dialog")).to_be_visible()
    expect(page.locator("select").nth(2)).to_contain_text("Paneer Tikka", timeout=10000)
    page.get_by_role("button", name="Place Order").click()
    expect(page.get_by_role("dialog")).to_be_hidden(timeout=10000)
    expect(page.get_by_text("Paneer Tikka").first).to_be_visible(timeout=10000)

    page.get_by_role("button", name="Discount").first.click()
    expect(page.get_by_role("dialog")).to_be_visible()
    page.get_by_label("Percentage").fill("10")
    page.get_by_label("Reason").fill("VIP regular guest")
    page.get_by_role("button", name="Apply discount").click()
    expect(page.get_by_role("dialog")).to_be_hidden(timeout=10000)
    page.reload(wait_until="domcontentloaded")
    try:
        expect(page.get_by_role("button", name="Edit discount").first).to_be_visible(timeout=10000)
    except Exception:
        diag = page.evaluate(
            """async () => {
                const res = await fetch('/api/v1/orders?limit=50&status=placed%2Cpreparing%2Cready%2Cserved', { credentials: 'include' });
                const text = await res.text();
                return { status: res.status, headers: Object.fromEntries(res.headers.entries()), text: text.slice(0, 500) };
            }"""
        )
        log(f"RELOAD DIAG: {json.dumps(diag)}")
        raise
    results.append({"test": "create order + apply 10% discount + persist across reload", "status": "PASS"})

    # 3b. Dark Kitchen Display: view live ticket & bump NEW -> PREPARING
    log("Smoke 3b: kitchen dark display + ticket bump")
    goto_ready(page, f"{WEB_BASE}/kitchen")
    expect(page.get_by_text("Paneer Tikka").first).to_be_visible(timeout=10000)
    page.get_by_role("button", name="START COOKING").first.click()
    expect(page.get_by_role("button", name="MARK READY").first).to_be_visible(timeout=10000)
    results.append({"test": "kitchen KDS ticket bump to Preparing", "status": "PASS"})

    # 4. Checkout order -> Invoice Void with ReasonDialog
    log("Smoke 4: checkout + void invoice")
    goto_ready(page, f"{WEB_BASE}/orders")
    page.get_by_role("button", name="Checkout").first.click()
    expect(page).to_have_url(re.compile(r"/invoices"), timeout=15000)
    void_btn = page.get_by_role("button", name="Void").first
    expect(void_btn).to_be_visible(timeout=10000)
    void_btn.click()
    expect(page.get_by_role("dialog")).to_be_visible()
    page.get_by_label("Reason").fill("Raised in error during QA")
    page.get_by_role("button", name="Void invoice").click()
    expect(page.get_by_role("dialog")).to_be_hidden(timeout=10000)
    expect(page.get_by_text("Voided").first).to_be_visible(timeout=10000)
    results.append({"test": "checkout order + void unpaid invoice", "status": "PASS"})

    # 5. Room Type + Room + Reservation + Check-in + Check-out
    log("Smoke 5: hotel room type + room + reservation + check-in/out")
    goto_ready(page, f"{WEB_BASE}/room-types")
    page.get_by_role("button", name="New room type").click()
    rt_dlg = page.get_by_role("dialog")
    rt_dlg.get_by_label("Name").fill("Deluxe Suite")
    rt_dlg.get_by_label("Code").fill("DLX")
    rt_dlg.get_by_label("Rate per night (₹)").fill("3500")
    rt_dlg.get_by_role("button", name="Create", exact=True).click()
    expect(rt_dlg).to_be_hidden(timeout=10000)
    expect(page.get_by_text("Deluxe Suite").first).to_be_visible(timeout=10000)

    goto_ready(page, f"{WEB_BASE}/rooms")
    page.get_by_role("button", name="Add room").first.click()
    rm_dlg = page.get_by_role("dialog")
    rm_dlg.get_by_label("Room number").fill("101")
    rm_dlg.get_by_label("Floor").fill("1st Floor")
    rm_dlg.get_by_role("button", name="Add room", exact=True).click()
    expect(rm_dlg).to_be_hidden(timeout=10000)
    expect(page.get_by_role("button", name=re.compile(r"101\s+Deluxe Suite")).first).to_be_visible(timeout=10000)

    today = date.today()
    check_in_str = today.isoformat()
    check_out_str = (today + timedelta(days=2)).isoformat()

    goto_ready(page, f"{WEB_BASE}/reservations")
    page.get_by_role("button", name="New reservation").first.click()
    res_dlg = page.get_by_role("dialog")
    res_dlg.get_by_label("Name").fill("Aarav Mehta")
    res_dlg.get_by_label("Phone").fill("9876543210")
    res_dlg.get_by_label("Check-in").fill(check_in_str)
    res_dlg.get_by_label("Check-out").fill(check_out_str)
    res_dlg.get_by_role("button", name="Book", exact=True).click()
    expect(res_dlg).to_be_hidden(timeout=10000)
    expect(page.get_by_text("Aarav Mehta").first).to_be_visible(timeout=10000)
    results.append({"test": "create room type + room + reservation", "status": "PASS"})

    # Check in & Check out reservation
    page.get_by_text("Aarav Mehta").first.click()
    page.get_by_role("button", name="Check in", exact=True).first.click()
    checkin_dlg = page.get_by_role("dialog", name="Check in guest")
    expect(checkin_dlg).to_be_visible()
    checkin_dlg.get_by_role("button", name="Check in", exact=True).click()
    expect(checkin_dlg).to_be_hidden(timeout=10000)
    expect(page.get_by_role("cell", name="Checked in").first).to_be_visible(timeout=10000)

    page.get_by_role("button", name="Check out", exact=True).first.click()
    checkout_dlg = page.get_by_role("dialog", name="Check out guest?")
    expect(checkout_dlg).to_be_visible()
    checkout_dlg.get_by_role("button", name="Check out", exact=True).click()
    expect(checkout_dlg).to_be_hidden(timeout=10000)
    expect(page.get_by_role("cell", name="Checked out").first).to_be_visible(timeout=10000)
    results.append({"test": "reservation check-in and check-out", "status": "PASS"})

    # 6. Staff Attendance Check-out
    log("Smoke 6: staff attendance check-out")
    goto_ready(page, f"{WEB_BASE}/staff")
    check_out_btn = page.get_by_role("button", name="Check out", exact=True).first
    expect(check_out_btn).to_be_visible(timeout=10000)
    check_out_btn.click()
    expect(page.get_by_role("dialog")).to_be_visible()
    page.get_by_role("dialog").get_by_role("button", name="Check out", exact=True).click()
    expect(page.get_by_role("dialog")).to_be_hidden(timeout=10000)
    results.append({"test": "staff shift attendance check-out", "status": "PASS"})

    return results


def main() -> int:
    SCREENSHOT_DIR.mkdir(parents=True, exist_ok=True)
    api_log = open(SCREENSHOT_DIR / "api.log", "wb")
    web_log = open(SCREENSHOT_DIR / "web.log", "wb")

    api_proc: subprocess.Popen[bytes] | None = None
    web_proc: subprocess.Popen[bytes] | None = None

    try:
        api_env = {
            **os.environ,
            "NODE_ENV": "development",
            "PORT": str(API_PORT),
            "MONGODB_URI": MONGO_URI,
            "JWT_SECRET": "stage3_browser_qa_jwt_secret_at_least_32_chars",
            "REFRESH_TOKEN_SECRET": "stage3_browser_qa_refresh_secret_32_chars",
            "ALLOWED_ORIGINS": f"{WEB_BASE},http://localhost:{WEB_PORT}",
            "EMAIL_TRANSPORT": "console",
        }
        log("Starting API server...")
        api_proc = subprocess.Popen(
            ["node", "dist/server.js"],
            cwd=str(API_DIR),
            env=api_env,
            stdout=api_log,
            stderr=subprocess.STDOUT,
        )
        wait_for_http(f"{API_BASE}/api/v1/health", timeout_s=45.0)
        log("API healthy. Seeding workspace...")
        creds = seed_workspace()

        web_env = {
            **os.environ,
            "NODE_ENV": "production",
            "API_INTERNAL_URL": API_BASE,
            "NEXT_PUBLIC_API_URL": API_BASE,
        }
        next_bin = str(WEB_DIR / "node_modules" / "next" / "dist" / "bin" / "next")
        log("Starting Next.js production server...")
        web_proc = subprocess.Popen(
            ["node", next_bin, "start", "-p", str(WEB_PORT)],
            cwd=str(WEB_DIR),
            env=web_env,
            stdout=web_log,
            stderr=subprocess.STDOUT,
        )
        wait_for_http(f"{WEB_BASE}/login", timeout_s=45.0)
        log("Next.js healthy. Launching Chrome via Playwright...")

        with sync_playwright() as p:
            browser = p.chromium.launch(
                executable_path=CHROME_PATH,
                headless=True,
                args=["--no-sandbox", "--disable-gpu"],
            )

            # Desktop context (1440x900)
            ctx = browser.new_context(viewport={"width": 1440, "height": 900})
            page = ctx.new_page()

            # Pre-login visual audit of /login
            login_audit = audit_page(page, "/login", "desktop", save_shot=True)
            smoke_results = run_smoke_flows(page, creds)

            desktop_routes = [
                "/dashboard",
                "/orders",
                "/invoices",
                "/kitchen",
                "/room-types",
                "/rooms",
                "/guests",
                "/reservations",
                "/housekeeping",
                "/notifications",
                "/audit",
                "/staff",
                "/account",
            ]
            audits = [login_audit]
            for route in desktop_routes:
                audits.append(audit_page(page, route, "desktop", save_shot=True))

            # Mobile viewport visual + overflow audit (375x812) reusing authenticated cookies
            page.set_viewport_size({"width": 375, "height": 812})
            mobile_routes = ["/dashboard", "/orders", "/kitchen", "/reservations", "/rooms", "/housekeeping", "/staff"]
            for route in mobile_routes:
                audits.append(audit_page(page, route, "mobile", save_shot=True))

            browser.close()

        summary = {
            "smoke": smoke_results,
            "audits": audits,
            "screenshotDir": str(SCREENSHOT_DIR),
        }
        report_path = SCREENSHOT_DIR / "qa_report.json"
        report_path.write_text(json.dumps(summary, indent=2), encoding="utf-8")
        print(json.dumps(summary, indent=2))

        hard_failures = [
            a
            for a in audits
            if a["pageErrors"] or a["failedHttp"] or a["brokenImages"] > 0 or a["overflowPx"] > 0
        ]
        if hard_failures:
            print(f"\nFOUND {len(hard_failures)} AUDIT ISSUE(S)", file=sys.stderr)
            return 2
        return 0
    except Exception:
        traceback.print_exc()
        return 1
    finally:
        kill_proc(web_proc)
        kill_proc(api_proc)
        api_log.close()
        web_log.close()
        drop_test_db()


if __name__ == "__main__":
    raise SystemExit(main())
