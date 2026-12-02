import asyncio, time, statistics, json
from playwright.async_api import async_playwright
BASE="https://nest-crew-moneyflow.lovable.app"
USERS=["Minji Park","Joon Lee","Hana Jung","Ji-ho Han","Seo-yeon Oh","Choi Young-ho","Minji Park","Joon Lee","Hana Jung","Ji-ho Han"]
async def user(b, name, samples):
    ctx = await b.new_context(viewport={"width":1280,"height":860})
    pg = await ctx.new_page()
    await pg.goto(BASE+"/", wait_until="networkidle"); await pg.wait_for_timeout(2500)
    for _ in range(4):
        await pg.get_by_role("button", name=name).first.click(); await pg.wait_for_timeout(3000)
        if "/home" in pg.url: break
        await pg.reload(wait_until="networkidle"); await pg.wait_for_timeout(2000)
    for i in range(10):
        t0=time.perf_counter()
        await pg.goto(BASE+"/home", wait_until="domcontentloaded")
        await pg.get_by_text("Your accounts").first.wait_for(timeout=20000)
        samples.append(time.perf_counter()-t0)
    await ctx.close()
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        samples=[]
        t=time.perf_counter()
        await asyncio.gather(*[user(b,n,samples) for n in USERS])
        await b.close()
    s=sorted(samples); p95=s[int(0.95*len(s))-1]
    print(json.dumps({"n":len(s),"mean":round(statistics.mean(s),3),"median":round(statistics.median(s),3),"p95":round(p95,3),"max":round(s[-1],3),"wall":round(time.perf_counter()-t,1)}))
asyncio.run(main())
