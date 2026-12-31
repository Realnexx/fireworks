import json, os
from pathlib import Path
from playwright.sync_api import sync_playwright

URL = os.getenv('LINTIK_URL', 'http://localhost/fireworks/')

def run(browser, lite=False, url=URL):
    page = browser.new_page(viewport={'width': 800, 'height': 560}, has_touch=True)
    page.set_default_timeout(15000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda response: errors.append(response.url) if response.status >= 400 else None)
    if lite:
        page.add_init_script("""const native=HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext=function(type,...args){
            if(type==='webgl2') return null;
            return native.call(this,type,...args);
          };""")
    page.goto(url)
    page.wait_for_selector("main:not([inert])", state='attached')
    page.wait_for_selector("#enter:not([hidden]),main:not([hidden])")
    if page.locator('#enter').is_visible():
        page.touchscreen.tap(24, 28)
    page.wait_for_selector('#welcome')
    assert not page.locator('#panel').is_visible()
    assert not page.locator('#startup').is_visible()
    assert page.locator('#mute i').evaluate("el=>getComputedStyle(el).maskImage.startsWith('url(')")
    assert page.locator('#lite').is_visible() == lite
    def click(selector):
        page.locator(selector).click()
    def data():
        return json.loads(page.evaluate("localStorage.getItem('lintik.v1')"))
    assert page.locator('#start').text_content() == 'Paputok Now!'
    click('#start')
    page.locator('#game').wait_for(state='visible')
    assert page.locator('#guide').is_visible()
    assert 'TAP TO FIRE!' in ' '.join(page.locator('#guide .fire-title').inner_text().split())
    page.touchscreen.tap(400,255)
    assert not page.locator('#guide').is_visible()
    assert data()['progress']['total']==1
    click('#home')
    click('#help')
    click('[data-action=play]')
    click('#choose')
    assert page.locator('.card').count()==9
    assert page.locator('[data-id="7"]').is_disabled()
    click('[data-id="8"]')
    assert page.locator('#selected').text_content()=='Bagong Taon'
    page.mouse.click(367,217)
    page.wait_for_function("document.querySelector('#skyMessage').textContent.includes('Happy New Year!')")
    assert data()['progress']['counts'][8]==1
    click('#choose')
    click('[data-id="3"]')
    page.mouse.move(384,184)
    page.mouse.down()
    page.wait_for_timeout(1220)
    page.mouse.up()
    assert data()['progress']['crowned']
    if not lite:
        with page.expect_download() as download:
            click('#capture')
        png=download.value.path().read_bytes()
        assert png[:8]==b'\x89PNG\r\n\x1a\n' and len(png)>20000
        print('PNG saved',len(png))
    page.mouse.move(94,155)
    page.mouse.down()
    page.mouse.move(615,225,steps=9)
    page.mouse.up()
    assert data()['progress']['total']>=3
    for _ in range(10):
        page.keyboard.press("Space")
    assert data()['progress']['secret']
    click('#settings')
    page.select_option('[data-pref=quality]','low')
    page.locator('[data-pref=music]').focus()
    page.keyboard.press('ArrowRight')
    click('#close')
    assert data()['prefs']['music']>0
    click('#mute')
    assert data()['prefs']['muted']
    page.reload()
    page.wait_for_selector("main:not([inert])")
    assert page.locator('#enter').is_hidden()
    assert data()['progress']['selected']==3
    click('#start')
    page.locator('#selected').wait_for(state='visible')
    assert page.locator('#selected').text_content()=='Bossing Supreme'
    click('#choose')
    click('[data-id="7"]')
    assert data()['progress']['selected']==7
    page.keyboard.type('bossing')
    assert page.locator('#modeStatus').is_visible()
    click('#endMode')
    click('#modes')
    click('[data-mode="party"]')
    click('#endMode')
    click('#auto')
    assert page.locator('#auto span').text_content()=='Stop Show'
    assert not page.locator('#guide').is_visible()
    click('#auto')
    assert page.locator('#auto span').text_content()=='Auto Show'
    click('#settings')
    click('[data-action=reset]')
    click('[data-action=confirm]')
    assert data()['progress']['best']==0 and data()['prefs']['muted']
    assert not errors,errors
    page.close()
    print('Browser smoke checks passed', 'Lite' if lite else 'WebGL', url, flush=True)

if __name__=='__main__':
    with sync_playwright() as playwright:
        browser=playwright.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
        run(browser)
        run(browser,True)
        run(browser,url=(Path(__file__).resolve().parents[1]/'index.html').as_uri())
        browser.close()
