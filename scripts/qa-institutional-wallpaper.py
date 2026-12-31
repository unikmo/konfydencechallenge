"""Read-only candidate QA: no real signups, emails, payments or photos uploaded."""
import os
import struct
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.environ.get("KONFYDENCE_URL","http://127.0.0.1:3211").rstrip("/")
out = Path("artifacts/konfydence-live")
out.mkdir(parents=True, exist_ok=True)
fixture = Path("public/hero/konfydence-hero-mother-daughter.jpg").resolve()
routes = [
    ("/", "Make spotting a scam"),
    ("/de", "Betrug erkennen"),
    ("/pricing", "Simple annual licensing."),
    ("/de/pricing", "Einfache Jahreslizenzen."),
    ("/lockscreens", "Keep your photo."),
    ("/de/lockscreens", "Dein Foto bleibt."),
    ("/pilot", "Member scam-readiness programme"),
    ("/contact?topic=institution-members", "Member and community programme enquiry"),
    ("/pricing?edition=family", "Simple annual licensing."),
    ("/de/pricing?team=1", "Einfache Jahreslizenzen."),
    ("/lockscreens/classic", "The reminder, where you will actually see it."),
]
with sync_playwright() as p:
    for label, viewport in (("desktop",{"width":1440,"height":1000}),("mobile",{"width":390,"height":844})):
        browser=p.chromium.launch(headless=True)
        context=browser.new_context(viewport=viewport,accept_downloads=True)
        page=context.new_page()
        errors=[]
        page.on("pageerror",lambda error:errors.append(str(error)))
        for route,needle in routes:
            response=page.goto(base+route,wait_until="domcontentloaded")
            assert response and response.ok, (route,response.status if response else None)
            reject=page.get_by_role("button",name="Reject All",exact=True)
            if reject.is_visible(): reject.click()
            body = page.locator("body").inner_text()
            assert needle in body,(route,needle)
            if route.startswith("/pricing"):
                assert "bank transfer only" in body and "Already a customer?" in body, route
                assert "$6.99" not in body and "$24.99" not in body and "$19.99" not in body, route
            elif route.startswith("/de/pricing"):
                assert "Banküberweisung" in body and "Bereits Kunde?" in body, route
                assert "$6.99" not in body and "$24.99" not in body and "$19.99" not in body, route
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 4"),(label,route)
        page.goto(base+"/lockscreens",wait_until="networkidle")
        for mode in ("Konfydence artwork","Keep your photo"):
            page.get_by_role("button",name=mode,exact=True).click()
            if mode=="Keep your photo":
                page.locator("#ki-photo").set_input_files(str(fixture))
            for fmt,height in (("android",2400),("classic",1920),("iphone",2340)):
                page.locator("#ki-format").select_option(fmt)
                # Selecting the same prompt when changing formats must not leave the download disabled.
                page.locator("#ki-prompt").select_option("4")
                button=page.get_by_role("button",name="Download your sample")
                expect(button).to_be_enabled(timeout=15000)
                with page.expect_download() as download:
                    button.click()
                filename=out/f"{label}-{mode.split()[0]}-{fmt}.png"
                download.value.save_as(str(filename))
                with filename.open("rb") as stream:
                    header=stream.read(24)
                assert header[:8]==b"\x89PNG\r\n\x1a\n"
                assert struct.unpack(">II",header[16:24])==(1080,height)
            page.get_by_label("Show example notifications").check()
            assert page.locator(".ki-preview-notifications").is_visible()
            page.screenshot(path=str(out/f"{label}-{mode.split()[0]}-preview.png"),full_page=True)
            page.get_by_label("Show example notifications").uncheck()
        assert not errors,errors
        browser.close()
        print(f"PASS: {label} route fit, legacy routes, both modes and six PNG exports",flush=True)
