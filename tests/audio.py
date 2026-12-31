"""Verify audio output before and after a browser's user-activation gate."""
import os
from playwright.sync_api import sync_playwright

URL = os.getenv('LINTIK_URL', 'http://localhost/fireworks/')
# Observe the signal after the master limiter, without changing the device volume.
METER = """
const connect = AudioNode.prototype.connect;
window.peak = 0;
window.startedAutomatically = false;
window.audioOutputs = 0;
AudioNode.prototype.connect = function(destination, ...args) {
  const result = connect.call(this, destination, ...args);
  if (destination === this.context.destination) window.audioOutputs++;
  if (destination === this.context.destination && !window.audioContext) {
    window.audioContext = this.context;
    const analyser = this.context.createAnalyser();
    this.connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    setInterval(() => {
      analyser.getFloatTimeDomainData(samples);
      if (!navigator.userActivation.hasBeenActive && Math.max(...samples) > .001) {
        window.startedAutomatically = true;
      }
      window.peak = Math.max(peak, ...samples);
    }, 30);
  }
  return result;
};
"""


def check(pw, requires_input):
    policy = 'document-user-activation-required' if requires_input else 'no-user-gesture-required'
    browser = pw.chromium.launch(channel='chrome', headless=True, args=[
        '--enable-unsafe-swiftshader', '--autoplay-policy=' + policy,
    ])
    try:
        for action in (['tap', 'keyboard', 'click', 'space'] if requires_input else ['autoplay']):
            page = browser.new_page(viewport={'width': 760, 'height': 480}, has_touch=action=='tap')
            page.set_default_timeout(10000)
            page.add_init_script(METER)
            page.goto(URL)
            # Give the page time to play before any evaluation by the driver,
            # which Chrome can itself treat as a user gesture.
            page.wait_for_timeout(1550)
            page.wait_for_selector('main:not([inert])', state='attached')
            assert page.locator('#mute').get_attribute('aria-label') == 'Mute sound'
            if requires_input:
                page.wait_for_selector('#enter')
                assert page.locator('#welcome').is_hidden()
                assert page.locator('#start').is_hidden()
                expected = 'TAP ANYWHERE' if action == 'tap' else 'CLICK ANYWHERE'
                assert expected in page.locator('#enter .fire-title').inner_text()
                assert page.evaluate("audioContext.state === 'suspended' && !peak")
                if action == 'tap':
                    page.touchscreen.tap(738, 28)
                elif action == 'keyboard':
                    page.keyboard.press('Enter')
                elif action == 'space':
                    page.keyboard.press('Space')
                else:
                    page.mouse.click(380, 298)
            page.wait_for_function("audioContext.state === 'running' && peak > .001")
            assert page.evaluate('audioOutputs === 1')
            if not requires_input:
                assert page.evaluate('startedAutomatically')
            assert page.locator('#enter').is_hidden()
            assert page.locator('#panel').is_hidden()
            assert page.locator('#game').is_hidden()
            assert page.locator('#welcome').is_visible()
            print('Home audio passed', action, page.evaluate('peak'), flush=True)
            page.locator('#mute').click()
            page.wait_for_timeout(400)
            page.evaluate('window.peak = 0')
            page.wait_for_timeout(450)
            assert page.evaluate('peak < .0005')
            if not requires_input:
                page.reload()
                page.wait_for_selector('main:not([inert])')
                page.wait_for_timeout(800)
                assert page.locator('#enter').is_hidden()
                assert page.locator('#mute').get_attribute('aria-label') == 'Unmute sound'
                assert page.evaluate('peak === 0 && audioOutputs === 0')
            page.locator('#mute').click()
            page.wait_for_function('peak > .001')
            page.close()
    finally:
        browser.close()


if __name__ == '__main__':
    with sync_playwright() as playwright:
        check(playwright, False)
        check(playwright, True)
