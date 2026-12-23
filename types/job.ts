// File: types/job.ts

export interface JobCategory {
  slug: string;
  name: string;
}

/** One row of /api/v1/sitemap/jobs: every once-published job, with the page's index rule. */
export interface SitemapJobItem {
  id: number;
  slug: string | null;
  availability: JobAvailability;
  /** false = thin expired page (no 60+ char text and no circular image) → noindex, so not in the sitemap. */
  indexable: boolean;
  published_at: string | null;
  updated_at: string | null;
}

export interface JobListItem {
  id: number;
  slug: string;
  title: string;
  organization_name: string | null;
  category: JobCategory | null;
  vacancies: number | null;
  location: string | null;
  circular_published_date: string | null;
  apply_start_date: string | null;
  deadline: string | null;
  days_left: number | null;
  published_at: string | null;
  updated_at?: string | null;
  recently_added: boolean;
  thumbnail_url: string | null;
  /** Older API builds omit these; treat missing as active. */
  availability?: JobAvailability;
  application_open?: boolean;
  /** App + website views (same as admin total). Older API builds omit these. */
  mobile_views?: number;
  web_views?: number;
  total_views?: number;
}

export type JobAvailability = 'active' | 'recently_expired' | 'expired' | 'archived';

export interface CircularImage {
  page_number: number;
  url: string | null;
}

export interface JobDetailSeo {
  title: string | null;
  description: string | null;
}

export interface PublicJobSource {
  id: number;
  source_name: string;
  source_role: 'original_notice' | 'issuing_authority' | 'discovery_source' | 'other' | string;
  source_type: string;
  source_url: string | null;
  publication_date: string | null;
  printed_page: string | null;
  is_verified: boolean;
  /** উৎসের নামে চাপলে যা খোলে (পত্রিকা/ই-পেপার বা অফিশিয়াল সাইট); আবেদনের লিংক কখনো নয়। */
  name_url?: string | null;
  /** নিয়োগকারী প্রতিষ্ঠানের অফিসিয়াল ওয়েবসাইট (পত্রিকা উৎসে আলাদা ঘর; ওয়েবসাইট উৎসে name_url-এর সমান)। */
  website_url?: string | null;
  /** মূল বিজ্ঞপ্তির নিজস্ব পেজ/PDF — "মূল বিজ্ঞপ্তি দেখুন"। */
  notice_url?: string | null;
  /** notice_url কোথায় নেয়: notice (নির্দিষ্ট বিজ্ঞপ্তি/PDF) | career (এই বিজ্ঞপ্তি আছে এমন নিয়োগ তালিকা); null = career।
   *  'website' শুধু পুরোনো API-তে আসত — নতুন API সাধারণ ওয়েবসাইটকে মূল বিজ্ঞপ্তি হিসেবে পাঠায় না। */
  notice_link_type?: 'notice' | 'career' | 'website' | null;
  /** true = একই যাচাইকৃত অফিসিয়াল পেজে পূর্ণ বিজ্ঞপ্তি ও আবেদন (notice_url = apply_link)। পুরোনো API-তে নেই। */
  notice_same_as_apply?: boolean;
  /** পুরোনো ক্লায়েন্টের জন্য একই তথ্য বাটন আকারে। */
  link_kind?: 'notice' | 'none' | string;
  button_label?: string | null;
  button_url?: string | null;
  source_type_label?: string | null;
}

export interface DirectorySourceItem {
  source_name: string;
  source_role: string;
  source_type: string;
  source_url: string | null;
  is_verified: boolean;
  job_count: number;
  latest_date: string | null;
  categories: Array<{ slug: string; name: string }>;
  recent_jobs: Array<{
    id: number;
    slug: string;
    title: string;
    deadline: string | null;
    availability?: JobAvailability;
  }>;
}

export interface JobDetail extends JobListItem {
  deadline_precision: string | null;
  application_method: string | null;
  apply_link: string | null;
  application_instructions: string | null;
  description: string | null;
  circular_images: CircularImage[];
  seo: JobDetailSeo;
  updated_at: string | null;
  sources?: PublicJobSource[];
  /** সম্পাদকের দেওয়া তথ্য (ঐচ্ছিক; পুরোনো API-তে নেই)। true = এক ধরনের পদ (শূন্যপদ যত-ই হোক), false = একাধিক ধরনের পদ, null = ঠিক করা হয়নি। */
  is_single_position?: boolean | null;
  /** শুধু পদের নাম ("সহকারী প্রকৌশলী"), is_single_position true হলে। */
  position_title?: string | null;
  /** নির্দিষ্ট কর্মস্থলের শহর/জেলা। */
  workplace_city?: string | null;
  /** যে পরীক্ষার প্রশ্নব্যাংক এই চাকরির প্রস্তুতিতে লাগে। */
  question_category?: { slug: string; name: string } | null;
  related_notices?: RelatedNotice[];
}

/** চাকরির পাতায় দেখানো নোটিশ। linked = এই চাকরিরই নোটিশ; organization = একই প্রতিষ্ঠানের। */
export interface RelatedNotice {
  id: number;
  slug: string | null;
  title: string;
  kind_label: string;
  notice_date: string | null;
  event_date: string | null;
  notice_status_label: string | null;
  relation: 'linked' | 'organization';
}

/** নোটিশের পাতায় দেখানো চাকরি। */
export interface RelatedJob {
  id: number;
  slug: string | null;
  title: string;
  organization_name: string | null;
  deadline: string | null;
  application_open: boolean;
  relation: 'linked' | 'organization';
}

export interface PaginationMeta {
  current_page: number;
  from?: number | null;
  last_page: number;
  per_page?: number;
  to?: number | null;
  total: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  links?: Record<string, string | null>;
  meta: PaginationMeta;
}

export interface SingleResponse<T> {
  data: T;
}

export interface Topic {
  id: number;
  name: string;
  slug: string;
  parent_id: number | null;
}

export interface Subject {
  id: number;
  name: string;
  slug: string;
  question_count: number;
  topics: Topic[];
}

export interface QuestionCollection {
  id: number;
  slug: string;
  name: string;
  type: string;
  job_post_id: number | null;
  question_count: number;
  /** শুধু পড়ার পাতায় বাড়তি যে কটি প্রশ্ন (উত্তর নেই, স্কোরে নয়); question_count-এ ধরা নেই। */
  reading_only_count?: number;
  updated_at?: string | null;
}

export interface StimulusImage {
  url: string; // public URL, or a signed one that expires (private disk)
  width: number | null;
  height: number | null;
  alt: string; // plain-text description derived from the stimulus body
}

export interface QuestionStimulus {
  id: number;
  kind: string; // passage | image | chart
  title: string | null;
  body: string;
  /** Older API builds omit it; null when there is no image or the file is unavailable. */
  image?: StimulusImage | null;
}

export interface Question {
  id: number;
  type: string;
  origin: string; // past_exam | admin_written | agent_generated
  question_text: string;
  options: {
    a: string;
    b: string;
    c: string;
    d: string;
  };
  stimulus: QuestionStimulus | null;
  correct_option?: string | null;
  explanation?: string | null;
  /** মূল প্রশ্নপত্রের প্রশ্ন নম্বর (প্রস্তাবিত API ঘর; পুরোনো API-তে নেই)। */
  paper_question_no?: number | null;
  /** false = সঠিক উত্তর নেই, শুধু পড়ার জন্য (include=reading_only দিলে আসে)। */
  scored?: boolean;
  /** সঠিক উত্তর না থাকার কারণ */
  answer_note?: string | null;
}

export interface CurrentAffair {
  id: number;
  question: string;
  answer: string;
  affair_date: string | null;
  category: string | null;
  linked_question_count: number;
}
