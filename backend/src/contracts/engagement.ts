/** Employee engagement: announcements and events, surveys, recognition and suggestions. */

export const ANNOUNCEMENT_CATEGORIES = ['GENERAL', 'POLICY', 'EVENT', 'CELEBRATION', 'ALERT'] as const;
export type AnnouncementCategory = (typeof ANNOUNCEMENT_CATEGORIES)[number];

export const ANNOUNCEMENT_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;
export type AnnouncementStatus = (typeof ANNOUNCEMENT_STATUSES)[number];

export const RSVP_RESPONSES = ['GOING', 'MAYBE', 'NOT_GOING'] as const;
export type RsvpResponse = (typeof RSVP_RESPONSES)[number];

/** DRAFT (questions editable) → OPEN (accepting responses until closed or the closing time passes) → CLOSED. */
export const SURVEY_STATUSES = ['DRAFT', 'OPEN', 'CLOSED'] as const;
export type SurveyStatus = (typeof SURVEY_STATUSES)[number];

/**
 * RATING 1–5; NPS 0–10 ("how likely are you to recommend…", scored as eNPS); CHOICE one of the options; TEXT free text.
 */
export const SURVEY_QUESTION_TYPES = ['RATING', 'NPS', 'CHOICE', 'TEXT'] as const;
export type SurveyQuestionType = (typeof SURVEY_QUESTION_TYPES)[number];

/** Anonymous results are only shown once at least this many people have responded. */
export const ANONYMITY_THRESHOLD = 3;
export const MAX_SURVEY_QUESTIONS = 40;

export const RECOGNITION_BADGES = ['TEAMWORK', 'INNOVATION', 'CUSTOMER_FIRST', 'OWNERSHIP', 'EXCELLENCE', 'HELPING_HAND'] as const;
export type RecognitionBadge = (typeof RECOGNITION_BADGES)[number];
export const MAX_RECOGNITION_RECIPIENTS = 10;

export const SUGGESTION_CATEGORIES = ['WORKPLACE', 'PROCESS', 'PRODUCT', 'CULTURE', 'BENEFITS', 'OTHER'] as const;
export type SuggestionCategory = (typeof SUGGESTION_CATEGORIES)[number];

export const SUGGESTION_STATUSES = ['NEW', 'UNDER_REVIEW', 'ACCEPTED', 'IMPLEMENTED', 'DECLINED'] as const;
export type SuggestionStatus = (typeof SUGGESTION_STATUSES)[number];

/** Birthday, work anniversary, or a festival greeting HR (or peers) send from Celebrations. */
export const WISH_KINDS = ['BIRTHDAY', 'WORK_ANNIVERSARY', 'FESTIVAL'] as const;
export type WishKind = (typeof WISH_KINDS)[number];

/** How the greeting image fills its frame. */
export const WISH_IMAGE_FITS = ['COVER', 'CONTAIN'] as const;
export type WishImageFit = (typeof WISH_IMAGE_FITS)[number];

/** Focal point when fitting the greeting image. */
export const WISH_IMAGE_ALIGNS = ['CENTER', 'TOP', 'BOTTOM', 'LEFT', 'RIGHT'] as const;
export type WishImageAlign = (typeof WISH_IMAGE_ALIGNS)[number];

/** Frame height for the greeting image. */
export const WISH_IMAGE_SIZES = ['SM', 'MD', 'LG'] as const;
export type WishImageSize = (typeof WISH_IMAGE_SIZES)[number];

/**
 * Built-in festivals with warm templates. Fixed civil dates use `monthDay`; lunar/festival dates use
 * `datesByYear` so HR still gets Diwali / Holi / Eid on the right day without looking them up.
 */
export const FESTIVAL_CATALOG = [
  {
    key: 'diwali',
    label: 'Diwali',
    emoji: '🪔',
    blurb: 'Festival of lights',
    datesByYear: { 2025: '2025-10-20', 2026: '2026-11-08', 2027: '2027-10-29', 2028: '2028-10-17' },
    templates: [
      'Wishing you and your family a bright and joyful Diwali. May the lights bring warmth to every corner of your home.',
      'Happy Diwali! Grateful to celebrate this festival of lights with our wonderful team.',
      'Diwali greetings from all of us — may prosperity, peace and happiness light up your year ahead.',
      'May this Diwali sparkle with joy, good health and sweet moments with the people you love.',
      'Warm Diwali wishes! Thank you for being part of our journey — celebrate, rest and recharge.',
    ],
  },
  {
    key: 'holi',
    label: 'Holi',
    emoji: '🎨',
    blurb: 'Festival of colours',
    datesByYear: { 2025: '2025-03-14', 2026: '2026-03-03', 2027: '2027-03-22', 2028: '2028-03-11' },
    templates: [
      'Happy Holi! May your day be filled with colour, laughter and good company.',
      'Wishing you a vibrant Holi — celebrate safely and enjoy every splash of colour.',
      'Holi greetings to the whole team — may this festival bring joy, friendship and fresh energy.',
      'May Holi’s colours brighten your spirit. Have a fun, safe and memorable celebration!',
      'Warm Holi wishes! Grateful to share this colourful festival with such a wonderful team.',
    ],
  },
  {
    key: 'eid_ul_fitr',
    label: 'Eid ul-Fitr',
    emoji: '🌙',
    blurb: 'Festival of breaking the fast',
    datesByYear: { 2025: '2025-03-31', 2026: '2026-03-20', 2027: '2027-03-10', 2028: '2028-02-27' },
    templates: [
      'Eid Mubarak! Wishing you peace, togetherness and a joyful celebration with your loved ones.',
      'Warm Eid greetings to you and your family. May this day bring happiness and rest.',
      'Eid Mubarak to everyone — may this festival fill your home with love, kindness and gratitude.',
      'Wishing you a blessed Eid. Celebrate, reconnect and enjoy every special moment.',
      'Eid Mubarak! May the spirit of this day bring calm, generosity and joy to you and yours.',
    ],
  },
  {
    key: 'christmas',
    label: 'Christmas',
    emoji: '🎄',
    blurb: 'Season of giving',
    monthDay: '12-25',
    templates: [
      'Merry Christmas! Wishing you a peaceful holiday and a warm time with the people who matter most.',
      'Season’s greetings — may your Christmas be calm, bright and full of good moments.',
      'Merry Christmas to our wonderful team! Enjoy the break, the food and the company of loved ones.',
      'Wishing you a Christmas filled with warmth, kindness and quiet joy.',
      'Happy holidays! May this Christmas bring rest, laughter and hope for the year ahead.',
    ],
  },
  {
    key: 'new_year',
    label: 'New Year',
    emoji: '🎆',
    blurb: 'Fresh beginnings',
    monthDay: '01-01',
    templates: [
      'Happy New Year! Here’s to a year of growth, kindness and great work together.',
      'Wishing you a wonderful New Year — may it bring health, joy and new opportunities.',
      'Happy New Year to the whole team! Grateful for the year behind us and excited for what’s next.',
      'Cheers to a fresh start — wishing you success, balance and happiness in the New Year.',
      'New Year greetings! May this year be kinder, brighter and full of moments worth celebrating.',
    ],
  },
  {
    key: 'republic_day',
    label: 'Republic Day',
    emoji: '🇮🇳',
    blurb: '26 January',
    monthDay: '01-26',
    templates: [
      'Happy Republic Day! Proud to build and work together in this incredible country.',
      'Wishing you a meaningful Republic Day — celebrating our constitution, diversity and shared future.',
      'Republic Day greetings to everyone. Grateful for the freedoms that let us learn, create and grow.',
      'Happy Republic Day! May we honour the values of justice, liberty and unity in all we do.',
      'Warm wishes on Republic Day — proud of our nation and the people who make our workplace special.',
    ],
  },
  {
    key: 'independence_day',
    label: 'Independence Day',
    emoji: '🕊️',
    blurb: '15 August',
    monthDay: '08-15',
    templates: [
      'Happy Independence Day! Grateful for the freedom that lets us dream and build together.',
      'Wishing you a proud Independence Day — celebrating our nation and the people who make it.',
      'Independence Day greetings! May we continue to grow with courage, kindness and purpose.',
      'Happy Independence Day to the team — honouring our past and building a brighter future together.',
      'Warm wishes on Independence Day. Proud to work alongside you in a free and diverse India.',
    ],
  },
  {
    key: 'gandhi_jayanti',
    label: 'Gandhi Jayanti',
    emoji: '🪷',
    blurb: '2 October',
    monthDay: '10-02',
    templates: [
      'On Gandhi Jayanti, wishing you a day of reflection, peace and purposeful work.',
      'Remembering the values of truth and non-violence — warm wishes on Gandhi Jayanti.',
      'Gandhi Jayanti greetings. May we lead with honesty, empathy and quiet strength.',
      'Wishing you a thoughtful Gandhi Jayanti — inspired by service, simplicity and integrity.',
      'Warm wishes on Gandhi Jayanti. May peace and purpose guide our work and our days.',
    ],
  },
] as const;

export type FestivalKey = (typeof FESTIVAL_CATALOG)[number]['key'];

export const BIRTHDAY_TEMPLATES = [
  'Happy birthday, {name}! Wishing you a year filled with joy, health and wonderful moments.',
  'Many happy returns, {name}! So glad to celebrate you with the team today.',
  'Happy birthday, {name}! Hope your day feels as special as you are to this team.',
  'Cheers to you, {name}! May this birthday bring laughter, rest and everything you wish for.',
  'Happy birthday, {name}! Thank you for being such a valued part of our team — enjoy every moment.',
] as const;

export const ANNIVERSARY_TEMPLATES = [
  'Happy work anniversary, {name}! Thank you for {years} year{s} of dedication and heart with us.',
  'Celebrating {years} year{s} with us, {name} — grateful for everything you bring to the team.',
  'Congratulations, {name}! {years} year{s} in and still making a real difference. Here’s to many more.',
  'Happy anniversary, {name}! Proud to mark {years} year{s} of your journey with us.',
  '{name}, thank you for {years} year{s} of partnership, craft and care. Happy work anniversary!',
] as const;
