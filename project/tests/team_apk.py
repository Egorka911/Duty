"""Run against the signed APK with Playwright, synthetic accounts and no external network."""
import os
import re
import sys
import zipfile
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

origin = "https://appassets.androidplatform.net"
with zipfile.ZipFile(sys.argv[1]) as apk:
    assert apk.testzip() is None
    html = apk.read("assets/index.html").decode()
    dex = apk.read("classes.dex")
    assert b"DutyUpdates" in dex and b"api.github.com/repos/Egorka911/Duty" in dex
    assert b"https://t.me/" in dex and b"example.invalid" not in dex
    assert "sb_secret_" not in html and "example.invalid" not in html
    server = re.search(r"connect-src (https://[a-z0-9]+\.supabase\.co);", html)[1]
    url = server + "/functions/v1/duty-mobile"
    assert url.encode() in dex

roster = [dict(id="m1", fullName="Тест", squad=1, status="ACTIVE", absences=[])]
row = dict(updated_at="v1", state_json=dict(members=roster, schedules={}, otherField=17))
errors = []
calls = []
headers = {"Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": "*"}

def intercept(route):
    req = route.request
    if req.url == origin + "/index.html":
        return route.fulfill(body=html, content_type="text/html; charset=utf-8")
    if req.url != url:
        errors.append(urlparse(req.url).path)
        return route.abort()
    if req.method == "OPTIONS":
        return route.fulfill(status=204, headers=headers)
    assert req.headers["apikey"].startswith("sb_publishable_")
    q = req.post_data_json
    action = q["action"]
    calls.append(action)
    if action != "exchange":
        assert q["session"] == "d"*64
    if action == "exchange":
        assert q["code"] == "f"*20
        data = dict(session="d"*64, id="123")
    elif action == "status":
        data = dict(status=role)
    elif action == "read":
        data = [row]
    elif action == "list":
        assert role == "owner"
        data = []
    elif action == "save":
        assert role == "owner" and q["base"] == row["updated_at"]
        assert q["state"]["otherField"] == 17 and "hub" not in q["state"]
        row.update(state_json=q["state"], updated_at="v2")
        data = dict(updated_at="v2")
    else:
        raise AssertionError(action)
    route.fulfill(json=data, headers=headers)

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"))
    for role in ["owner", "approved"]:
        page = browser.new_page(viewport={"width":360,"height":780}, is_mobile=True,
                                reduced_motion="reduce", service_workers="block")
        page.set_default_timeout(7000)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.route("**/*", intercept)
        page.add_init_script("""window.DutyNative={
            token:()=>sessionStorage.token||"",user:()=>"123",
            save:t=>sessionStorage.token=t,clear:()=>sessionStorage.clear(),
            openBot:()=>window.bot=true};
            window.DutyUpdates={check:()=>window.checked=true};""")
        page.goto(origin+"/index.html")
        update = page.get_by_role("button", name=re.compile("Проверить обновления"))
        update.click()
        page.get_by_text("Открыть Telegram").click()
        assert page.evaluate("window.checked && window.bot")
        page.get_by_placeholder("Код из Telegram").fill("f"*20)
        page.get_by_text("Войти",exact=True).click()
        page.locator(".balance").wait_for()
        page.get_by_text("Объявления", exact=True).wait_for(state="hidden")
        page.locator("nav").get_by_text("Архив").click()
        update.click()
        assert page.evaluate("window.checked")
        page.locator("nav").get_by_text("План",exact=True).click()
        add = page.get_by_label("Добавить · Заметки")
        if role=="owner":
            add.click()
            page.get_by_label("Текст заметки").fill("Тест синхронизации")
            page.get_by_role("button",name="Сохранить",exact=True).click()
            page.get_by_text("Тест синхронизации",exact=True).first.wait_for()
            page.wait_for_timeout(450)
            assert row["updated_at"]=="v2"
        else:
            page.get_by_text("Тест синхронизации",exact=True).first.wait_for()
            expect(add).to_have_count(0)
        page.close()
    assert not errors, errors
    assert calls.count("save")==1 and calls.count("exchange")==2
    print("Signed payload: update buttons, Telegram exchange, editor save and viewer read OK")
