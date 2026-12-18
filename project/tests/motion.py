"""Optional UI checks. Use Playwright with Chromium, no real network."""
from pathlib import Path
import os, json
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM"),args=["--enable-unsafe-swiftshader"])
 p=b.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True)
 errors=[]
 p.on("pageerror",lambda e: errors.append(str(e)))
 p.set_default_timeout(6200)
 p.route("**/*",lambda r:r.fulfill(path=ROOT/"Duty-Demo.html") if r.request.url=="https://example.invalid/demo" else r.abort())
 p.goto("https://example.invalid/demo")
 p.locator(".launch").wait_for(state="detached")
 for width in [320,390,1366,390]:
  p.set_viewport_size(dict(width=width,height=844))
  p.wait_for_timeout(280)
  assert p.evaluate("document.documentElement.scrollWidth")==width
 p.get_by_title('Тема').tap()
 p.wait_for_timeout(620)
 assert p.locator('.dark .balance').count()
 p.get_by_title('Тема').tap()
 p.wait_for_timeout(620)
 p.locator("nav").get_by_text("Календарь").tap()
 p.get_by_text("Пересчет",exact=True).click()
 p.get_by_text("Пересчитать автоматические назначения").click()
 p.get_by_text("Предпросмотр",exact=True).click()
 p.get_by_label("Повторить анимацию").click()
 p.get_by_label("Вперёд по изменениям").click()
 p.wait_for_timeout(1200)
 assert p.locator(".seat b").first.inner_text()
 p.get_by_text("Применить",exact=True).click()
 p.locator(".moves").wait_for(state="detached")
 p.emulate_media(reduced_motion="reduce")
 p.add_init_script('const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return t==="webgl"?null:orig.call(this,t,...a)}')
 p.reload()
 p.locator(".crystal.simple").wait_for()
 assert not p.locator(".launch").count()
 assert not errors,errors
 print("Layout, theme, assignment, reduced motion and WebGL fallback OK")
 p=b.new_page(viewport={"width":390,"height":844},is_mobile=True,has_touch=True)
 p.set_default_timeout(7800)
 p.on("pageerror",lambda e: errors.append(str(e)))
 p.add_init_script('window.Telegram={WebApp:{ready(){},expand(){},initData:"fixture",initDataUnsafe:{user:{id:5}}}}')
 held=[]
 def route(r):
  if r.request.url=="https://example.invalid/":return r.fulfill(path=ROOT/"dist/index.html")
  if "/functions/v1/duty-access" not in r.request.url:return r.abort()
  if r.request.post_data_json["action"]=="read":held.append(r);return
  r.fulfill(json={"status":"approved"},headers={"Access-Control-Allow-Origin":"*"})
 p.route("**/*",route)
 p.goto("https://example.invalid/")
 p.wait_for_timeout(2210)
 p.locator(".ghosts").wait_for()
 assert p.locator(".ghosts>i").evaluate("el=>getComputedStyle(el,'::after').animationName")=="waveSweep"
 if os.getenv("CAPTURE"):p.screenshot(path=os.environ["CAPTURE"])
 held[0].fulfill(json=[dict(updated_at="2026-12-17",state_json=dict(members=[],schedules={}))],headers={"Access-Control-Allow-Origin":"*"})
 p.locator(".balance").wait_for()
 assert not p.locator(".ghosts").count()
 assert not errors,errors
 print("Offline stub: skeleton shown during delay, cleared on response")
