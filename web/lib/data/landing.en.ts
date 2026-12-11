import { W4_NAMES } from '@/lib/data/citiesW4'
import type { CityId } from '@/lib/data/city'
import type { LandingDoc } from '@/lib/data/landing.shared'

// Every game city, in the order the page lists them. Keyed by CityId: a city
// added to lib/data/city.ts doesn't build until it has a name here, and the
// count and the lists on the page follow by themselves.
const CITY_NAMES: Record<CityId, string> = {
  batumi: 'Batumi',
  moscow: 'Moscow & MO',
  spb: 'Saint Petersburg',
  sochi: 'Sochi/Adler',
  tbilisi: 'Tbilisi',
  kazan: 'Kazan',
  nnov: 'Nizhny Novgorod',
  anapa: 'Anapa',
  varna: 'Varna/Burgas',
  kyiv: 'Kyiv',
  odesa: 'Odesa',
  yerevan: 'Yerevan/Sevan',
  krasnodar: 'Krasnodar',
  baku: 'Baku',
  ganja: 'Ganja',
  qusar: 'Qusar/Quba',
  ...W4_NAMES.en,
}
const CITY_LIST = Object.values(CITY_NAMES)
const N = CITY_LIST.length
const CITY_LIST_AND = `${CITY_LIST.slice(0, -1).join(', ')} and ${CITY_LIST[N - 1]}`

export const LANDING_EN: LandingDoc = {
  lang: 'en',
  metaTitle: 'RANGE — a fishing map game: catch fish, claim sectors',
  metaDescription:
    `Catch fish, photograph your catch and claim sectors by the water. Clans, weekly battles, bite forecast and rewards. ${N} cities: ${CITY_LIST.join(', ')}. Free, in Telegram and in the browser.`,
  eyebrow: 'A map game for anglers',
  h1: 'Every catch changes the map',
  lead: 'RANGE turns fishing into a competition. Catch fish by the water, photograph your catch in the app and claim the sectors of your city. Build a clan, climb the rankings and earn rewards.',
  ctaTelegram: 'Open in Telegram',
  ctaWeb: 'Play in the browser',
  free: 'Free. Nothing to install: it runs in Telegram and in the browser.',
  stepsTitle: 'How it works',
  steps: [
    {
      title: 'Find a sector',
      text: 'Shores, lakes and river stretches on the map are divided into hexagonal sectors about 600 metres across. Pick a free one or someone else’s.',
    },
    {
      title: 'Catch and photograph',
      text: 'Caught a fish? Photograph it in the app on the spot. The app checks that you are near the sector and suggests the species from the photo.',
    },
    {
      title: 'Claim the sector',
      text: 'The sector becomes yours and you earn coins. It stays yours until another angler takes it with a catch of their own.',
    },
  ],
  featuresTitle: 'What’s inside',
  features: [
    {
      title: 'A map of sectors by the water',
      text: 'Sectors exist only where fishing is possible: by the sea, rivers, lakes and ponds. No nature reserves, ports or closed areas on the map.',
    },
    {
      title: 'Clans and the weekly battle',
      text: 'Build a clan, claim sectors together and compete with other clans in your city. Every week we sum up the results and open a shared chest.',
    },
    {
      title: 'Coins, rewards and a shop',
      text: 'Coins for catches, captures and tasks. Spend them on how your profile and map look: frames, skins and name styles.',
    },
    {
      title: 'Challenges and achievements',
      text: 'New tasks, medals and achievements every week. There is always something to hunt besides fish.',
    },
    {
      title: 'Bite forecast',
      text: 'A bite forecast for your city based on weather, pressure and the phase of the moon, so you know when to head to the water.',
    },
    {
      title: 'Diary and rankings',
      text: 'A personal catch diary, city rankings, follows for your friends and a feed of their catches.',
    },
  ],
  citiesTitle: 'Where you can play',
  citiesLead: `Cities in the game: ${N}. More are coming.`,
  cities: CITY_LIST,
  faqTitle: 'Questions and answers',
  faq: [
    {
      q: 'What is RANGE?',
      a: 'A map game for anglers. The city is divided into hexagonal sectors about 600 metres across. You catch a fish in a sector and photograph it in the app, and the sector becomes yours. Catches and sectors earn you coins, medals and places in the rankings.',
    },
    {
      q: 'Is it free?',
      a: 'Yes, you can play for free. Coins are earned in the game: for catches, captured sectors, tasks and rewards.',
    },
    {
      q: 'Do I need to install an app?',
      a: 'No. RANGE runs as a Telegram mini app (the @catchrangebot bot) and on the catchrange.com website. If you like, you can add it to your phone’s home screen.',
    },
    {
      q: 'How is a catch recorded?',
      a: 'You need to be near the sector (within about 400 metres) and photograph the catch in the app. The app suggests the species from the photo; you confirm it and can add the length, weight and bait.',
    },
    {
      q: 'Which cities can I play in?',
      a: `${N} cities: ${CITY_LIST_AND}. You choose your city when you sign up and can change it later in your profile.`,
    },
    {
      q: 'What happens to my data?',
      a: 'We do not sell data and we do not show third-party advertising. What data we collect, who receives it and how to delete it is described in the privacy policy (the link is at the bottom of the page).',
    },
  ],
  closingTitle: 'Claim your first sector',
  closingText: 'Open RANGE, choose your city and catch your first fish. The app will guide you from there.',
  privacy: 'Privacy Policy',
  openApp: 'Open RANGE',
}
