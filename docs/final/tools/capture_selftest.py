import asyncio, sys
from playwright.async_api import async_playwright
BASE="https://nest-crew-moneyflow.lovable.app"
OUT="/home/claude/banking-app/docs/final/screens/"
async def as_user(p, name):
    b = await p.chromium.launch()
    ctx = await b.new_context(viewport={"width":1280,"height":860}, device_scale_factor=1.5)
    pg = await ctx.new_page()
    await pg.goto(BASE+"/", wait_until="networkidle")
    if name:
        await pg.wait_for_timeout(2500)
        for attempt in range(4):
            await pg.get_by_role("button", name=name).first.click()
            await pg.wait_for_timeout(3000)
            if not pg.url.rstrip("/").endswith(".app"): break
            await pg.reload(wait_until="networkidle"); await pg.wait_for_timeout(2000)
        print(name, "->", pg.url)
    return b, pg
async def shot(pg, path, fname, full=False, before=None):
    if path: await pg.goto(BASE+path, wait_until="networkidle")
    await pg.wait_for_timeout(1500)
    if before: await before(pg)
    # hide the "Edit with Lovable" badge
    await pg.add_style_tag(content="a[href*='lovable.dev'],#lovable-badge{display:none!important}")
    await pg.screenshot(path=OUT+fname, full_page=full)
    print("saved", fname)
async def main():
    async with async_playwright() as p:
        b, pg = await as_user(p, "Ara Shin")
        async def run(pg):
            await pg.get_by_role("button", name="Run self-test").click()
            for _ in range(30):
                await pg.wait_for_timeout(2000)
                t = await pg.inner_text("main")
                if "Running" not in t and t.count("Pass") + t.count("Fail") >= 4: break
        await shot(pg, "/selftest", "10-selftest.png", before=run)
        await b.close()
asyncio.run(main())
