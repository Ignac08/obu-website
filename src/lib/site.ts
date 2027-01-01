// Shared data and helpers. All business data lives in src/data (edited through /admin).
import settings from "../data/settings.json";
import scheduleData from "../data/schedule.json";
import walksData from "../data/walks.json";
import servicesData from "../data/services.json";
import reviewsData from "../data/reviews.json";
import validatorsData from "../data/validators.json";
import coursesData from "../data/courses.json";
import { COURSES as LIVE_COURSES, PORTAL_ORIGIN, bcToday, fetchPortalRows, isPortalUrl, scheduleRows, type ClassRow, type SchedScope, type SchedSite, type ShownRow } from "./live-classes";

export type Prices = { one: number; two: number; three: number };
export type Member = { name: string; role: string; photo?: string; bio?: string };
export type Staff = Member & { locations: string[]; order?: number; archived?: boolean };
export type Location = {
  key: string; order: number; name: string; slug: string; area: string; areaNote: string; color: string;
  street: string; city: string; region: string; postal: string; country: string;
  blurb: string; dropOff: string; pickUp: string; bookingUrl: string; reviewUrl: string; placeId?: string;
  daycare: Prices; daycareHours: number; boarding: Prices; boardTrain: number;
  classes: Record<"puppy" | "l1" | "l2" | "ol", number>; consult: boolean; classNote: string;
  offers: string[]; bus: boolean; walks: string; team: Member[]; leadership?: string[];
  teamPage: string; daycarePage: string; boardingPage: string;
};

// Staff live one file per person (src/data/staff) so the office can move someone between locations in one edit.
const staffFiles = import.meta.glob<Staff>("../data/staff/*.json", { eager: true, import: "default" });
// Archived staff (on leave or gone) keep their file for the admin but never appear on the site.
export const STAFF: Staff[] = Object.values(staffFiles).filter((s) => !s.archived).sort((a, b) => (a.order ?? 50) - (b.order ?? 50) || a.name.localeCompare(b.name));

const locFiles = import.meta.glob<Omit<Location, "team">>("../data/locations/*.json", { eager: true, import: "default" });
export const LOCATIONS: Location[] = Object.values(locFiles)
  .map((l) => ({ ...l, team: STAFF.filter((s) => (s.locations ?? []).includes(l.key)) }))
  .sort((a, b) => a.order - b.order);
export const LOC: Record<string, Location> = Object.fromEntries(LOCATIONS.map((l) => [l.key, l]));

export const SITE = settings;
export const SERVICES = servicesData.services;
export const COURSES = coursesData as { intro: string; courses: { name: string; tag: string; price: number; summary: string; points?: string[]; image?: string; url: string }[] };
export const SVC = Object.fromEntries(SERVICES.map((s) => [s.key, s]));
export const MARKER = servicesData.markerTraining;
export const REVIEWS = reviewsData.reviews;
export const VALIDATORS = validatorsData.validators;
export const WALKS = walksData;
export const SCHEDULE_NOTE = scheduleData.note;

// Vite may hand the variable over as a boolean, so compare as text.
export const NOINDEX = String(import.meta.env.NOINDEX ?? process.env.NOINDEX ?? "true").trim().toLowerCase() !== "false";
export const PHONE_HREF = "tel:" + SITE.phone.replace(/[^0-9+]/g, "");

export const money = (n: number) =>
  "$" + (Number.isInteger(n) ? n.toLocaleString("en-CA") : n.toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

export const addressLine = (l: Location) => `${l.street}, ${l.city}, ${l.region}${l.postal ? " " + l.postal : ""}`;
// Opens turn-by-turn directions (the Maps app on phones). The Google Place ID pins the exact
// listing; without one Maps falls back to the business name and address.
export const mapsUrl = (l: Location) =>
  "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(`Obedience Unleashed ${addressLine(l)}`) +
  (l.placeId ? "&destination_place_id=" + encodeURIComponent(l.placeId) : "");
export const locUrl = (l: Location) => `/locations/${l.slug}/`;
// A location books in the OBU Portal once its booking link points there; the others use ProPet, where each
// has its own booking account (owner, 2027-01-01: Stave Falls and Silverdale leave ProPet first).
export const booksInPortal = (l: Location) => isPortalUrl(l.bookingUrl);
const PORTAL_PAGES = { daycare: "/client/book/daycare", boarding: "/client/book/boarding", consult: "/client/appointment-booking", classes: "/client/classes" };
/** Where a Book button goes: in the portal straight to the service, signing in first. */
export const bookUrl = (l: Location, service?: keyof typeof PORTAL_PAGES) =>
  service && booksInPortal(l) ? PORTAL_ORIGIN + PORTAL_PAGES[service] : l.bookingUrl;
// The "Create account" page for a location: first-time clients skip the login screen.
export const signupUrl = (l: Location) =>
  booksInPortal(l)
    ? `${PORTAL_ORIGIN}/welcome?register=1&redirect=${encodeURIComponent(new URL(l.bookingUrl).pathname)}`
    : l.bookingUrl.replace(/\/+$/, "") + "/newAccount";
const names = (ls: Location[]) => ls.map((l) => l.name).join(", ").replace(/, ([^,]*)$/, " and $1");
/** Which account a client logs in with, for all locations together. */
export const accountNote = () => {
  const portal = LOCATIONS.filter(booksInPortal);
  if (portal.length === 0) return "Each location has its own booking account: log in at the one your dog goes to.";
  if (portal.length === LOCATIONS.length) return "One account in our client portal books every location.";
  return `${names(portal)} book in our client portal${portal.length > 1 ? ", with one account for both" : ""}. Each other location has its own booking account.`;
};
/** The same for one location's page. */
export const locAccountNote = (l: Location) =>
  booksInPortal(l)
    ? `${l.name} books in our client portal. Already a client, but new to the portal? Choose "Set up your account" on the sign-in page.`
    : `${l.name} has its own booking account.`;
// Locations whose pages lead first-time clients through sign-up step by step (owner, 2026-12-10: Cochrane and Stave Falls;
// gets the clicks but loses new clients after them). Add a location key here to give it the same path.
export const NEW_CLIENT_PATH = ["cochrane", "stavefalls"];

// Classes for Stave Falls clients run at Silverdale.
export const classLocation = (key: string) => (key === "stavefalls" ? "silverdale" : key);
export const classPrice = (svc: string, locKey: string): number => {
  const l = LOC[classLocation(locKey)];
  if (!l) return 0;
  if (svc === "consult") return l.consult ? SITE.consultPrice : 0;
  return (l.classes as Record<string, number>)[svc] || 0;
};
export const minClassPrice = (svc: string) => {
  const p = LOCATIONS.map((l) => classPrice(svc, l.key)).filter(Boolean);
  return p.length ? Math.min(...p) : 0;
};

const today = new Date(new Date().toLocaleDateString("en-CA", { timeZone: "America/Vancouver" }));
const parseDate = (d: string) => (d ? new Date(d + "T12:00:00") : null);
export const fmtDate = (d: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }) => {
  const x = parseDate(d);
  return x ? x.toLocaleDateString("en-CA", { ...opts, timeZone: "UTC" }).replace(/\./g, "") : "";
};

export type ClassRow = { course: string; location: string; start: string; time: string; dates: string; tba: boolean };
// Past start dates show as "TBA" until the office adds the next one.
export const schedule = (filter: (r: ClassRow) => boolean = () => true): ClassRow[] =>
  scheduleData.classes
    .map((c) => {
      const d = parseDate(c.start);
      return { ...c, tba: !d || d < today };
    })
    .filter(filter)
    .sort((a, b) => (a.tba === b.tba ? (a.start || "").localeCompare(b.start || "") : a.tba ? 1 : -1));

export const upcomingWalks = (key: string) => {
  const g = WALKS.groups.find((x) => x.key === key);
  if (!g) return null;
  return { ...g, walks: g.walks.filter((w) => { const d = parseDate(w.date); return d && d >= today; }) };
};

export const reviewsFor = (slug: string, opts: { service?: string; location?: string; limit?: number } = {}) => {
  const lim = opts.limit ?? 6;
  let r = REVIEWS.filter((x) => x.pages.includes(slug));
  if (r.length < 3 && opts.service) r = r.concat(REVIEWS.filter((x) => x.service === opts.service && !r.includes(x)));
  if (r.length < 3 && opts.location) r = r.concat(REVIEWS.filter((x) => x.location === opts.location && !r.includes(x)));
  if (r.length < 3) r = r.concat(REVIEWS.filter((x) => x.featured && !r.includes(x)));
  return r.slice(0, lim);
};

export const initials = (name: string) => name.split(/\s+/).map((s) => s[0]).join("").slice(0, 2).toUpperCase();

export const BLOG_CATS: Record<string, { name: string; color: string; blurb: string; cta: [string, string] }> = {
  puppy: { name: "Puppies", color: "#FFE08A", blurb: "Socialization, potty training and first lessons.", cta: ["Puppy Class", "/puppy-class/"] },
  training: { name: "Training tips", color: "#BFE3FF", blurb: "Fix chewing and digging, teach place, train on the go.", cta: ["Obedience Bootcamp", "/obedience-bootcamp-level-1/"] },
  care: { name: "Daycare & boarding", color: "#C8F0DC", blurb: "Is your dog bored at home? How much daycare is right?", cta: ["Daycare", "/dog-daycare/"] },
  local: { name: "Local guides", color: "#FFD3C2", blurb: "Seasonal and local advice for Mission, Kamloops and Cochrane.", cta: ["Find your location", "/locations/"] },
};

// Location-specific page for a service, if one exists (keeps the old SEO URLs in use).
export const SERVICE_LOCAL_PAGE: Record<string, Record<string, string>> = {
  puppy: { silverdale: "/puppy-class-mission/", stavefalls: "/puppy-class-maple-ridge/", chilliwack: "/puppy-class-chilliwack/", kamloops: "/puppy-class-kamloops/", cochrane: "/puppy-class-cochrane/" },
  l1: { silverdale: "/obedience-bootcamp-level-1-mission/", stavefalls: "/obedience-bootcamp-level-1-maple-ridge/", chilliwack: "/obedience-bootcamp-level-1-chilliwack/", kamloops: "/obedience-bootcamp-level-1-kamloops/", cochrane: "/obedience-bootcamp-level-1-cochrane/" },
  l2: { silverdale: "/obedience-unleashed-bootcamp-level-2-mission/", chilliwack: "/obedience-bootcamp-level-2-chilliwack/" },
  consult: { silverdale: "/behavioural-consultation-maple-ridge-mission/", chilliwack: "/behavioural-consultation-chilliwack/", kamloops: "/behavioural-consultation-kamloops/", cochrane: "/behavioural-consultation-cochrane-ab/" },
};

// Class tables: the portal's classes for the locations it covers, the /admin dates for the rest
// (src/lib/live-classes.ts). SCHED_SITE is also handed to the browser to refresh the tables.
export const SCHED_SITE: SchedSite = {
  today: bcToday(),
  locations: Object.fromEntries(
    LOCATIONS.map((l) => [l.key, { label: l.name, order: l.order, bookingUrl: l.bookingUrl, prices: { ...l.classes } }]),
  ),
  courses: Object.fromEntries(
    LIVE_COURSES.filter((k) => SVC[k]).map((k) => [k, { name: SVC[k].name, page: SVC[k].page, localPages: SERVICE_LOCAL_PAGE[k] ?? {} }]),
  ),
};

/** The class dates typed in /admin (Class dates). */
export const ADMIN_ROWS: ClassRow[] = scheduleData.classes.map((c) => ({
  course: c.course,
  location: c.location,
  start: c.start ?? "",
  time: c.time ?? "",
  dates: c.dates ?? "",
}));

let portalRowsAtBuild: Promise<ClassRow[] | null> | null = null;

/** A class table's rows, with the portal's classes as they are when the site is built. */
export async function classRows(scope: SchedScope): Promise<ShownRow[]> {
  portalRowsAtBuild ??= fetchPortalRows();
  return scheduleRows(scope, ADMIN_ROWS, await portalRowsAtBuild, SCHED_SITE);
}
