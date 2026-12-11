/**
 * EN/BG starter content for the public website, seeded once by the
 * 20261209_170000_seed_site_content migration. Edit the live copy in Payload.
 *
 * LEGAL PAGES ARE DRAFTS: have them reviewed by a lawyer and fill in the
 * [bracketed] company details before relying on them.
 */

type Localized = { en: string; bg: string }

export type StarterPage = {
  slug: string
  showCta: boolean
  title: Localized
  intro: Localized
  metaTitle: Localized
  metaDescription: Localized
  /** Markdown, converted to Lexical rich text */
  content: Localized
}

export type StarterFaq = {
  topic: 'general' | 'planning' | 'guests' | 'account'
  question: Localized
  /** Markdown */
  answer: Localized
}

const COMPANY = {
  en: '[Company legal name], [registered address], company ID (UIC/EIK) [number]',
  bg: '[Наименование на дружеството], [адрес на управление], ЕИК [номер]',
}
const EMAIL = '[privacy@your-domain.com]'

export const STARTER_PAGES: StarterPage[] = [
  {
    slug: 'about',
    showCta: true,
    title: { en: 'About Vows & Venues', bg: 'За Vows & Venues' },
    intro: {
      en: 'Vows & Venues is a wedding planning app for couples and wedding agencies: venues, budget, guests, checklist and an AI planner in one shared workspace, in English and Bulgarian.',
      bg: 'Vows & Venues е приложение за планиране на сватба за двойки и сватбени агенции: места, бюджет, гости, задачи и AI организатор в едно общо пространство, на български и английски.',
    },
    metaTitle: { en: 'About Us', bg: 'За нас' },
    metaDescription: {
      en: 'Vows & Venues is a wedding planning workspace for couples and agencies: venues, budget, guests, timeline and an AI planner in one place.',
      bg: 'Vows & Venues е работно пространство за планиране на сватба за двойки и агенции: места, бюджет, гости, програма и AI организатор на едно място.',
    },
    content: {
      en: `**In short:** Vows & Venues replaces the spreadsheets, screenshots and chat threads of wedding planning with one calm workspace that the couple, their families and their planner can all share.

## Why did we build Vows & Venues?

Planning a wedding is a long project squeezed around busy lives. In Bulgaria, [20,643 civil marriages were registered in 2024](https://www.nsi.bg/tsb/wp-content/uploads/2025/12/Brakove-i-razvodi_Dobrich-2024.pdf), and the average age at first marriage is 33.8 for men and 30.9 for women (NSI) — most couples plan their wedding alongside full-time careers. We built Vows & Venues so everything lives in one place, and so the people helping you see the same plan.

## What can you do with Vows & Venues?

- **Compare venues** side by side: price per guest, capacity, dates and your own notes.
- **Keep the budget honest** with categories, targets, payments and who is contributing what.
- **Collect RSVPs** with a private link for every guest, including dietary needs and plus-ones.
- **Follow a checklist** built around your date, and a day-of timeline you can share.
- **Ask Eve**, the Vows & Venues AI planner, to add tasks, check the budget or draft a timeline.

## Is Vows & Venues for wedding planners too?

Yes. Agencies run many weddings at once, invite each couple into their own workspace and keep client details separate. See [For wedding planners](/for-wedding-planners).

## Where is my data kept?

In the European Union. We only use it to run the service, and you can export or delete it at any time. Read the [Privacy Policy](/privacy).`,
      bg: `**Накратко:** Vows & Venues заменя таблиците, снимките на екрана и безкрайните чатове около сватбата с едно спокойно пространство, което двойката, семействата и агенцията споделят.

## Защо създадохме Vows & Venues?

Сватбата е дълъг проект, който се планира покрай натоварения живот. През 2024 г. в България са [сключени 20 643 граждански брака](https://www.nsi.bg/tsb/wp-content/uploads/2025/12/Brakove-i-razvodi_Dobrich-2024.pdf), а средната възраст при първи брак е 33,8 години за мъжете и 30,9 за жените (НСИ) — повечето двойки планират сватбата покрай пълен работен ден. Създадохме Vows & Venues, за да е всичко на едно място и хората, които помагат, да виждат същия план.

## Какво можете да правите с Vows & Venues?

- **Сравнявайте места** едно до друго: цена на гост, капацитет, дати и вашите бележки.
- **Дръжте бюджета под контрол** с категории, цели, плащания и кой с колко участва.
- **Събирайте отговори от гостите** с личен линк за всеки, включително хранителни предпочитания и придружители.
- **Следвайте списък със задачи**, подреден спрямо датата ви, и програма за деня, която можете да споделите.
- **Попитайте Ева**, AI организатора на Vows & Venues, да добави задачи, да провери бюджета или да подготви програма.

## Подходящ ли е Vows & Venues и за сватбени агенции?

Да. Агенциите водят много сватби едновременно, канят всяка двойка в собствено пространство и пазят данните на клиентите отделно. Вижте [За сватбени агенции](/for-wedding-planners).

## Къде се съхраняват данните ми?

В Европейския съюз. Използваме ги само за предоставяне на услугата и можете да ги изтеглите или изтриете по всяко време. Прочетете [Политиката за поверителност](/privacy).`,
    },
  },
  {
    slug: 'ai-wedding-planner',
    showCta: true,
    title: { en: 'AI wedding planner', bg: 'AI сватбен организатор' },
    intro: {
      en: 'Eve, the AI wedding planner in Vows & Venues, sets up your wedding in a two-minute chat — checklist, budget and day-of timeline — then keeps them on track.',
      bg: 'Ева, AI сватбеният организатор във Vows & Venues, подготвя сватбата ви в двуминутен разговор — задачи, бюджет и програма за деня — и после ги следи.',
    },
    metaTitle: { en: 'AI Wedding Planner', bg: 'AI сватбен организатор' },
    metaDescription: {
      en: 'Plan your wedding with an AI assistant that builds your checklist, budget and day-of timeline and answers questions in English or Bulgarian.',
      bg: 'Планирайте сватбата с AI асистент, който подготвя задачите, бюджета и програмата за деня и отговаря на български или английски.',
    },
    content: {
      en: `**In short:** an AI wedding planner turns a few answers about your date, guests, budget and priorities into a ready-made plan. In Vows & Venues that planner is Eve, and she works inside your real checklist, budget and timeline — not in a separate chat.

## What is an AI wedding planner?

It's an assistant that understands wedding planning and can act on your plan. You ask in plain language ("What's left to book this month?"), and it answers from your own data or makes the change for you.

## How does Eve set up a wedding?

Instead of a long form, Eve asks a few questions: your date (or season), guest count, budget and what matters most. Tap an answer, type your own, or skip. About two minutes later your workspace is ready.

## What can Eve do after setup?

- **Build and adjust your checklist** around the date, from booking the venue to the final fitting.
- **Set up the budget** with sensible categories and the contributions you mentioned.
- **Draft a day-of timeline** you can reorder and share with vendors.
- **Answer questions about your plan:** "How much have we paid so far?"
- **Make changes on request:** add a task, record a payment, update a guest.

## Why does an AI planner help?

Engagements are long — [the average engagement lasted 15 months](https://www.businesswire.com/news/home/20250227544757/en) according to The Knot's 2025 Real Weddings Study (US couples). Over that time, details slip. Eve keeps the whole plan in view and reminds you what's next.

## Is Eve in control of my wedding?

No — you are. Eve suggests; you decide. Every change appears in your workspace and can be edited or undone, and she only sees the wedding you're working on.

## Which languages does Eve speak?

English and Bulgarian. She switches together with the rest of Vows & Venues.`,
      bg: `**Накратко:** AI сватбеният организатор превръща няколко отговора за датата, гостите, бюджета и приоритетите ви в готов план. Във Vows & Venues този организатор е Ева и тя работи директно в истинските ви задачи, бюджет и програма — не в отделен чат.

## Какво е AI сватбен организатор?

Асистент, който разбира от сватбено планиране и може да действа по плана ви. Питате с обикновени думи („Какво остава да резервираме този месец?“), а той отговаря от вашите данни или прави промяната вместо вас.

## Как Ева подготвя сватбата?

Вместо дълъг формуляр, Ева задава няколко въпроса: датата (или сезона), броя гости, бюджета и кое е най-важно. Изберете отговор, напишете свой или пропуснете. След около две минути пространството ви е готово.

## Какво прави Ева след това?

- **Подготвя и пренарежда задачите** спрямо датата — от резервацията на мястото до последната проба.
- **Настройва бюджета** с подходящи категории и вноските, които сте споменали.
- **Чертае програма за деня**, която можете да пренареждате и да споделите с доставчиците.
- **Отговаря на въпроси за плана ви:** „Колко сме платили досега?“
- **Прави промени по ваша молба:** добавя задача, отбелязва плащане, обновява гост.

## Защо AI организаторът помага?

Годежите са дълги — [средният годеж е 15 месеца](https://www.businesswire.com/news/home/20250227544757/en) според проучването Real Weddings Study 2025 на The Knot (двойки от САЩ). За толкова време детайлите се губят. Ева държи целия план пред очите ви и напомня какво следва.

## Ева ли решава вместо мен?

Не — решавате вие. Ева предлага, а всяка промяна се вижда в пространството ви и може да бъде редактирана или отменена. Тя вижда само сватбата, по която работите.

## На какви езици говори Ева?

На български и английски. Сменя езика заедно с останалата част от Vows & Venues.`,
    },
  },
  {
    slug: 'wedding-budget-planner',
    showCta: true,
    title: { en: 'Wedding budget planner', bg: 'Планиране на сватбен бюджет' },
    intro: {
      en: 'The Vows & Venues budget planner shows where every euro or lev goes: targets per category, deposits and payments, and who is contributing.',
      bg: 'Бюджетът във Vows & Venues показва къде отива всяко евро и лев: цели по категории, капари и плащания и кой с колко участва.',
    },
    metaTitle: { en: 'Wedding Budget Planner', bg: 'Сватбен бюджет — планиране' },
    metaDescription: {
      en: 'A simple wedding budget planner: set targets by category, track deposits and payments, and share the budget with your partner or planner.',
      bg: 'Лесно планиране на сватбения бюджет: цели по категории, капари и плащания, споделен бюджет с партньора или агенцията.',
    },
    content: {
      en: `**In short:** start from a total, split it into categories, then record every quote, deposit and payment as it happens. The number that moves your budget most is cost per guest — so set your guest count early.

## How much does a wedding cost?

It depends heavily on the country, season and guest count. As a reference point, [The Knot's 2026 Real Weddings Study](https://www.theknot.com/content/wedding-data-insights/real-weddings-study) found an average of **$34,200** for US couples married in 2025, or about **$292 per guest**. Costs in Bulgaria and much of Europe are typically lower, but the per-guest logic is the same: every extra table adds food, drinks, seating, favours and stationery.

## How should we split a wedding budget?

A common rule of thumb (not a rule — adjust it to your priorities):

- Venue and catering: 40–50%
- Photography and video: 10–12%
- Attire and beauty: 8–10%
- Music and entertainment: 6–8%
- Flowers and decoration: 6–8%
- Everything else (stationery, transport, rings, favours): 15–20%

Keep 5–10% unallocated as a buffer for surprises.

## How do we track who pays for what?

In Vows & Venues, record contributions from each family or from joint savings, and see at a glance how much is covered and what's left. Everyone you invite sees the same up-to-date totals.

## Can we plan in more than one currency?

Yes — plan in EUR, BGN, USD or GBP, whichever your vendors quote in.`,
      bg: `**Накратко:** започнете от обща сума, разделете я по категории и записвайте всяка оферта, капаро и плащане веднага. Най-силно бюджетът се влияе от цената на гост — затова определете броя гости рано.

## Колко струва една сватба?

Зависи силно от държавата, сезона и броя гости. За ориентир: [проучването Real Weddings Study 2026 на The Knot](https://www.theknot.com/content/wedding-data-insights/real-weddings-study) отчита средно **34 200 долара** за двойки от САЩ, сключили брак през 2025 г., или около **292 долара на гост**. В България и голяма част от Европа разходите обикновено са по-ниски, но логиката на цената на гост е същата: всяка допълнителна маса означава още храна, напитки, места, подаръци и покани.

## Как да разпределим сватбения бюджет?

Често използвано правило (ориентир, не закон — съобразете го с приоритетите си):

- Място и кетъринг: 40–50%
- Фотография и видео: 10–12%
- Облекло и красота: 8–10%
- Музика и забавления: 6–8%
- Цветя и украса: 6–8%
- Всичко останало (покани, транспорт, халки, подаръци за гостите): 15–20%

Оставете 5–10% неразпределени като резерв за изненади.

## Как да следим кой за какво плаща?

Във Vows & Venues отбелязвате вноските от всяко семейство или от общите спестявания и виждате с един поглед колко е покрито и колко остава. Всички поканени виждат едни и същи актуални суми.

## Може ли да планираме в различни валути?

Да — в евро, лева, долари или паунди, според офертите на доставчиците.`,
    },
  },
  {
    slug: 'guest-list-rsvp',
    showCta: true,
    title: { en: 'Wedding guest list & online RSVP', bg: 'Списък с гости и онлайн потвърждения' },
    intro: {
      en: 'With Vows & Venues every guest gets a private RSVP link, and you see a live headcount with dietary needs and plus-ones — no spreadsheets, no chasing.',
      bg: 'С Vows & Venues всеки гост получава личен линк за потвърждение, а вие виждате актуален брой с хранителни предпочитания и придружители — без таблици и звънене.',
    },
    metaTitle: { en: 'Wedding Guest List & RSVP', bg: 'Списък с гости и RSVP за сватба' },
    metaDescription: {
      en: 'Manage your wedding guest list and collect RSVPs online with private links, dietary needs, plus-ones and live headcounts.',
      bg: 'Управлявайте списъка с гости и събирайте потвърждения онлайн: лични линкове, хранителни предпочитания, придружители и актуален брой.',
    },
    content: {
      en: `**In short:** keep one guest list, send each guest a personal RSVP link, and let the answers update your headcount automatically.

## How many guests do weddings usually have?

[The Knot's 2026 Real Weddings Study](https://www.theknot.com/content/wedding-data-insights/real-weddings-study) reports an average of **117 guests** for US couples married in 2025. Whatever your number, the guest list drives the venue size and most of the budget, so it's worth settling early.

## How does online RSVP work in Vows & Venues?

Each guest gets a personal link — no account or password needed. They confirm attendance, add a plus-one if you allowed one, and tell you about allergies or dietary needs. Their answer appears in your list immediately.

## How do we keep track of who has answered?

The headcount shows who is coming, who declined and who still needs a reminder. Numbers for the caterer are always one click away.

## Can guests see each other's answers?

No. RSVP pages are hidden from search engines, and each guest only sees their own invitation.`,
      bg: `**Накратко:** водете един списък с гости, изпратете на всеки личен линк за потвърждение и оставете отговорите сами да обновят броя.

## Колко гости има на една сватба?

[Проучването Real Weddings Study 2026 на The Knot](https://www.theknot.com/content/wedding-data-insights/real-weddings-study) отчита средно **117 гости** при двойки от САЩ, сключили брак през 2025 г. Каквото и да е вашето число, списъкът с гости определя размера на мястото и по-голямата част от бюджета — затова си струва да го уточните рано.

## Как работят онлайн потвържденията във Vows & Venues?

Всеки гост получава личен линк — без профил и парола. Потвърждава присъствие, добавя придружител, ако сте позволили, и споделя алергии или хранителни предпочитания. Отговорът се появява в списъка веднага.

## Как да следим кой е отговорил?

Броят показва кой идва, кой е отказал и на кого трябва да напомните. Числата за кетъринга са винаги на един клик разстояние.

## Виждат ли гостите отговорите на другите?

Не. Страниците за потвърждение са скрити от търсачките и всеки гост вижда само своята покана.`,
    },
  },
  {
    slug: 'wedding-venue-comparison',
    showCta: true,
    title: { en: 'Compare wedding venues', bg: 'Сравнете места за сватба' },
    intro: {
      en: 'Vows & Venues puts every venue you are considering side by side — price per guest, capacity, dates and what’s included — so you can choose with confidence.',
      bg: 'Vows & Venues поставя всички места, които обмисляте, едно до друго — цена на гост, капацитет, дати и какво е включено — за да изберете уверено.',
    },
    metaTitle: { en: 'Wedding Venue Comparison', bg: 'Сравнение на места за сватба' },
    metaDescription: {
      en: 'Compare wedding venues side by side: price per guest, capacity, available dates, what is included and your own notes.',
      bg: 'Сравнете местата за сватба едно до друго: цена на гост, капацитет, свободни дати, какво е включено и вашите бележки.',
    },
    content: {
      en: `**In short:** shortlist three to five venues, compare them on total cost for your guest count (not just price per person), and book early — the venue is usually the first and most time-sensitive decision.

## How far in advance should we book a wedding venue?

Most couples book **11–14 months ahead**, and venues are typically booked before any other vendor, according to [WeddingPro](https://vendors.weddingpro.com/5-things-venues-should-know-book-more-couples-2023-ph). The same research found nearly **80% of couples start researching venues within two months of getting engaged**. Popular dates in summer and early autumn go first; weekdays and the off-season leave more room.

## How do we compare venues fairly?

Add each venue with its price per guest, minimum spend, capacity, available dates and what's included. Vows & Venues lines them up so the real differences — and the total for your guest count — are obvious.

## Can venues fill in their own details?

Yes. Send a venue a private questionnaire link; they enter their offer and it appears in your comparison — no retyping from PDFs.

## What should we ask every venue?

- Is there a minimum number of guests or a minimum spend?
- What is included: tables, linen, staff, sound system, parking?
- Until what time can the party continue?
- Can we bring our own drinks or vendors?
- What is the plan for bad weather at an outdoor ceremony?
- What deposit is required, and when is it refundable?`,
      bg: `**Накратко:** изберете три до пет места, сравнете ги по общата цена за вашия брой гости (не само по цена на човек) и резервирайте рано — мястото обикновено е първото и най-спешно решение.

## Колко рано да резервираме място за сватба?

Повечето двойки резервират **11–14 месеца предварително**, а мястото обикновено се запазва преди всички други доставчици, според [WeddingPro](https://vendors.weddingpro.com/5-things-venues-should-know-book-more-couples-2023-ph). Същото проучване показва, че близо **80% от двойките започват да търсят място до два месеца след годежа**. Популярните дати през лятото и ранната есен се запълват първи; делничните дни и извън сезона дават повече свобода.

## Как да сравним местата честно?

Добавете всяко място с цената на гост, минималната сума, капацитета, свободните дати и какво е включено. Vows & Venues ги подрежда така, че истинските разлики — и общата сума за вашия брой гости — да са ясни.

## Могат ли местата сами да попълнят данните?

Да. Изпратете на мястото личен линк към въпросник; те въвеждат офертата си и тя се появява в сравнението ви — без преписване от PDF файлове.

## Какво да попитаме всяко място?

- Има ли минимален брой гости или минимална сума?
- Какво е включено: маси, покривки, персонал, озвучаване, паркинг?
- До колко часа може да продължи празникът?
- Можем ли да донесем собствени напитки или доставчици?
- Какъв е планът при лошо време за церемония на открито?
- Какво капаро се изисква и кога се връща?`,
    },
  },
  {
    slug: 'for-wedding-planners',
    showCta: true,
    title: { en: 'Software for wedding planners & agencies', bg: 'Софтуер за сватбени агенции и организатори' },
    intro: {
      en: 'Vows & Venues lets wedding agencies run every client wedding from one dashboard and give each couple a workspace of their own, with client data kept separate.',
      bg: 'Vows & Venues позволява на сватбените агенции да водят всички сватби на клиентите от едно табло и да дадат на всяка двойка собствено пространство, като данните остават отделни.',
    },
    metaTitle: { en: 'Software for Wedding Planners', bg: 'Софтуер за сватбени агенции' },
    metaDescription: {
      en: 'Wedding planning software for agencies: manage many weddings, invite couples, share budgets, guest lists and timelines, with client data kept separate.',
      bg: 'Софтуер за сватбени агенции: водете много сватби, канете двойките, споделяйте бюджет, гости и програма, а данните на клиентите остават отделни.',
    },
    content: {
      en: `**In short:** one login for all your client weddings, a shared workspace with each couple, and a new client set up in minutes.

## How do agencies manage many weddings in Vows & Venues?

Switch between client weddings in a click. Each wedding has its own venues, budget, guests, tasks and timeline, so nothing from one client leaks into another.

## Can the couple work in the same plan?

Yes. Add the couple as collaborators so they can follow progress, answer questions and update their guest list — without endless email threads.

## How fast can we onboard a new client?

A few minutes. Create the wedding through Eve's guided chat or the step-by-step form, with a checklist and budget ready from day one.

## Who can see a client's data?

Each couple only sees their own wedding; your agency sees all of them. Data is hosted in the EU.`,
      bg: `**Накратко:** един вход за всички сватби на клиентите, общо пространство с всяка двойка и нов клиент, подготвен за минути.

## Как агенциите водят много сватби във Vows & Venues?

Превключвате между сватбите на клиентите с един клик. Всяка сватба има свои места, бюджет, гости, задачи и програма, така че нищо от един клиент не попада при друг.

## Може ли двойката да работи в същия план?

Да. Добавете двойката като участници, за да следят напредъка, да отговарят на въпроси и да обновяват списъка с гости — без безкрайни имейли.

## Колко бързо добавяме нов клиент?

За няколко минути. Създайте сватбата чрез разговор с Ева или стъпка по стъпка, със задачи и бюджет още от първия ден.

## Кой вижда данните на клиента?

Всяка двойка вижда само своята сватба, а агенцията — всички. Данните се съхраняват в ЕС.`,
    },
  },
  {
    slug: 'terms',
    showCta: false,
    title: { en: 'Terms & Conditions', bg: 'Общи условия' },
    intro: {
      en: 'The rules for using Vows & Venues. Please read them before creating an account.',
      bg: 'Правилата за използване на Vows & Venues. Моля, прочетете ги, преди да създадете профил.',
    },
    metaTitle: { en: 'Terms & Conditions', bg: 'Общи условия' },
    metaDescription: {
      en: 'Terms and conditions for using the Vows & Venues wedding planning service.',
      bg: 'Общи условия за използване на услугата за планиране на сватби Vows & Venues.',
    },
    content: {
      en: `> **Draft for legal review.** Replace the bracketed details and have this text checked by a lawyer before publishing.

## 1. Who we are

Vows & Venues is provided by ${COMPANY.en} ("we", "us"). Contact: ${EMAIL}.

## 2. The service

Vows & Venues is an online workspace for planning weddings: venues, budget, guests and RSVPs, tasks, timelines and an AI assistant. We may change or improve features over time.

## 3. Your account

You must be at least 18 years old. Keep your password safe and tell us about any unauthorised use. You are responsible for activity in your account and for the people you invite to a wedding.

## 4. Your content

Content you add (guest details, notes, files) remains yours. You give us permission to store and process it only to provide the service. You confirm you may share the personal data of guests and others you add, and that you will use it only for organising the event.

## 5. Acceptable use

Do not misuse the service: no unlawful content, spam, attempts to access other users' data, or interference with the platform.

## 6. The AI assistant

Eve's suggestions are generated automatically and may be inaccurate. Check important details (prices, dates, contracts) yourself. Do not rely on Eve for legal, financial or medical advice.

## 7. Fees

The service is currently free. If we introduce paid plans, we will tell you in advance and you will not be charged without agreeing.

## 8. Availability and liability

We work to keep the service available but cannot guarantee it will always be uninterrupted or error-free. To the extent permitted by law, we are not liable for indirect losses or for decisions made with vendors. Nothing in these terms limits rights you have as a consumer under applicable law.

## 9. Ending your account

You can delete your account at any time. We may suspend accounts that break these terms. After deletion, your data is removed as described in the [Privacy Policy](/privacy).

## 10. Changes and law

We may update these terms and will notify you of significant changes. These terms are governed by the laws of [Bulgaria]; consumer protection rules of your country of residence still apply. EU consumers can also use the Online Dispute Resolution platform: https://ec.europa.eu/consumers/odr.`,
      bg: `> **Чернова за правен преглед.** Попълнете данните в скоби и проверете текста с юрист преди публикуване.

## 1. Кои сме ние

Vows & Venues се предоставя от ${COMPANY.bg} („ние“). Контакт: ${EMAIL}.

## 2. Услугата

Vows & Venues е онлайн пространство за планиране на сватби: места, бюджет, гости и потвърждения, задачи, програма и AI асистент. Възможно е да променяме или подобряваме функциите с времето.

## 3. Вашият профил

Трябва да сте навършили 18 години. Пазете паролата си и ни уведомете за неразрешено използване. Отговаряте за действията в профила си и за хората, които каните в сватба.

## 4. Вашето съдържание

Съдържанието, което добавяте (данни за гости, бележки, файлове), остава ваше. Разрешавате ни да го съхраняваме и обработваме само за предоставяне на услугата. Потвърждавате, че имате право да споделите личните данни на гостите и другите лица, които добавяте, и че ще ги използвате само за организиране на събитието.

## 5. Допустимо използване

Не злоупотребявайте с услугата: без незаконно съдържание, спам, опити за достъп до данни на други потребители или намеса в платформата.

## 6. AI асистентът

Предложенията на Ева се генерират автоматично и може да са неточни. Проверявайте важните данни (цени, дати, договори) сами. Не разчитайте на Ева за правни, финансови или медицински съвети.

## 7. Цена

В момента услугата е безплатна. Ако въведем платени планове, ще ви уведомим предварително и няма да бъдете таксувани без съгласие.

## 8. Достъпност и отговорност

Стремим се услугата да е достъпна, но не можем да гарантираме, че винаги ще работи без прекъсвания или грешки. Доколкото законът позволява, не носим отговорност за косвени загуби или за решения, взети с доставчици. Нищо в тези условия не ограничава правата ви като потребител по приложимото право.

## 9. Прекратяване

Можете да изтриете профила си по всяко време. Може да спрем профили, които нарушават тези условия. След изтриване данните се премахват, както е описано в [Политиката за поверителност](/privacy).

## 10. Промени и приложимо право

Може да обновяваме условията и ще ви уведомим за съществени промени. Приложимо е правото на [Република България]; защитата на потребителите в държавата ви на пребиваване продължава да важи. Потребителите в ЕС могат да използват и платформата за онлайн решаване на спорове: https://ec.europa.eu/consumers/odr.`,
    },
  },
  {
    slug: 'privacy',
    showCta: false,
    title: { en: 'Privacy Policy', bg: 'Политика за поверителност' },
    intro: {
      en: 'What personal data we collect, why, where it is stored and the rights you have under the GDPR.',
      bg: 'Какви лични данни събираме, защо, къде се съхраняват и какви права имате според GDPR.',
    },
    metaTitle: { en: 'Privacy Policy', bg: 'Политика за поверителност' },
    metaDescription: {
      en: 'How Vows & Venues collects, uses and protects personal data, and how to exercise your GDPR rights.',
      bg: 'Как Vows & Venues събира, използва и защитава личните данни и как да упражните правата си по GDPR.',
    },
    content: {
      en: `> **Draft for legal review.** Replace the bracketed details, confirm the processor list and have this text checked by a lawyer before publishing.

## Controller

${COMPANY.en}. Contact for privacy questions: ${EMAIL}.

## What we collect

- **Account data:** name, email, password (stored hashed), account type and agency name.
- **Wedding data you enter:** dates, venues, budget items, tasks, timeline, notes and files.
- **Guest data:** names, contact details, RSVP answers, dietary needs and plus-ones added by you or by the guest through their RSVP link.
- **Messages:** what you send through the contact form and conversations with the AI assistant.
- **Technical data:** a session cookie to keep you signed in, a cookie for your active wedding, and server logs (IP address, browser) kept for security.

We do not use advertising or tracking cookies.

## Why we use it (legal basis)

- To provide the service you signed up for — **contract** (Art. 6(1)(b) GDPR).
- To keep the service secure and prevent abuse — **legitimate interests** (Art. 6(1)(f)).
- To answer your messages — **legitimate interests** or steps before a contract.
- To meet legal obligations, such as accounting — **legal obligation** (Art. 6(1)(c)).

For guest data, the couple or agency who adds the guest decides how it is used; we process it on their behalf.

## Who processes it for us

- **Vercel Inc.** — website hosting.
- **Neon** — database, hosted in the EU (Frankfurt).
- **Cloudflare R2** — file storage.
- **AI model providers via Vercel AI Gateway** — only the messages you send to the AI assistant and the wedding context needed to answer.

Where data leaves the EEA, transfers rely on the EU–US Data Privacy Framework or Standard Contractual Clauses. [Confirm and list each provider's safeguards.]

## How long we keep it

Account and wedding data are kept while your account is active and deleted within [30] days after you delete it. Contact messages are kept for up to [24] months. Backups expire within [30] days.

## Your rights

You can ask to access, correct, delete, restrict or export your data, and object to processing based on legitimate interests. Write to ${EMAIL}. You may also complain to your data protection authority — in Bulgaria, the Commission for Personal Data Protection (cpdp.bg).

## Changes

We will post updates on this page and change the "last updated" date above.`,
      bg: `> **Чернова за правен преглед.** Попълнете данните в скоби, потвърдете списъка с обработващи и проверете текста с юрист преди публикуване.

## Администратор

${COMPANY.bg}. Контакт по въпроси за поверителност: ${EMAIL}.

## Какви данни събираме

- **Данни за профила:** име, имейл, парола (съхранявана криптирана), вид профил и име на агенцията.
- **Данни за сватбата, които въвеждате:** дати, места, бюджет, задачи, програма, бележки и файлове.
- **Данни за гостите:** имена, контакти, отговори, хранителни предпочитания и придружители, добавени от вас или от госта чрез неговия линк.
- **Съобщения:** изпратеното през формата за контакт и разговорите с AI асистента.
- **Технически данни:** бисквитка за сесията, бисквитка за активната сватба и сървърни логове (IP адрес, браузър), пазени за сигурност.

Не използваме рекламни или проследяващи бисквитки.

## Защо ги използваме (правно основание)

- За предоставяне на услугата — **договор** (чл. 6, пар. 1, б. „б“ GDPR).
- За сигурност и предотвратяване на злоупотреби — **легитимен интерес** (чл. 6, пар. 1, б. „е“).
- За отговор на съобщенията ви — **легитимен интерес** или стъпки преди сключване на договор.
- За спазване на законови задължения, напр. счетоводни — **законово задължение** (чл. 6, пар. 1, б. „в“).

За данните на гостите решенията взема двойката или агенцията, която ги добавя; ние ги обработваме от тяхно име.

## Кой ги обработва за нас

- **Vercel Inc.** — хостинг на сайта.
- **Neon** — база данни в ЕС (Франкфурт).
- **Cloudflare R2** — съхранение на файлове.
- **Доставчици на AI модели чрез Vercel AI Gateway** — само съобщенията към AI асистента и контекста за сватбата, нужен за отговора.

Когато данни напускат ЕИП, прехвърлянето се основава на Рамката за защита на данните ЕС–САЩ или на стандартни договорни клаузи. [Потвърдете и опишете гаранциите за всеки доставчик.]

## Колко дълго ги пазим

Данните за профила и сватбата се пазят, докато профилът е активен, и се изтриват до [30] дни след изтриването му. Съобщенията от формата за контакт се пазят до [24] месеца. Резервните копия изтичат до [30] дни.

## Вашите права

Можете да поискате достъп, коригиране, изтриване, ограничаване или преносимост на данните си и да възразите срещу обработване на основание легитимен интерес. Пишете на ${EMAIL}. Можете да подадете жалба и до Комисията за защита на личните данни (cpdp.bg).

## Промени

Ще публикуваме промените на тази страница и ще обновим датата „последна промяна“ по-горе.`,
    },
  },
]

export const STARTER_FAQS: StarterFaq[] = [
  {
    topic: 'general',
    question: { en: 'What is Vows & Venues?', bg: 'Какво е Vows & Venues?' },
    answer: {
      en: 'Vows & Venues is a wedding planning web app for couples and wedding agencies. It combines venue comparison, budget, guest list with online RSVPs, a checklist, a day-of timeline and Eve, an AI planning assistant, in one shared workspace — in English and Bulgarian.',
      bg: 'Vows & Venues е уеб приложение за планиране на сватба за двойки и сватбени агенции. Обединява сравнение на места, бюджет, списък с гости с онлайн потвърждения, задачи, програма за деня и Ева, AI асистент за планиране, в едно общо пространство — на български и английски.',
    },
  },
  {
    topic: 'planning',
    question: { en: 'How far in advance should we book a wedding venue?', bg: 'Колко рано да резервираме място за сватба?' },
    answer: {
      en: 'Aim for 11–14 months before the wedding: that is when most couples book, and the venue is usually the first vendor they secure ([WeddingPro](https://vendors.weddingpro.com/5-things-venues-should-know-book-more-couples-2023-ph)). Peak summer and early-autumn dates go first; weekdays and the off-season are easier. Compare your shortlist with the [venue comparison](/wedding-venue-comparison).',
      bg: 'Добре е 11–14 месеца преди сватбата: тогава резервират повечето двойки, а мястото обикновено е първият доставчик, който запазват ([WeddingPro](https://vendors.weddingpro.com/5-things-venues-should-know-book-more-couples-2023-ph)). Летните и ранноесенните дати се запълват първи; делничните дни и извън сезона е по-лесно. Сравнете избраните места със [сравнението на места](/wedding-venue-comparison).',
    },
  },
  {
    topic: 'planning',
    question: { en: 'How much does a wedding cost?', bg: 'Колко струва една сватба?' },
    answer: {
      en: 'It depends mostly on your guest count and location. For reference, The Knot’s 2026 Real Weddings Study found an average of $34,200 (about $292 per guest) for US weddings in 2025 ([source](https://www.theknot.com/content/wedding-data-insights/real-weddings-study)); costs in Bulgaria are typically lower. Set your own targets in the [wedding budget planner](/wedding-budget-planner).',
      bg: 'Зависи най-вече от броя гости и мястото. За ориентир: проучването Real Weddings Study 2026 на The Knot отчита средно 34 200 долара (около 292 долара на гост) за сватби в САЩ през 2025 г. ([източник](https://www.theknot.com/content/wedding-data-insights/real-weddings-study)); в България разходите обикновено са по-ниски. Задайте свои цели в [сватбения бюджет](/wedding-budget-planner).',
    },
  },
  {
    topic: 'general',
    question: { en: 'Is Vows & Venues free?', bg: 'Безплатен ли е Vows & Venues?' },
    answer: {
      en: 'Yes, planning your wedding is currently free. If we ever add paid extras, we will tell you in advance and nothing will be charged without your agreement.',
      bg: 'Да, планирането на сватбата в момента е безплатно. Ако добавим платени функции, ще ви уведомим предварително и нищо няма да бъде таксувано без съгласието ви.',
    },
  },
  {
    topic: 'general',
    question: { en: 'Who is it for?', bg: 'За кого е?' },
    answer: {
      en: 'Couples planning their own wedding, and wedding planners or agencies who manage several weddings at once. See [For wedding planners](/for-wedding-planners).',
      bg: 'За двойки, които планират сватбата си, и за сватбени агенции, които водят няколко сватби едновременно. Вижте [За сватбени агенции](/for-wedding-planners).',
    },
  },
  {
    topic: 'general',
    question: { en: 'Which languages are supported?', bg: 'На какви езици е достъпен?' },
    answer: {
      en: 'English and Bulgarian. Switch at any time with EN / БГ in the header — the AI assistant follows your choice.',
      bg: 'Английски и български. Сменете по всяко време с EN / БГ в горното меню — AI асистентът следва избора ви.',
    },
  },
  {
    topic: 'planning',
    question: { en: 'What can Eve, the AI planner, do?', bg: 'Какво може Ева, AI организаторът?' },
    answer: {
      en: 'Eve sets up your wedding in a short chat, then helps you add tasks, review the budget, draft the timeline and answer questions about your plan. Read more on [AI wedding planner](/ai-wedding-planner).',
      bg: 'Ева подготвя сватбата ви в кратък разговор, а после помага с добавяне на задачи, преглед на бюджета, програма за деня и въпроси за плана. Повече на [AI сватбен организатор](/ai-wedding-planner).',
    },
  },
  {
    topic: 'planning',
    question: { en: 'We haven’t picked a date yet. Can we still start?', bg: 'Още нямаме дата. Може ли да започнем?' },
    answer: {
      en: 'Of course. Choose “not decided yet” and add the date later — your checklist will rearrange itself around it.',
      bg: 'Разбира се. Изберете „още не сме решили“ и добавете датата по-късно — списъкът със задачи ще се пренареди спрямо нея.',
    },
  },
  {
    topic: 'planning',
    question: { en: 'Can my partner or planner work on the same wedding?', bg: 'Може ли партньорът или агенцията да работят по същата сватба?' },
    answer: {
      en: 'Yes. Invite them by email and they will see the same venues, budget, guests and tasks.',
      bg: 'Да. Поканете ги по имейл и те ще виждат същите места, бюджет, гости и задачи.',
    },
  },
  {
    topic: 'guests',
    question: { en: 'Do guests need an account to RSVP?', bg: 'Трябва ли гостите да имат профил, за да отговорят?' },
    answer: {
      en: 'No. Each guest gets a private link where they confirm attendance, add a plus-one if allowed, and share dietary needs.',
      bg: 'Не. Всеки гост получава личен линк, където потвърждава присъствие, добавя придружител, ако е позволено, и споделя хранителни предпочитания.',
    },
  },
  {
    topic: 'guests',
    question: { en: 'Can guests see each other’s answers?', bg: 'Виждат ли гостите отговорите на другите?' },
    answer: {
      en: 'No. A guest only sees their own invitation, and RSVP pages are hidden from search engines.',
      bg: 'Не. Всеки гост вижда само своята покана, а страниците за потвърждение са скрити от търсачките.',
    },
  },
  {
    topic: 'account',
    question: { en: 'Where is my data stored?', bg: 'Къде се съхраняват данните ми?' },
    answer: {
      en: 'Our database is hosted in the European Union. See the [Privacy Policy](/privacy) for the full list of providers.',
      bg: 'Базата ни данни е в Европейския съюз. Вижте [Политиката за поверителност](/privacy) за пълния списък с доставчици.',
    },
  },
  {
    topic: 'account',
    question: { en: 'How do I delete my account?', bg: 'Как да изтрия профила си?' },
    answer: {
      en: 'Send us a request through the [contact form](/contact) from your account email and we will delete your account and wedding data.',
      bg: 'Изпратете заявка чрез [формата за контакт](/contact) от имейла на профила си и ще изтрием профила и данните за сватбата.',
    },
  },
]
