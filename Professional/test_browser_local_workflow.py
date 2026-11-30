"""Current wrapper/RAM and beneficiary security checks; synthetic local HTTP only."""
import functools,http.server,os,pathlib,threading,unittest
from playwright.sync_api import sync_playwright
from planner_browser_test_helpers import prepare_plan,review_schedule
ROOT=pathlib.Path(__file__).resolve().parent
class BrowserLocalWorkflowTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(ROOT)))
  cls.thread=threading.Thread(target=cls.server.serve_forever,daemon=True);cls.thread.start();cls.base=f'http://127.0.0.1:{cls.server.server_port}'
  cls.pw=sync_playwright().start();cls.browser=cls.pw.chromium.launch(executable_path=os.environ.get('BC1Q21_TEST_CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
 @classmethod
 def tearDownClass(cls):
  cls.browser.close();cls.pw.stop();cls.server.shutdown();cls.server.server_close();cls.thread.join()
 def setUp(self):
  self.context=self.browser.new_context();self.page=self.context.new_page();self.errors=[];self.unexpected=[]
  self.page.on('pageerror',lambda e:self.errors.append(str(e)))
  def local_only(route):
   if route.request.url=='https://api.coinbase.com/v2/exchange-rates?currency=BTC':route.fulfill(status=200,content_type='application/json',body='''{"data":{"currency":"BTC","rates":{"USD":"80000"}}}''')
   elif route.request.url.startswith((self.base+'/','chrome://','chrome-extension://')):route.continue_()
   else:self.unexpected.append(route.request.url);route.abort()
  self.page.route('**/*',local_only)
 def tearDown(self):
  self.context.close();self.assertEqual(self.errors,[]);self.assertEqual(self.unexpected,[])
 def planner(self):
  self.page.goto(self.base+'/creator.html');self.page.locator('#creator-screen').evaluate("f=>f.src='./retail-mirror/index.html'")
  frame=self.page.locator('#creator-screen').element_handle().content_frame();frame.wait_for_url('**/retail-mirror/index.html');frame.locator('#disclaimer-acceptance:not([disabled])').wait_for();return frame
 def assert_no_web_storage(self):
  self.assertEqual(self.page.evaluate('localStorage.length+sessionStorage.length'),0)
  self.assertEqual(self.context.cookies(),[])
 def test_exact_plan_and_ram_only_approval_reset_on_wrapper_reload(self):
  f=self.planner();self.assertFalse(f.locator('#disclaimer-acceptance').is_checked());f.locator('#disclaimer-acceptance').check()
  self.assertTrue(prepare_plan(f));review_schedule(f)
  self.assertEqual(f.locator('#schedule-rows tr td:nth-child(3)').all_text_contents(),['0.00020001','0.00020001','0.00020000','0.00020000','0.00020000'])
  self.assertFalse(f.locator('#approve').is_disabled());self.assertTrue(f.locator('#plan-ready').is_visible());f.locator('#approve').click();f.wait_for_url('**/funding-workspace.html')
  plan=self.page.evaluate("JSON.parse(window.bc1q21CreatorSession.values.get('bc1q21-professional-approved-plan-preview'))")
  self.assertEqual(plan['totalSats'],100002)
  for k in ['signingAuthorized','fundingAuthorized','broadcastAuthorized']:self.assertFalse(plan[k])
  self.assert_no_web_storage();self.page.reload();self.assertEqual(self.page.evaluate('window.bc1q21CreatorSession.values.size'),0);self.assert_no_web_storage()
 def test_changed_transaction_and_back_revoke_approval(self):
  f=self.planner();f.locator('#disclaimer-acceptance').check();self.assertTrue(prepare_plan(f));review_schedule(f)
  f.locator('#start').evaluate("e=>e.value='2030-01-03'");f.locator('#approve').click()
  self.assertIn('Cannot approve',f.locator('#status').inner_text());self.assertTrue(f.locator('#approve').is_disabled())
  self.assertIsNone(self.page.evaluate("window.bc1q21CreatorSession.values.get('bc1q21-professional-approved-plan-preview')||null"));self.assert_no_web_storage()
 def test_beneficiary_starts_unauthorized_and_legacy_import_cannot_authorize(self):
  self.page.goto(self.base+'/recipient-gift-specific-prototype.html');self.page.locator('#customer-tasks').wait_for()
  for name in ['authorize','scan-return','signed-file','save','submit','refresh']:self.assertTrue(self.page.locator('#beneficiary-'+name).is_disabled())
  self.assertTrue(self.page.locator('#verifiedHandoffSection').is_hidden());self.page.locator('#beneficiary-discover').evaluate('b=>{b.disabled=false;b.click()}')
  self.assertTrue(self.page.locator('#beneficiary-submit').is_disabled());self.assertEqual(self.page.locator('#giftScheduleRows tr').count(),0)
  self.page.locator('#beneficiary-account-stop').evaluate('b=>b.click()');self.page.locator('#beneficiary-stop-return').evaluate('b=>b.click()')
  self.assertIn('No wallet connected',self.page.locator('#beneficiary-account-status').inner_text());self.assert_no_web_storage()
 def test_fresh_price_usd_conversion_is_exact_and_reviewed_sats_do_not_reprice(self):
  self.page.clock.install()
  f=self.planner();f.wait_for_function("document.querySelector('#price-status').textContent.includes('Fresh retrieved')");f.locator('#disclaimer-acceptance').check();f.locator('#plan-next').click()
  f.locator('#unit-usd').click();f.locator('#usd').fill('80.0016');f.locator('#plan-next').click();f.locator('[data-gift=one]').click();f.locator('#plan-next').click();f.locator('#start').fill('2030-01-02');review_schedule(f)
  self.assertEqual(f.locator('#schedule-rows tr td:nth-child(3)').all_text_contents(),['0.00100002'])
  # Reviewed conversions are fixed satoshi decisions, not a standing USD order.
  self.page.clock.fast_forward(310000)
  self.assertIn('unavailable',f.locator('#ready-price-status').inner_text());self.assertTrue(f.locator('#ready-price-status').is_visible());self.assertIn('Reviewed conversion snapshot',f.locator('#ready-price-status').inner_text())
  f.locator('#approve').click();f.wait_for_url('**/funding-workspace.html')
  plan=self.page.evaluate("JSON.parse(window.bc1q21CreatorSession.values.get('bc1q21-professional-approved-plan-preview'))")
  self.assertEqual(plan['totalSats'],100002);self.assert_no_web_storage()
 def test_unavailable_price_keeps_btc_planning_and_blocks_new_usd_conversion(self):
  self.page.route('https://api.coinbase.com/v2/exchange-rates?currency=BTC',lambda r:r.fulfill(status=503,body='unavailable'))
  f=self.planner();f.locator('#disclaimer-acceptance').check();f.locator('#plan-next').click();f.locator('#unit-usd').click()
  self.assertIn('fresh BTC/USD',f.locator('#status').inner_text());self.assertTrue(f.locator('#btc').is_visible())
  self.assertTrue(prepare_plan(f));review_schedule(f);self.assertTrue(f.locator('#plan-ready').is_visible());self.assertIn('unavailable',f.locator('#schedule-usd').inner_text());self.assert_no_web_storage()
 def test_stale_price_is_labelled_and_automatic_refresh_failure_never_invents_a_price(self):
  self.page.clock.install();f=self.planner();f.wait_for_function("document.querySelector('#price-status').textContent.includes('Fresh retrieved')")
  self.page.route('https://api.coinbase.com/v2/exchange-rates?currency=BTC',lambda r:r.fulfill(status=429,body='limited'))
  self.page.clock.fast_forward(21000);f.wait_for_function("document.querySelector('#price-status').textContent.includes('Stale BTC/USD')")
  f.locator('#disclaimer-acceptance').check();f.locator('#plan-next').click();f.locator('#unit-usd').click()
  self.assertTrue(f.locator('#btc').is_visible());self.assertIn('fresh BTC/USD',f.locator('#status').inner_text());self.assert_no_web_storage()
if __name__=='__main__':unittest.main()
