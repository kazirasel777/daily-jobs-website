// GA4 ইভেন্ট পাঠানোর একমাত্র জায়গা। GA বন্ধ থাকলে (dev/preview/ad-blocker) চুপচাপ কিছুই করে না।
// নাম: job_apply_click, official_notice_click, circular_view, circular_download, notice_open,
//      question_set_view, study_zone_open, quiz_start, quiz_complete।
export type EventParams = Record<string, string | number | undefined>;

type Gtag = (command: 'event', name: string, params: EventParams) => void;

/** gtag স্ক্রিপ্ট পাতার পরে লোড হয়; খোলার সাথে সাথে পাঠানো ইভেন্ট তাই অল্প অপেক্ষা করে। */
export function track(name: string, params: EventParams = {}, tries = 20): void {
  if (typeof window === 'undefined') return;
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  if (typeof gtag === 'function') gtag('event', name, params);
  else if (tries > 0) window.setTimeout(() => track(name, params, tries - 1), 500);
}

const sent = new Set<string>();

/** একই পাতা/সেট একবার খোলা রাখলে একটাই ইভেন্ট (ফিরে এলে বা আবার রেন্ডার হলেও দ্বিতীয়টি নয়)। */
export function trackOnce(name: string, key: string | number, params: EventParams = {}): void {
  const id = `${name}|${key}`;
  if (sent.has(id)) return;
  sent.add(id);
  track(name, params);
}
