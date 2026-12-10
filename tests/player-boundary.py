from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
import time,json
js=next(Path('dist/assets').glob('index-*.js'))
server=ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory='dist'))
Thread(target=server.serve_forever, daemon=True).start()
src=js.read_text();needle='pushLiveHudSnapshot(){if(!this.hud)return;'
assert src.count(needle)==1
src=src.replace(needle,needle+'globalThis.__qaScene=this;')
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--use-gl=angle','--use-angle=swiftshader'])
 page=b.new_page(viewport={'width':640,'height':420})
 page.route('**/assets/'+js.name,lambda route:route.fulfill(status=200,content_type='text/javascript',body=src))
 page.on('pageerror',lambda e:print('ERROR',str(e),flush=True))
 page.goto(f'http://127.0.0.1:{server.server_port}/',wait_until='domcontentloaded')
 page.locator('#spawn-lat').fill('17.499995');page.locator('#spawn-lon').fill('-88.191960')
 page.get_by_role('button',name='Enter World',exact=True).click(timeout=90000)
 page.wait_for_function('window.__qaScene && window.__qaScene.appMode === "playing"',timeout=90000)
 def state():
  return page.evaluate('''() => {let s=window.__qaScene,t=s.character.getTelemetry(),h=s.character.getLastSurfaceSample();return {lat:t.geodetic.latDeg,lon:t.geodetic.lonDeg,alt:t.geodetic.altMeters,speed:t.speedMetersPerSec,locomotion:t.locomotion,surface:h.surfaceKind,road:h.roadName,grounded:s.character.grounded,loaded:[...s.localEnv.chunk3d.loaded.keys()]}}''')
 print('start',json.dumps(state()),flush=True)
 page.keyboard.down('w');page.keyboard.down('a')
 for i in range(160):
  page.wait_for_timeout(300)
  z=state();print(i,json.dumps(z),flush=True)
  assert z['grounded'] and z['surface'] in ('road', 'junction'), z
  if z['lat']>17.500003:
   print('CROSSED',flush=True);break
 page.keyboard.up('w');page.keyboard.up('a')
 assert z['lat'] > 17.500003 and 'bz_r90_c57' in z['loaded'], z
 b.close()
server.shutdown()
