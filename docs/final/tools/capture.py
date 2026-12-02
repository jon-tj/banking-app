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
        await pg.get_by_role("button", name=name).first.click()
        await pg.wait_for_load_state("networkidle"); await pg.wait_for_timeout(1500)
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
        b, pg = await as_user(p, None); await shot(pg, "/", "01-landing.png"); await b.close()
        b, pg = await as_user(p, "Minji Park")
        await shot(pg, "/home", "02-home-minji.png")
        await shot(pg, "/router", "03-router-minji.png", full=True)
        await shot(pg, "/group/g-church", "07-church-private-minji.png")
        await shot(pg, "/setup", "11-setup.png")
        await b.close()
        b, pg = await as_user(p, "Ji-ho Han")
        async def tick(pg):
            await pg.get_by_text("This is my salary").click(); await pg.wait_for_timeout(1200)
        await shot(pg, "/deposit", "04-deposit-salary-jiho.png", before=tick)
        await shot(pg, "/group/g-club", "05-club-jiho.png")
        await shot(pg, "/transfer", "12-transfer-jiho.png")
        await b.close()
        b, pg = await as_user(p, "Hana Jung")
        await shot(pg, "/group/g-club/settings", "06-club-settings-hana.png")
        await shot(pg, "/pay", "13-pay-hana.png")
        await b.close()
        b, pg = await as_user(p, "Seo-yeon Oh")
        await shot(pg, "/reports", "08-reports-seoyeon.png")
        await b.close()
        b, pg = await as_user(p, "Ara Shin")
        await shot(pg, "/admin", "09-admin.png")
        async def run(pg):
            await pg.get_by_role("button", name="Run self-test").click()
            await pg.wait_for_timeout(15000)
        await shot(pg, "/selftest", "10-selftest.png", before=run)
        await b.close()
asyncio.run(main())
