# WEB-SEO-05: নোটিশ, ফলাফল, প্রশ্নব্যাংক ও স্টাডি জোনের SEO (চাকরির পাতা অপরিবর্তিত)

ব্রাঞ্চ: ওয়েবসাইট `web-seo-05` (web-redesign-04 থেকে), Laravel `release/seo-qb-17` (main থেকে)। দুটোই শুধু লোকাল কমিট।
ডিজাইন বদলানো হয়নি।

## চাকরি ও হোম পাতা অক্ষত আছে কিনা — কীভাবে যাচাই হলো

লাইভ কোড (origin/main) আর এই ব্রাঞ্চ পাশাপাশি production build-এ চালানো হয়েছে, দুটোই একই API ডেটায়
(লাইভ API-র একটি লোকাল ক্যাশ-প্রক্সি, যাতে দুই পাশে হুবহু একই তথ্য থাকে)। তুলনা করা হয়েছে:
status, redirect, `<title>`, description, robots, canonical, og/twitter, h1, সব JSON-LD (JobPosting সহ)।

- হোম, `?page=2`, ৫টি বিভাগ, অনুসন্ধান, পুরোনো চাকরি, তথ্যপাতা এবং ৮০টি চাকরির পাতা: **সবগুলো হুবহু এক**
  (সাধারণ ব্রাউজার ও Googlebot দুই ধরনের অনুরোধেই)।
- sitemap: ৪৮০টি চাকরির URL ও lastmod হুবহু এক; শুধু নতুন URL যোগ হয়েছে (নিচে)। robots.txt একই।
- চাকরির পাতায় কোনো SEO পরিবর্তন করা হয়নি — ঝুঁকি না নেওয়াই এখানে সবচেয়ে ভালো পলিশ।

## ওয়েবসাইটে যা বদলেছে

1. **নোটিশের ধরনভিত্তিক নিজস্ব পাতা** (একই নকশা): `/notices/results`, `/notices/exam-schedule`,
   `/notices/admit-card`, `/notices/viva`, `/notices/general`। প্রতিটির আলাদা শিরোনাম (সালসহ, যেমন
   "নিয়োগ পরীক্ষার ফলাফল ২০২৬: সরকারি চাকরির রেজাল্ট"), বর্ণনা, canonical, CollectionPage + BreadcrumbList।
   আগে এগুলো `?filter=` দিয়ে noindex ছিল, তাই "ফলাফল" সার্চে Google-এর কাছে কোনো পাতাই ছিল না।
   খালি ধরন noindex থাকে। পুরোনো `/notices?filter=result&page=2` → স্থায়ী 308 → `/notices/results?page=2`।
   নোটিশের নিজস্ব পাতার breadcrumb ও "সব ফলাফল" লিংক এখন নতুন পাতায়।
2. **sitemap**: ধরনের পাতা (সেই ধরনের নোটিশ থাকলে, lastmod সহ), বিষয়ভিত্তিক প্রশ্নের ২য়+ পাতা,
   `/study`, আর অ্যাডমিনের প্রশ্নপত্র প্রকাশ হলে সেগুলো ও তাদের বিভাগ।
3. **স্টাডি জোন**: schema `WebApplication` → `WebPage` (WebApplication-এ রেটিং না থাকলে Search Console ত্রুটি দেখায়)।
4. **প্রশ্নব্যাংক**: অ্যাডমিনে "সেট" হিসেবে তোলা প্রশ্নপত্র (বিসিএস, ব্যাংক…) এখন ওয়েবসাইটে আসবে
   (`/study/collections?include=sets`)। অ্যাডমিনের ক্যাটাগরি (`govt-other` ইত্যাদি) ঠিক তাকে বসে।
5. **লোডিং বার**: পাতা বদলের সময় উপরে ৩px সবুজ রেখা (position: fixed, লেআউট শিফট ০ মাপা হয়েছে, সার্ভারের HTML-এ কিছু যোগ হয় না)।
   Skeleton যোগ করা হয়নি: Next-এর loading.tsx পাতার স্ট্রিমিং বদলায়, চাকরির পাতায় ঝুঁকি।

## Laravel-এ যা বদলেছে (`release/seo-qb-17`, কোনো migration নেই)

- `GET /study/collections?include=sets` — প্রকাশিত-যাচাই করা প্রশ্নসহ সক্রিয় প্রশ্নপত্র (question set):
  `exam_category {slug,name}`, `year`, `exam_date`। প্যারামিটার ছাড়া উত্তর আগের মতো (অ্যাপ বদলায় না)।
- `GET /study/questions?collection=<সেটের slug>` — মূল প্রশ্নপত্রের ক্রমে। প্রতিটি প্রশ্নে `paper_question_no`, `subject`।
- `GET /sitemap/notices` — প্রতিটি সারিতে `kind`।
- টেস্ট: নতুন টেস্টসহ পুরো suite চলেছে; ৪টি ব্যর্থতা (JobDateModelTest, JobListPreferencesTest) main-এও আছে, এই কাজের নয়।

## লাইভে নেওয়ার ক্রম

1. Laravel `release/seo-qb-17`-এর ৪টি ফাইল লাইভ ব্রাঞ্চে আনুন (main থেকে বানানো; লাইভ যদি অন্য release লাইনে থাকে,
   `git cherry-pick 53717e1`)। migration নেই, শুধু কোড + `php artisan optimize:clear`।
2. তারপর ওয়েবসাইট (`web-redesign-04` + `web-seo-05`) main-এ → Vercel। উল্টো ক্রমেও কিছু ভাঙে না:
   পুরোনো API নতুন প্যারামিটার উপেক্ষা করে, তখন শুধু প্রশ্নপত্র আর ধরনের পাতাগুলো sitemap-এ কম থাকে।
3. লাইভের পরে Search Console: sitemap আবার জমা দিন, `/notices/results` URL Inspection → Request indexing।

## এখনো যা মানুষের হাতে

- অ্যাডমিনে প্রশ্নপত্রের প্রশ্নগুলো প্রকাশ + উত্তর যাচাই — তবেই প্রশ্নব্যাংকের তাক ভরবে।
- পরের বড় SEO ধাপ (নতুন নকশা লাগবে বলে করা হয়নি): প্রতিটি প্রশ্নের নিজস্ব পাতা।
