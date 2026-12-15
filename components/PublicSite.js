"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Space_Grotesk, Inter } from "next/font/google";
import { motion } from "framer-motion";
import { Clock, MapPin } from "lucide-react";
import { useAuth } from "../lib/auth-context";
import { ACADEMY_INFO } from "../lib/academy-info";
import { submitContactInquiry } from "../lib/contact-inquiries-data";
import { subscribePublishedEvents } from "../lib/public-events-data";
import { computeEventStatus, isRegistrationOpen } from "../lib/events-shared";
import TestimonialCarousel from "./public/TestimonialCarousel";
import AppointmentBookingWidget from "./public/AppointmentBookingWidget";
import SmoothScroll from "./public/SmoothScroll";
import { resolvePhoto } from "../lib/public-assets";
import { HERO_DEFAULTS } from "../lib/site-hero";
import { realSocialLinks } from "../lib/team-socials";
import PhotoGallery from "./public/PhotoGallery";
import VideoLibrarySection from "./public/VideoLibrarySection";
import TrainingRegistration from "./public/TrainingRegistration";
import CalendarSubscribeButton from "./events/CalendarSubscribeButton";
import HeroVideo from "./brand/HeroVideo";
import HeroSlideshow from "./brand/HeroSlideshow";
import { HERO_VIDEO_DEFAULTS } from "../lib/hero-video";
import founderPhotoAsset from "../public/team/founder.jpg";
import coFounderPhotoAsset from "../public/team/co-founder.jpg";
import jewelShahinPhotoAsset from "../public/team/jewel-shahin.jpg";
import amzadHossainPhotoAsset from "../public/team/amzad-hossain.jpg";
import akhidulHasanPhotoAsset from "../public/team/akhidul-hasan.jpg";
import aktaruzzamanPhotoAsset from "../public/team/aktaruzzamman.jpg";
import joyAhmedPhotoAsset from "../public/team/joy-ahmed.jpg";
import mithunDebnathPhotoAsset from "../public/team/mitun.jpg";
import trainingPhoto1 from "../public/tranning1.jpeg";
import trainingPhoto2 from "../public/tranning2.jpeg";
import trainingPhoto3 from "../public/tranning3.jpeg";
import trainingPhoto4 from "../public/tranning4.jpeg";
import trainingPhoto5 from "../public/tranning5.jpeg";
import trainingPhoto18 from "../public/tranning18.jpeg";
import trainingPhoto145 from "../public/tranning145.jpeg";

// Landing-page-only color system (blood red + white/off-white + dark text,
// plus a near-black for the dark sections the 24asia.pages.dev-style
// redesign introduces). Kept local to this file (arbitrary Tailwind values)
// rather than in globals.css's shared --dash-* tokens, since those are
// explicitly scoped to dashboard surfaces — this keeps the redesign
// isolated to the public site with zero risk of bleeding into
// dashboard/admin/teacher/student UI.
// Landing-page-only typography — a premium display/body pairing, distinct
// from the app-wide Geist font in app/layout.js, applied only within this
// component so it never bleeds into dashboard/admin/teacher/student UI.
// Space Grotesk (headlines) + Inter (body/UI) is a common premium SaaS
// pairing — a distinctive geometric display face for impact, paired with
// the industry-standard readable workhorse for everything else.
const displayFont = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});
const publicFont = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const RED = "#E53935";
const RED_BRIGHT = "#F04438";
const RED_DEEP = "#B91C1C";
const RED_DARK = "#7F1D1D";
const INK = "#111827";
const MUTED = "#6B7280";
const BORDER = "#E5E7EB";
const OFFWHITE = "#FAFAF7";
const DARK = "#0B0D10";

const image = (id, width = 1200) =>
  `https://images.unsplash.com/${id}?auto=format&fit=crop&w=${width}&q=85`;
const photos = {
  about: image("photo-1523580846011-d3a5bc25702b"),
  learner: image("photo-1494790108377-be9c29b29330", 480),
  mentor: image("photo-1500648767791-00dcc994a43e", 240),
  teacher: image("photo-1534528741775-53994a69daeb", 240),
};

// Real Next Academy training-session photos (public/tranning*.jpeg) — used
// only for these 4 landing-page program cards, matched by visual content
// since the files have no topic-specific names. Local paths only, no
// external image URLs.
const programs = [
  {
    category: "Leadership",
    title: "Lead with clarity",
    copy: "Build the judgment, communication, and confidence to move people forward.",
    src: trainingPhoto1.src,
    accent: RED,
    stat: "5+ batches",
  },
  {
    category: "Teaching",
    title: "Teach for impact",
    copy: "Turn expertise into learning experiences that stay with people.",
    src: trainingPhoto3.src,
    accent: RED_DEEP,
    stat: "Ongoing support",
  },
  {
    category: "Community",
    title: "Grow together",
    copy: "Create stronger communities through empathy, collaboration, and action.",
    src: trainingPhoto4.src,
    accent: RED_DEEP,
    stat: "Year round",
  },
  {
    category: "Career",
    title: "Build what is next",
    copy: "Develop practical skills for a changing world of work.",
    src: trainingPhoto5.src,
    accent: RED,
    stat: "Job-ready skills",
  },
];

// Real, unused local training photos, styled as the reference's uniform
// gallery grid — no stock/fabricated imagery.
const galleryItems = [
  {
    src: trainingPhoto2.src,
    category: "Education",
    title: "Classroom Sessions",
  },
  {
    src: trainingPhoto18.src,
    category: "Education",
    title: "Hands-on Training",
  },
  {
    src: trainingPhoto145.src,
    category: "Community",
    title: "Group Activities",
  },
];

// "Our Team" section data — edit names/roles/photo/socials here only, the
// section itself just maps over this. `photo` can be either a plain local
// path (drop a real file at that path in /public and it appears
// automatically — Founder/Co-founder are left pointed at /team/*.jpg for
// exactly that) or any image URL, like the Unsplash placeholders standing
// in for Teacher One/Two/Three below. If a photo is ever missing/broken,
// TeamCard falls back to an initials avatar rather than a broken-image
// icon. Any social field left empty (or omitted) simply doesn't render
// that icon — see the `href &&` guards in TeamCard below. The social URLs
// below are placeholders (swap for each person's real profile link) —
// filled in rather than left blank so the icons/hover states are visible
// on the live page; clear a field back to "" to hide that icon again.
const TEAM_MEMBERS = [
  {
    id: "founder",
    name: "Nazmul Khan",
    role: "Founder",
    photo: founderPhotoAsset.src,
    socials: {
      facebook: "https://facebook.com/nextacademy",
      instagram: "https://instagram.com/nextacademy",
      linkedin: "https://linkedin.com/company/nextacademy",
      twitter: "https://x.com/nextacademy",
    },
  },
  {
    id: "co-founder",
    name: "Sahed Mohammad",
    role: "Co-founder",
    photo: coFounderPhotoAsset.src,
    socials: {
      facebook: "https://facebook.com/nextacademy",
      instagram: "https://instagram.com/nextacademy",
      linkedin: "https://linkedin.com/company/nextacademy",
      twitter: "https://x.com/nextacademy",
    },
  },
  {
    id: "teacher-1",
    name: "Jewel Shahin",
    role: "Teacher",
    photo: jewelShahinPhotoAsset.src,
    socials: {
      facebook: "https://facebook.com/nextacademy",
      instagram: "https://instagram.com/nextacademy",
      linkedin: "https://linkedin.com/company/nextacademy",
      twitter: "https://x.com/nextacademy",
    },
  },
  {
    id: "teacher-4",
    name: "Aktaruzzamman",
    role: "Teacher",
    photo: aktaruzzamanPhotoAsset.src,
    socials: {
      facebook: "https://facebook.com/nextacademy",
      instagram: "https://instagram.com/nextacademy",
      linkedin: "https://linkedin.com/company/nextacademy",
      twitter: "https://x.com/nextacademy",
    },
  },
  {
    id: "teacher-5",
    name: "Joy Ahmed",
    role: "Teacher",
    photo: joyAhmedPhotoAsset.src,
    socials: {
      facebook: "https://facebook.com/nextacademy",
      instagram: "https://instagram.com/nextacademy",
      linkedin: "https://linkedin.com/company/nextacademy",
      twitter: "https://x.com/nextacademy",
    },
  },
  {
    id: "coordinator-1",
    name: "Amzad Hossain",
    role: "Training Coordinator",
    photo: amzadHossainPhotoAsset.src,
    socials: {
      facebook: "https://facebook.com/nextacademy",
      instagram: "https://instagram.com/nextacademy",
      linkedin: "https://linkedin.com/company/nextacademy",
      twitter: "https://x.com/nextacademy",
    },
  },
  {
    id: "coordinator-2",
    name: "Akhidul Hasan",
    role: "Training Coordinator",
    photo: akhidulHasanPhotoAsset.src,
    socials: {
      facebook: "https://facebook.com/nextacademy",
      instagram: "https://instagram.com/nextacademy",
      linkedin: "https://linkedin.com/company/nextacademy",
      twitter: "https://x.com/nextacademy",
    },
  },
  {
    id: "facilitator-1",
    name: "Mithun Debnath",
    role: "Facilitator",
    photo: mithunDebnathPhotoAsset.src,
    socials: {
      facebook: "https://facebook.com/nextacademy",
      instagram: "https://instagram.com/nextacademy",
      linkedin: "https://linkedin.com/company/nextacademy",
      twitter: "https://x.com/nextacademy",
    },
  },
];

const MONTH_ABBR = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

// Formats a stored "YYYY-MM-DD" as "20 SEP 2026" via pure string math (never
// through `new Date()`), so a date is never shifted by a day due to
// timezone parsing — it always shows exactly what the dashboard saved.
function formatEventDate(isoDate) {
  if (!isoDate) return null;
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) return null;
  return `${String(day).padStart(2, "0")} ${MONTH_ABBR[month - 1]} ${year}`;
}

// Formats a stored 24h "HH:MM" as "2:00 PM".
function formatEventTime(hhmm) {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return null;
  const [hour, minute] = hhmm.split(":").map(Number);
  const period = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${period}`;
}

// "MON" / "September 2026" for a stored "YYYY-MM-DD" — built from explicit
// Y/M/D args (local midnight), same timezone-safe construction already
// used for the event calendar's own date math, never a raw
// `new Date(isoString)` parse.
function formatEventWeekday(isoDate) {
  if (!isoDate) return "";
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) return "";
  return new Date(year, month - 1, day).toLocaleDateString(undefined, { weekday: "short" }).toUpperCase();
}

// Compact date + title + details row — a denser presentation of the same
// real event/training data as the full image cards below, reused by the
// Events section's "Upcoming Events" list and What We Do's Current /
// Upcoming Training lists. Everything wraps or shrinks, so a long batch name
// or category can never push the card wider than a phone screen.
function EventListRow({ event }) {
  const day = event.eventDate ? event.eventDate.slice(8, 10) : null;
  const month = event.eventDate ? MONTH_ABBR[Number(event.eventDate.slice(5, 7)) - 1] : null;
  const weekday = formatEventWeekday(event.eventDate);
  const startTime = formatEventTime(event.startTime);
  const when = [weekday && weekday[0] + weekday.slice(1).toLowerCase(), startTime].filter(Boolean).join(" · ");
  const name = event.name || "";
  const tag = event.type && !name.toLowerCase().startsWith(event.type.toLowerCase()) ? event.type : "";
  return (
    <a
      href="#contact"
      className="flex items-start gap-3 rounded-lg border border-[#E5E7EB] bg-white p-3 transition hover:border-[#E53935]/50 hover:shadow-sm"
    >
      <span className="w-12 shrink-0 rounded-md bg-red-50 py-1.5 text-center">
        <b className="block text-lg leading-none text-[#B91C1C]">{day || "—"}</b>
        <small className="mt-1 block text-[10px] font-bold uppercase tracking-wide text-[#B91C1C]/70">{month}</small>
      </span>
      <span className="min-w-0 flex-1">
        <b className="line-clamp-2 break-words text-sm font-bold leading-snug text-[#111827]">{name}</b>
        {(when || event.location) && (
          <span className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-[#6B7280]">
            {when && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3 shrink-0" aria-hidden="true" /> {when}
              </span>
            )}
            {event.location && (
              <span className="inline-flex min-w-0 items-center gap-1">
                <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="min-w-0 break-words">{event.location}</span>
              </span>
            )}
          </span>
        )}
        {tag && (
          <span className="mt-1.5 inline-block max-w-full truncate rounded bg-[#F3F4F6] px-2 py-0.5 text-[10px] font-bold text-[#4B5563]">
            {tag}
          </span>
        )}
      </span>
    </a>
  );
}

// List card with a real (working) Subscribe button (the same
// CalendarSubscribeButton used elsewhere, wired to the live .ics feed).
function TrainingListCard({ title, events, emptyText, loading }) {
  return (
    <div className="min-w-0 rounded-lg border border-[#E5E7EB] border-t-4 border-t-[#E53935] bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <b className="flex min-w-0 items-center gap-2 text-base font-black text-[#111827]">
          {title}
          {!loading && events.length > 0 && (
            <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-bold text-[#B91C1C]">{events.length}</span>
          )}
        </b>
        <CalendarSubscribeButton />
      </div>
      {loading ? (
        <p className="mt-3 text-xs text-[#6B7280]">Loading…</p>
      ) : events.length ? (
        <div className="mt-3 space-y-2">
          {events.map((event) => (
            <EventListRow key={event.id} event={event} />
          ))}
        </div>
      ) : (
        <p className="mt-3 text-xs text-[#6B7280]">{emptyText}</p>
      )}
    </div>
  );
}

const TESTIMONIALS = [
  {
    avatar: photos.learner,
    name: "Mina S.",
    role: "Leadership graduate",
    quote:
      "The sessions gave me language for things I had felt but could not yet explain.",
  },
  {
    avatar: photos.mentor,
    name: "Dara K.",
    role: "Teacher participant",
    quote:
      "I left with tools I could use with my students the very next morning.",
  },
  {
    avatar: photos.teacher,
    name: "Sophea R.",
    role: "Community fellow",
    quote: "Next Academy feels ambitious and kind at the same time.",
  },
];

const ROLE_OPTIONS = [
  "Student",
  "Instructor",
  "Corporate Client",
  "Technical Support",
];
const TOPIC_OPTIONS = [
  "Course Enrollment",
  "Technical Issue",
  "Billing",
  "Partnership",
];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function Brand({ light = false }) {
  return (
    <a
      href="#home"
      className={`flex items-center gap-2 text-base font-bold tracking-tight sm:text-lg ${light ? "text-white" : "text-[#111827]"}`}
    >
      <img
        src="/logo.jpeg"
        alt="Next Academy logo"
        className="h-8 w-8 rounded-[9px_9px_9px_2px] object-contain"
      />
      <span>Next Academy</span>
    </a>
  );
}

const EYEBROW_TONES = {
  red: { normal: "#E53935", light: "#FCA5A5" },
  amber: { normal: "#D97706", light: "#FBBF24" },
};
function Eyebrow({ children, className = "", light = false, tone = "red" }) {
  const color = EYEBROW_TONES[tone][light ? "light" : "normal"];
  return (
    <p
      className={`inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[.2em] ${className}`}
      style={{ color }}
    >
      <span className="h-[2px] w-6" style={{ backgroundColor: color }} />
      {children}
    </p>
  );
}

// A quick gradient sweep across the brand name only — a small recurring
// highlight in the hero eyebrow text.
function BrandShimmer({ children }) {
  return (
    <motion.span
      className="bg-clip-text text-transparent"
      style={{
        backgroundImage: "linear-gradient(90deg, #F04438 0%, #FFE4E1 50%, #F04438 100%)",
        backgroundSize: "220% 100%",
      }}
      animate={{ backgroundPosition: ["0% 50%", "220% 50%"] }}
      transition={{ duration: 2.2, repeat: Infinity, ease: "linear" }}
    >
      {children}
    </motion.span>
  );
}

// Scroll-in-view reveal — fade + rise-and-settle from a slight scale-down,
// staggered in groups of 4 by 90ms. This is this site's own recipe (not
// borrowed from any reference site): the extra scale on top of fade+y is
// what gives it a "settling into place" feel instead of a flat slide-up.
// `whileInView` + `viewport.once` means each element animates in exactly
// once, the first time it's scrolled into view, then stays put — never
// replays on scroll-up.
const REVEAL_EASE = [0.16, 1, 0.3, 1];
function Reveal({ children, index = 0, className, as = "div", ...rest }) {
  // `motion.article` etc. — a plain tag name like "article" doesn't
  // understand Framer Motion's animation props on its own.
  const Component = typeof as === "string" ? motion[as] : as;
  return (
    <Component
      className={className}
      initial={{ opacity: 0, y: 26, scale: 0.97 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.12, margin: "0px 0px -40px 0px" }}
      transition={{
        duration: 0.75,
        delay: Math.min(index % 4, 3) * 0.09,
        ease: REVEAL_EASE,
      }}
      {...rest}
    >
      {children}
    </Component>
  );
}

// Minimal inline social glyphs for the "Our Team" cards — the installed
// lucide-react version (1.43) ships no brand/logo icons (removed upstream
// over trademark concerns), so these small hand-drawn 20x20 outlines stand
// in without adding a new dependency. `currentColor` throughout so each
// link's own text color (set via className, incl. the hover state) drives
// the icon color — no separate fill prop needed at call sites.
function FacebookGlyph(props) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true" {...props}>
      <path d="M14 9h2.5V5.5h-2.5C11.5 5.5 10 7 10 9.3V11H8v3.5h2V21h3.5v-6.5H16l.5-3.5h-3V9.6c0-.4.2-.6.5-.6Z" fill="currentColor" />
    </svg>
  );
}
function InstagramGlyph(props) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true" {...props}>
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="17.2" cy="6.8" r="1.1" fill="currentColor" />
    </svg>
  );
}
function LinkedinGlyph(props) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true" {...props}>
      <rect x="3.5" y="3.5" width="17" height="17" rx="3" stroke="currentColor" strokeWidth="1.6" />
      <path d="M7.5 10v6.5M7.5 7.6v.01M11.5 16.5V10M11.5 12.8c0-1.5 1-2.8 2.5-2.8s2.5 1 2.5 2.8v3.7" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
function XGlyph(props) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true" {...props}>
      <path d="M5 5l14 14M19 5 5 19" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
const SOCIAL_LINKS = [
  { key: "facebook", label: "Facebook", Icon: FacebookGlyph },
  { key: "instagram", label: "Instagram", Icon: InstagramGlyph },
  { key: "linkedin", label: "LinkedIn", Icon: LinkedinGlyph },
  { key: "twitter", label: "X (Twitter)", Icon: XGlyph },
];

// One "Our Team" card. Owns its own broken-image fallback (a plain
// initials avatar, same idea as the ID card's) so a not-yet-uploaded
// /team/*.jpg never shows a broken-image icon — the moment a real file
// lands at that path, it just appears.
function TeamCard({ member, index }) {
  const [imgFailed, setImgFailed] = useState(false);
  // Falls back to the role's initial (e.g. "F" for Founder) whenever a
  // name hasn't been filled in yet, so the placeholder avatar never shows
  // blank — same idea as the photo fallback just below.
  const initialsSource = member.name || member.role || "?";
  const initials = initialsSource
    .split(" ")
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
  const socials = realSocialLinks(member.socials);
  const activeSocials = SOCIAL_LINKS.filter(({ key }) => socials[key]);

  return (
    <Reveal
      as="article"
      index={index}
      className="group relative flex h-full w-full shrink-0 flex-col items-center overflow-hidden rounded-lg border border-[#E5E7EB] bg-white px-1.5 pb-3 pt-3 text-center shadow-[0_8px_30px_rgba(15,23,42,0.06)] transition duration-300 hover:-translate-y-1 hover:border-[#E53935]/30 hover:shadow-[0_18px_40px_rgba(15,23,42,0.12)] sm:rounded-lg sm:px-5 sm:pb-5 sm:pt-6"
    >
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-[#E53935] via-[#fb7185] to-[#f59e0b]" />
      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-white bg-[#FAFAF7] shadow-[0_4px_18px_rgba(15,23,42,0.12)] ring-1 ring-[#E5E7EB] transition duration-300 group-hover:ring-[#E53935]/40 sm:h-28 sm:w-28 sm:border-4 lg:h-32 lg:w-32">
        {!member.photo || imgFailed ? (
          <span className="grid h-full w-full place-items-center bg-[#FAFAF7] text-lg font-black text-[#B91C1C]">
            {initials}
          </span>
        ) : (
          <img
            src={member.photo}
            alt={member.name ? `${member.name}, ${member.role} at Next Academy` : member.role}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
            onError={() => setImgFailed(true)}
          />
        )}
      </div>
      {member.name && (
        <h3 className="mt-2 flex min-h-8 items-center justify-center text-center text-xs font-bold leading-tight text-[#111827] sm:mt-3 sm:min-h-0 sm:whitespace-nowrap sm:text-base">{member.name}</h3>
      )}
      <p className={`${member.name ? "mt-1" : "mt-4"} inline-flex max-w-full rounded-full bg-[#FFF1F0] px-1.5 py-1 text-center text-[9px] font-bold uppercase leading-tight tracking-wide text-[#C62828] sm:px-3 sm:py-1.5 sm:text-[10px] sm:tracking-[0.14em]`}>
        {member.role}
      </p>
      {activeSocials.length > 0 && (
        <div className="mt-auto flex items-center justify-center gap-1 pt-2 sm:gap-2.5 sm:pt-4">
          {activeSocials.map(({ key, label, Icon }) => (
            <a
              key={key}
              href={socials[key]}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${member.name || member.role} on ${label}`}
              className="grid h-6 w-6 place-items-center rounded-full bg-[#FAFAF7] text-[#6B7280] transition duration-200 hover:scale-110 hover:bg-[#E53935] hover:text-white sm:h-8 sm:w-8 [&_svg]:h-3.5 [&_svg]:w-3.5 sm:[&_svg]:h-[18px] sm:[&_svg]:w-[18px]"
            >
              <Icon />
            </a>
          ))}
        </div>
      )}
    </Reveal>
  );
}

// One horizontal row. Extra members stay off-screen and scroll (arrows,
// trackpad, or touch) instead of wrapping onto a second line.
function TeamSlider({ members }) {
  const scrollerRef = useRef(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  function updateArrows() {
    const el = scrollerRef.current;
    if (!el) return;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }

  useEffect(() => {
    updateArrows();
    const el = scrollerRef.current;
    if (!el) return undefined;
    el.addEventListener("scroll", updateArrows, { passive: true });
    window.addEventListener("resize", updateArrows);
    return () => {
      el.removeEventListener("scroll", updateArrows);
      window.removeEventListener("resize", updateArrows);
    };
  }, [members.length]);

  function scrollByCard(direction) {
    const el = scrollerRef.current;
    if (!el) return;
    const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
    const amount = el.clientWidth + gap; // one full page (4 on desktop), not one card
    el.scrollBy({ left: direction * amount, behavior: "smooth" });
  }

  return (
    <div className="relative mt-8">
      {canPrev && (
        <button
          type="button"
          onClick={() => scrollByCard(-1)}
          aria-label="Previous team members"
          className="absolute -left-2 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-[#E5E7EB] bg-white text-xl text-[#111827] shadow-md transition hover:border-[#E53935] hover:text-[#E53935] sm:grid md:-left-4"
        >
          ‹
        </button>
      )}
      <div
        ref={scrollerRef}
        className="flex gap-3 overflow-x-auto overflow-y-hidden scroll-smooth py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden snap-x snap-mandatory sm:gap-5"
      >
        {members.map((member, index) => (
          <div key={member.id} data-team-card className="w-[calc((100%-1.5rem)/3)] shrink-0 snap-start sm:w-[calc((100%-1.25rem)/2)] md:w-[calc((100%-2.5rem)/3)] lg:w-[calc((100%-3.75rem)/4)]">
            <TeamCard member={member} index={index} />
          </div>
        ))}
      </div>
      {canNext && (
        <button
          type="button"
          onClick={() => scrollByCard(1)}
          aria-label="Next team members"
          className="absolute -right-2 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-[#E5E7EB] bg-white text-xl text-[#111827] shadow-md transition hover:border-[#E53935] hover:text-[#E53935] sm:grid md:-right-4"
        >
          ›
        </button>
      )}
      <div className="mt-3 flex justify-center gap-3 sm:hidden">
        <button type="button" onClick={() => scrollByCard(-1)} disabled={!canPrev} aria-label="Previous team members" className="grid h-9 w-9 place-items-center rounded-full border border-[#E5E7EB] bg-white text-xl text-[#111827] shadow-md disabled:opacity-40">
          ‹
        </button>
        <button type="button" onClick={() => scrollByCard(1)} disabled={!canNext} aria-label="Next team members" className="grid h-9 w-9 place-items-center rounded-full border border-[#E5E7EB] bg-white text-xl text-[#111827] shadow-md disabled:opacity-40">
          ›
        </button>
      </div>
    </div>
  );
}

// Each number counts 0 -> value (rAF + easeOutCubic) once `active` flips
// true (an IntersectionObserver on the parent), and stays put — no
// hold/reset loop, since the hero isn't the place for a repeating animation
// competing with the dot-cloud graphic next to it.
function AnimatedCounter({ value, suffix = "", active, duration = 1800 }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!active) return undefined;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      const frameId = requestAnimationFrame(() => setDisplay(value));
      return () => cancelAnimationFrame(frameId);
    }
    let frameId = null;
    let cancelled = false;
    const startTime = performance.now();
    function tick(now) {
      if (cancelled) return;
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - (1 - progress) ** 3;
      setDisplay(Math.round(eased * value));
      if (progress < 1) frameId = requestAnimationFrame(tick);
    }
    frameId = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      if (frameId !== null) cancelAnimationFrame(frameId);
    };
  }, [active, value, duration]);

  return (
    <span
      className="tabular-nums inline-block"
      style={{ minWidth: `${String(value).length + suffix.length}ch` }}
    >
      {display}
      <span className="text-[#F04438]">{suffix}</span>
    </span>
  );
}

function HeroStatsRow({ items }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!ref.current) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { threshold: 0.3 },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5 border-t border-white/10 pt-6 sm:grid-cols-4"
    >
      {items.map((stat, index) => (
        <div
          key={`${index}-${stat.label}`}
          className={`${index !== 0 ? "sm:border-l sm:border-white/10 sm:pl-6" : ""}`}
        >
          <strong className="block text-4xl font-black text-white md:text-5xl">
            <AnimatedCounter
              value={stat.value}
              suffix={stat.suffix}
              active={visible}
            />
          </strong>
          <span className="mt-1.5 block text-sm font-medium text-white/50">
            {stat.label}
          </span>
        </div>
      ))}
    </div>
  );
}

const CONTACT_FORM_INITIAL = {
  name: "",
  email: "",
  role: ROLE_OPTIONS[0],
  topic: TOPIC_OPTIONS[0],
  message: "",
};

// Real, persistent submission — writes straight to Firestore's
// `contactInquiries` collection (see lib/contact-inquiries-data.js and
// firestore.rules) so the Director/Admin dashboard's Contact Inquiries
// page and its unread badge are backed by the same database, not a fake
// front-end-only success message.
function ContactForm() {
  const [values, setValues] = useState(CONTACT_FORM_INITIAL);
  const [fieldErrors, setFieldErrors] = useState({});
  const [status, setStatus] = useState("idle"); // idle | submitting | success | error
  const [feedback, setFeedback] = useState("");

  function setField(key, value) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function validate() {
    const errors = {};
    if (!values.name.trim()) errors.name = "Full name is required.";
    if (!values.email.trim()) errors.email = "Email address is required.";
    else if (!EMAIL_PATTERN.test(values.email.trim()))
      errors.email = "Enter a valid email address.";
    if (!values.message.trim()) errors.message = "Message is required.";
    return errors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (status === "submitting") return; // prevent duplicate submissions
    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;

    setStatus("submitting");
    setFeedback("");
    try {
      await submitContactInquiry(values);
      setStatus("success");
      setFeedback(
        `Thank you, ${values.name.trim()}! Your message has been sent successfully.`,
      );
      setValues(CONTACT_FORM_INITIAL);
      setFieldErrors({});
    } catch {
      setStatus("error");
      setFeedback("Something went wrong. Please try again.");
      // Do NOT reset the form on failure — the visitor's message is kept.
    }
  }

  const inputClass = (hasError) =>
    `w-full rounded-lg border ${hasError ? "border-[#E53935]" : "border-[#E5E7EB]"} bg-white px-4 py-2.5 text-sm text-[#111827] outline-none transition focus:border-[#E53935] focus:ring-2 focus:ring-[#E53935]/20`;

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-lg border border-[#E5E7EB] bg-white p-6 shadow-sm md:p-8"
    >
      {feedback && (
        <p
          role="status"
          className={`mb-5 rounded-lg px-4 py-3 text-sm font-medium ${status === "success" ? "bg-green-50 text-green-700" : "bg-red-50 text-[#B91C1C]"}`}
        >
          {feedback}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-[#374151]">
          Full Name *
          <input
            type="text"
            value={values.name}
            onChange={(event) => setField("name", event.target.value)}
            className={`mt-2 ${inputClass(fieldErrors.name)}`}
            placeholder="Your full name"
          />
          {fieldErrors.name && (
            <span className="mt-1 block text-xs text-[#E53935]">
              {fieldErrors.name}
            </span>
          )}
        </label>
        <label className="block text-sm font-semibold text-[#374151]">
          Email Address *
          <input
            type="email"
            value={values.email}
            onChange={(event) => setField("email", event.target.value)}
            className={`mt-2 ${inputClass(fieldErrors.email)}`}
            placeholder="you@example.com"
          />
          {fieldErrors.email && (
            <span className="mt-1 block text-xs text-[#E53935]">
              {fieldErrors.email}
            </span>
          )}
        </label>
        <label className="block text-sm font-semibold text-[#374151]">
          Role / User Type
          <select
            value={values.role}
            onChange={(event) => setField("role", event.target.value)}
            className={`mt-2 ${inputClass(false)}`}
          >
            {ROLE_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold text-[#374151]">
          Inquiry Topic
          <select
            value={values.topic}
            onChange={(event) => setField("topic", event.target.value)}
            className={`mt-2 ${inputClass(false)}`}
          >
            {TOPIC_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold text-[#374151] sm:col-span-2">
          Message *
          <textarea
            value={values.message}
            onChange={(event) => setField("message", event.target.value)}
            rows={5}
            className={`mt-2 resize-none ${inputClass(fieldErrors.message)}`}
            placeholder="Tell us how we can help..."
          />
          {fieldErrors.message && (
            <span className="mt-1 block text-xs text-[#E53935]">
              {fieldErrors.message}
            </span>
          )}
        </label>
      </div>
      <button
        type="submit"
        disabled={status === "submitting"}
        className="mt-5 w-full rounded-lg bg-[#E53935] px-6 py-3.5 text-sm font-bold text-white transition hover:bg-[#F04438] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
      >
        {status === "submitting" ? "Sending..." : "Submit Inquiry"}
      </button>
    </form>
  );
}

export default function PublicSite({ initialHero = null, initialCourses = null, initialHeroVideo = null }) {
  const router = useRouter();
  const { user, profile, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [events, setEvents] = useState([]);
  const [eventsLoaded, setEventsLoaded] = useState(false);
  // Admin-managed team (Dashboard > Team); falls back to the built-in list.
  const [teamMembers, setTeamMembers] = useState(TEAM_MEMBERS);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/team")
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => { if (!cancelled && data?.members?.length) setTeamMembers(data.members.map((member) => ({ ...member, photo: resolvePhoto(member.photo) }))); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);
  // Real trainings (the `courses` the dashboard manages) for the "Current
  // Training" / "Up-coming Training" lists — see /api/public/trainings.
  // Mapped into the same row shape EventListRow already renders.
  const [trainings, setTrainings] = useState([]);
  const [trainingsLoaded, setTrainingsLoaded] = useState(false);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/public/trainings")
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => {
        if (cancelled) return;
        setTrainings((data?.trainings || []).map((course) => ({
          id: `course-${course.id}`,
          name: course.title,
          eventDate: course.startDate,
          startTime: course.startTime,
          location: course.location,
          type: course.category || "Training",
          current: course.current,
        })));
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setTrainingsLoaded(true); });
    return () => { cancelled = true; };
  }, []);
  // Admin-managed homepage cards (Dashboard > Website); empty lists fall
  // back to the built-in defaults above.
  const [siteContent, setSiteContent] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/site-content")
      .then((response) => (response.ok ? response.json() : null))
      .then((data) => { if (!cancelled && data) setSiteContent(data); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const withSrc = (list) => list.map((item) => ({ ...item, src: resolvePhoto(item.photo) }));
  const programList = siteContent?.program?.length ? withSrc(siteContent.program) : programs.slice(0, 2);
  const galleryList = siteContent?.gallery?.length ? withSrc(siteContent.gallery) : galleryItems;
  const sessionList = siteContent?.session?.length ? withSrc(siteContent.session) : undefined;
  // Course cards + registration form (Website content → Courses / Payment
  // details). null = not loaded → built-in list inside the component.
  const courseList = Array.isArray(siteContent?.courses) ? siteContent.courses : initialCourses;
  // Hero "video" (Website → Hero video): live slideshow unless switched off.
  const heroVideo = siteContent?.heroVideo || initialHeroVideo || HERO_VIDEO_DEFAULTS;
  const verifiedUser = Boolean(user);

  function goToLearning() {
    router.push(
      verifiedUser && profile?.role
        ? `/dashboard/${profile.role.toLowerCase()}`
        : "/login",
    );
  }

  // Live feed of the SAME academyEvents the Director/Admin dashboard
  // manages — no separate public collection, no hardcoded sample data.
  // Firestore's own realtime listener is the update mechanism: publishing,
  // editing, unpublishing, or deleting an event in the dashboard pushes
  // straight through to this listener with no polling.
  useEffect(() => {
    return subscribePublishedEvents(
      (data) => {
        setEvents(data);
        setEventsLoaded(true);
      },
      () => setEventsLoaded(true),
    );
  }, []);

  // Editable in the dashboard: Website content → Header.
  const hero = siteContent?.hero || initialHero || HERO_DEFAULTS;
  const heroLines = [hero.line1, hero.line2].filter(Boolean);
  const heroStats = hero.stats || [];

  const upcomingEvents = events
    .map((event) => ({ ...event, computedStatus: computeEventStatus(event) }))
    .filter(
      (event) =>
        event.computedStatus === "Upcoming" ||
        event.computedStatus === "Ongoing",
    )
    .sort(
      (a, b) =>
        (a.eventDate || "").localeCompare(b.eventDate || "") ||
        (a.startTime || "").localeCompare(b.startTime || ""),
    )
    .slice(0, 6);

  return (
    <main
      className={`${publicFont.className} overflow-x-clip bg-white text-[#111827]`}
    >
      <SmoothScroll />
      {/* NAVBAR — landing page only, dark per the reference theme */}
      <nav className="sticky top-0 z-50 border-b border-white/10 bg-[#0B0D10]/95 shadow-sm backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 md:px-10">
          <Brand light />
          <div
            className={`${menuOpen ? "absolute left-0 right-0 top-16 block border-t border-white/10 bg-[#0B0D10] px-5 py-5 shadow-lg" : "hidden"} md:static md:flex md:items-center md:gap-8 md:border-0 md:bg-transparent md:p-0`}
          >
            <a
              href="#home"
              className="block py-2 text-sm font-medium text-white/70 transition hover:text-white"
            >
              Home
            </a>
            <a
              href="#training"
              className="block py-2 text-sm font-medium text-white/70 transition hover:text-white"
            >
              Training
            </a>
            <a
              href="#team"
              className="block py-2 text-sm font-medium text-white/70 transition hover:text-white"
            >
              Team
            </a>
            <a
              href="#events"
              className="block py-2 text-sm font-medium text-white/70 transition hover:text-white"
            >
              Events
            </a>
            <a
              href="#about"
              className="block py-2 text-sm font-medium text-white/70 transition hover:text-white"
            >
              About
            </a>
            <a
              href="#contact"
              className="block py-2 text-sm font-medium text-white/70 transition hover:text-white"
            >
              Contact
            </a>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            {verifiedUser ? (
              <>
                <button
                  onClick={goToLearning}
                  className="whitespace-nowrap rounded-lg bg-[#E53935] px-3 py-2 text-[11px] font-bold text-white transition hover:bg-[#F04438] sm:px-4 sm:py-2.5 sm:text-xs"
                >
                  My Learning <span className="ml-1 sm:ml-2">↗</span>
                </button>
                <div className="relative">
                  <button
                    onClick={() => setProfileOpen(!profileOpen)}
                    className="grid h-9 w-9 place-items-center overflow-hidden rounded-full border border-white/15 bg-white/10 text-xs font-bold text-white"
                    aria-label="Account menu"
                    title={profile?.displayName || user.email || ""}
                  >
                    {profile?.photoURL ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={profile.photoURL} alt="" className="h-full w-full object-cover" />
                    ) : (
                      (profile?.displayName || user.email || "NA")
                        .slice(0, 2)
                        .toUpperCase()
                    )}
                  </button>
                  {profileOpen && (
                    <div className="absolute right-0 top-12 w-48 rounded-lg border border-[#E5E7EB] bg-white p-3 text-[#111827] shadow-xl">
                      <p className="border-b border-[#E5E7EB] pb-2 text-xs font-semibold">
                        {profile?.displayName || user.email}
                      </p>
                      <p className="py-2 text-[11px] text-[#6B7280]">
                        {profile?.role || "Student"}
                      </p>
                      <button
                        onClick={logout}
                        className="w-full rounded-md px-2 py-2 text-left text-xs text-[#B91C1C] hover:bg-red-50"
                      >
                        Log out
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center gap-3">
                <Link
                  href="/login"
                  className="hidden text-xs font-semibold text-white/70 hover:text-white sm:block"
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  className="whitespace-nowrap rounded-lg bg-[#E53935] px-3 py-2 text-[11px] font-bold text-white transition hover:bg-[#F04438] sm:px-4 sm:py-2.5 sm:text-xs"
                >
                  Join Us
                </Link>
              </div>
            )}
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="text-2xl text-white md:hidden"
              aria-label="Toggle navigation"
            >
              ☰
            </button>
          </div>
        </div>
        {menuOpen && !verifiedUser && (
          <div className="border-t border-white/10 bg-[#0B0D10] px-5 pb-5 md:hidden">
            <Link
              href="/login"
              className="block py-3 text-sm font-semibold text-white"
            >
              Login
            </Link>
          </div>
        )}
      </nav>

      {/* HERO — dark, 3-line headline, real stat row, drifting gradient
            mesh graphic. Ambient red-to-black radial glow on the right
            sits behind everything (-z-10) so it never competes with the
            mesh or text for clicks/readability. */}
      <section id="home" className="relative isolate overflow-hidden bg-[#0B0D10]">
        {/* Faint grid + red glow behind the content */}
        <div
          className="pointer-events-none absolute inset-0 -z-10 opacity-70"
          style={{
            backgroundImage:
              "linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px)",
            backgroundSize: "56px 56px",
            maskImage: "radial-gradient(ellipse at 50% 35%, black 25%, transparent 75%)",
            WebkitMaskImage: "radial-gradient(ellipse at 50% 35%, black 25%, transparent 75%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 -z-10 w-full max-w-3xl opacity-60"
          style={{
            background:
              "radial-gradient(ellipse at 80% 50%, rgba(229,57,53,0.35), rgba(11,13,16,0) 70%)",
          }}
        />
        <div className="mx-auto max-w-7xl px-5 pt-4 md:px-10 md:pt-5">
          <div className="grid items-center gap-8 md:grid-cols-2 md:gap-10">
            <div>
              <Eyebrow light tone="amber" className="text-xs">
                <BrandShimmer>Next Academy</BrandShimmer>
                {hero.tagline ? ` · ${hero.tagline}` : ""}
              </Eyebrow>

              <h1 className={`${displayFont.className} mt-3 max-w-xl text-4xl font-black leading-[1.05] tracking-[-.03em] text-white sm:text-5xl md:mt-4 md:text-6xl lg:text-7xl`}>
                {heroLines.map((line, index) => (
                  <span key={index}>
                    {line}
                    <br />
                  </span>
                ))}
                {hero.line3 && <span className="text-[#F04438]">{hero.line3}</span>}
              </h1>

              {hero.description && (
                <p className="mt-4 max-w-lg text-[15px] leading-6 text-white/65 md:text-lg md:leading-7">
                  {hero.description}
                </p>
              )}

              <div className="mt-6 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:gap-4">
                <a
                  href="#courses"
                  className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-white px-4 py-3 text-sm font-bold text-[#111827] transition hover:bg-white/90 sm:px-7 sm:py-3.5 sm:text-base"
                >
                  View courses <span aria-hidden="true">→</span>
                </a>
                <button
                  onClick={goToLearning}
                  className="inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-white/20 px-4 py-3 text-sm font-bold text-white transition hover:border-white/40 hover:bg-white/5 sm:px-7 sm:py-3.5 sm:text-base"
                >
                  My Learning <span aria-hidden="true">↗</span>
                </button>
              </div>
            </div>

            {/* Side by side with the text on desktop; right under it on a
                  phone, framed with a soft red glow. */}
            <div className="relative">
              <div className="pointer-events-none absolute -inset-4 -z-10 rounded-lg bg-[#E53935]/20 blur-3xl" />
              {heroVideo.enabled !== false ? (
                <HeroSlideshow
                  config={heroVideo}
                  courses={courseList}
                  displayClassName={displayFont.className}
                  className="aspect-video w-full rounded-lg shadow-[0_30px_80px_-24px_rgba(229,57,53,0.55)] ring-1 ring-white/10"
                />
              ) : (
                <HeroVideo className="aspect-video w-full rounded-lg shadow-[0_30px_80px_-24px_rgba(229,57,53,0.55)] ring-1 ring-white/10" />
              )}
            </div>
          </div>

          {/* Full-width stat strip below both columns. */}
          {heroStats.length > 0 && <HeroStatsRow items={heroStats} />}
        </div>
      </section>

      {/* ABOUT */}
      <section
        id="about"
        className="mx-auto grid max-w-7xl gap-6 px-5 py-6 md:grid-cols-[.8fr_1.2fr] md:items-center md:gap-10 md:px-10 md:py-8"
      >
        <div>
          <Eyebrow>About Next Academy</Eyebrow>
          <h2 className={`${displayFont.className} mt-3 max-w-lg text-4xl font-black leading-[1.05] tracking-[-.03em] text-[#111827] md:text-5xl`}>
            Building skills that create real opportunities.
          </h2>
          <p className="mt-4 max-w-md text-base leading-7 text-[#6B7280]">
            We bring educators, practitioners, and changemakers together to make
            meaningful learning practical, human, and connected to the future
            people want to build.
          </p>
        </div>
        <div className="grid gap-5 md:grid-cols-[1.25fr_.75fr]">
          <div className="group relative min-h-[340px] overflow-hidden rounded-lg">
            <img
              src={photos.about}
              alt="Learners collaborating in a bright classroom"
              className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105"
            />
            <div className="absolute bottom-5 left-5 rounded-lg bg-white/95 px-4 py-3 text-xs shadow-sm backdrop-blur">
              <b className="block text-[#111827]">Our mission</b>
              <span className="text-[#6B7280]">
                Make learning useful from day one.
              </span>
            </div>
          </div>
          <div className="flex flex-col justify-end rounded-lg bg-[#7F1D1D] p-7 text-white">
            <span className="font-mono text-[10px] uppercase tracking-widest text-white/70">
              Our vision
            </span>
            <p className="mt-5 text-2xl font-bold leading-tight">
              A future where every learner can find their voice and strengthen
              the world around them.
            </p>
          </div>
        </div>
      </section>

      {/* OUR TEAM */}
      <section id="team" className="mx-auto max-w-7xl px-5 py-6 md:px-10 md:py-8">
        <Reveal className="text-center">
          <Eyebrow className="justify-center">Our Team</Eyebrow>
          <h2 className={`${displayFont.className} mt-3 text-4xl font-black tracking-[-.03em] text-[#111827] md:text-5xl`}>
            The people behind Next Academy.
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-[#6B7280]">
            Founders, teachers, facilitators, and coordinators building practical, human-centered learning
            for every student who walks through our doors.
          </p>
        </Reveal>

        <TeamSlider members={teamMembers} />
      </section>

      {/* TRAINING / PROGRAMS — "What We Do" */}
      <section id="training" className="border-y border-[#E5E7EB] bg-[#FAFAF7]">
        <div className="mx-auto max-w-6xl px-5 py-6 md:px-8 md:py-8">
          <Eyebrow>What we do</Eyebrow>
          <h2 className={`${displayFont.className} mt-2 text-3xl font-black tracking-[-.03em] text-[#111827] md:text-4xl`}>
            Programs built around real needs.
          </h2>

          <div className="mt-4 grid gap-5 md:grid-cols-2">
            <div className="space-y-5">
              {programList.map((program, index) => (
                <Reveal
                  as="article"
                  index={index}
                  className="group overflow-hidden rounded-lg border border-[#E5E7EB] border-t-4 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg"
                  style={{ borderTopColor: program.accent || (index % 2 ? RED_DEEP : RED) }}
                  key={program.id || program.title}
                >
                  <div className="h-52 overflow-hidden md:h-56">
                    <img
                      src={program.src}
                      alt={program.title}
                      className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                    />
                  </div>
                  <div className="p-4">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#E53935]">
                      {program.category}
                    </p>
                    <h3 className="mt-1.5 text-xl font-black tracking-tight text-[#111827]">
                      {program.title}
                    </h3>
                    <p className="mt-1.5 max-w-md text-sm leading-5 text-[#6B7280]">
                      {program.copy}
                    </p>
                    <span className="mt-3 inline-block rounded-full bg-red-50 px-3 py-1 text-[11px] font-bold text-[#B91C1C]">
                      {program.stat}
                    </span>
                  </div>
                </Reveal>
              ))}
            </div>

            {/* Real, live data — same events feed the Events section below
                uses, just split by computedStatus into "running now" vs
                "still to come" instead of one merged list. */}
            <div className="space-y-5">
              <Reveal index={1}>
                <TrainingListCard
                  title="Current Training"
                  events={[
                    ...trainings.filter((item) => item.current),
                    ...upcomingEvents.filter((event) => event.computedStatus === "Ongoing"),
                  ].slice(0, 6)}
                  emptyText="No training running right now."
                  loading={!eventsLoaded || !trainingsLoaded}
                />
              </Reveal>
              <Reveal index={2}>
                <TrainingListCard
                  title="Upcoming Training"
                  events={[
                    ...trainings.filter((item) => !item.current),
                    ...upcomingEvents.filter((event) => event.computedStatus === "Upcoming"),
                  ]
                    .sort((a, b) => (a.eventDate || "").localeCompare(b.eventDate || ""))
                    .slice(0, 6)}
                  emptyText="No upcoming training scheduled yet."
                  loading={!eventsLoaded || !trainingsLoaded}
                />
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* COURSE CARDS + "Submit a Training Registration" banner and form */}
      <TrainingRegistration courses={courseList} payment={siteContent?.payment || null} displayClassName={displayFont.className} />

      {/* EVENTS */}
      <section
        id="events"
        className="mx-auto max-w-7xl px-5 py-6 md:px-10 md:py-8"
      >
        <Reveal className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <Eyebrow>Event calendar</Eyebrow>
            <h2 className={`${displayFont.className} mt-3 text-4xl font-black tracking-[-.03em] text-[#111827] md:text-5xl`}>
              Learn, connect and grow together.
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <CalendarSubscribeButton />
            <a href="#contact" className="text-sm font-bold text-[#E53935]">
              View all events →
            </a>
          </div>
        </Reveal>
        {!eventsLoaded ? (
          <p className="mt-5 text-sm text-[#6B7280]">Loading events...</p>
        ) : !upcomingEvents.length ? (
          <p className="mt-5 text-sm text-[#6B7280]">
            No upcoming events at the moment.
          </p>
        ) : (
          <div className="mt-5 grid gap-6 md:grid-cols-3">
            {upcomingEvents.slice(0, 2).map((event, index) => {
              const day = event.eventDate ? event.eventDate.slice(8, 10) : null;
              const month = event.eventDate
                ? MONTH_ABBR[Number(event.eventDate.slice(5, 7)) - 1]
                : null;
              const fullDate = formatEventDate(event.eventDate);
              const startTime = formatEventTime(event.startTime);
              const endTime = formatEventTime(event.endTime);
              const timeRange = startTime
                ? `${startTime}${endTime ? ` – ${endTime}` : ""}`
                : null;
              const registrationOpen = isRegistrationOpen(event);

              return (
                <Reveal
                  as="article"
                  index={index}
                  className="group overflow-hidden rounded-lg border border-[#E5E7EB] bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lg"
                  key={event.id}
                >
                  {event.bannerUrl ? (
                    <div className="relative h-48 overflow-hidden">
                      <img
                        src={event.bannerUrl}
                        alt={event.name}
                        className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                      />
                      {day && (
                        <div className="absolute left-4 top-4 rounded-md bg-[#B91C1C] px-3 py-2 text-center text-white shadow-md">
                          <b className="block text-2xl leading-none">{day}</b>
                          <small className="font-mono text-[9px]">
                            {month}
                          </small>
                        </div>
                      )}
                    </div>
                  ) : (
                    fullDate && (
                      <p className="px-6 pt-6 font-mono text-xs font-bold text-[#B91C1C]">
                        {fullDate}
                      </p>
                    )
                  )}
                  <div className="p-6">
                    {event.type && (
                      <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#B91C1C]">
                        {event.type}
                      </p>
                    )}
                    <h3 className="mt-1 text-xl font-black text-[#111827]">
                      {event.name}
                    </h3>
                    {(event.bannerUrl ? fullDate : null) ||
                    timeRange ||
                    event.location ? (
                      <p className="mt-2 text-xs text-[#6B7280]">
                        {[
                          event.bannerUrl ? fullDate : null,
                          timeRange,
                          event.location,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    ) : null}
                    {event.description && (
                      <p className="mt-3 line-clamp-3 text-sm leading-6 text-[#6B7280]">
                        {event.description}
                      </p>
                    )}
                    {registrationOpen && (
                      <span className="mt-3 inline-block text-xs font-bold text-[#111827]">
                        Registration open
                      </span>
                    )}
                  </div>
                </Reveal>
              );
            })}
            <Reveal index={2}>
              <TrainingListCard
                title="Upcoming Events"
                events={upcomingEvents}
                emptyText="No upcoming events at the moment."
              />
            </Reveal>
          </div>
        )}
      </section>

      {/* TESTIMONIALS — dark single-quote carousel */}
      <section className="bg-[#0B0D10] py-6 md:py-8">
        <Reveal as="div" className="mx-auto max-w-7xl px-5 md:px-10">
          <Eyebrow light className="justify-center">
            Why it matters
          </Eyebrow>
          <div className="mt-4">
            <TestimonialCarousel items={TESTIMONIALS} />
          </div>
        </Reveal>
      </section>

      {/* GALLERY */}
      <section className="mx-auto max-w-7xl px-5 py-3 md:px-10 md:py-4">
        <Reveal className="flex flex-wrap items-end justify-between gap-5">
          <div>
            <Eyebrow>Activities / gallery</Eyebrow>
            <h2 className={`${displayFont.className} mt-3 text-4xl font-black tracking-[-.03em] text-[#111827] md:text-5xl`}>
              Show up. Try things. Belong.
            </h2>
          </div>
          <p className="max-w-xs text-sm leading-6 text-[#6B7280]">
            Learning happens in classrooms, conversations, and all the moments
            between.
          </p>
        </Reveal>
        <Reveal index={1} className="mt-5">
          <PhotoGallery items={galleryList} />
        </Reveal>
      </section>

      <VideoLibrarySection clips={sessionList} />

      {/* GRADIENT CTA BANNER */}
      <section className="mx-auto max-w-7xl px-5 py-3 md:px-10 md:py-4">
        <Reveal className="rounded-xl bg-gradient-to-br from-[#E53935] to-[#B91C1C] px-6 py-7 text-center text-white md:px-16 md:py-9">
          <h2 className={`${displayFont.className} mx-auto max-w-2xl text-3xl font-black leading-tight md:text-4xl`}>
            Your next skill is one enrollment away.
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-white/90 md:text-base">
            Join a training batch, explore a new programme, or simply come along
            and see what we do.
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/register"
              className="rounded-lg bg-white px-6 py-3.5 text-sm font-bold text-[#B91C1C] transition hover:bg-white/90"
            >
              Join as a Learner
            </Link>
            <a
              href="#contact"
              className="rounded-lg border border-white/40 px-6 py-3.5 text-sm font-bold text-white transition hover:border-white"
            >
              Talk to Someone First
            </a>
          </div>
        </Reveal>
      </section>

      {/* CONTACT FORM */}
      <section id="contact" className="bg-[#FAFAF7]">
        <div className="mx-auto grid max-w-7xl gap-5 px-4 py-5 md:grid-cols-[.9fr_1.1fr] md:gap-8 md:px-7 md:py-7">
          <Reveal>
            <Eyebrow>Get in touch</Eyebrow>

            <h2 className={`${displayFont.className} mt-3 max-w-lg text-3xl font-bold leading-[1.08] tracking-[-0.04em] text-[#111827] md:text-4xl`}>
              Have a question? Send us a message.
            </h2>

            <div className="mt-5">
              <AppointmentBookingWidget />
            </div>
          </Reveal>

          <Reveal index={1}>
            <ContactForm />
          </Reveal>
        </div>
      </section>

      {/* FOOTER — dark per the reference theme */}
      <footer className="border-t border-white/10 bg-[#0B0D10] text-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-5 py-10 md:grid-cols-[1.4fr_1fr_1fr_1fr] md:gap-8 md:px-10 md:py-14">
          <div>
            <Brand light />
            <p className="mt-3 max-w-xs text-sm leading-6 text-white/70">
              Practical learning for people building stronger careers,
              classrooms, and communities.
            </p>
            <button
              onClick={goToLearning}
              className="mt-5 inline-flex items-center rounded-lg bg-white/10 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/20"
            >
              Go to My Learning <span className="ml-2">↗</span>
            </button>
          </div>
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-white/60">
              Explore
            </p>
            <div className={`${displayFont.className} mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm font-medium tracking-tight text-white/85 md:gap-y-4 md:text-base`}>
              <a href="#home" className="transition hover:text-white">
                Home
              </a>
              <a href="#training" className="transition hover:text-white">
                Training
              </a>
              <a href="#team" className="transition hover:text-white">
                Team
              </a>
              <a href="#events" className="transition hover:text-white">
                Events
              </a>
              <a href="#about" className="transition hover:text-white">
                About
              </a>
              <a href="#contact" className="transition hover:text-white">
                Contact
              </a>
            </div>
          </div>
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-white/60">
              Get in touch
            </p>
            <div className="mt-4 grid gap-2.5 text-sm text-white/85">
              <a
                href="mailto:nextacademi@gmail.com"
                className="flex items-center gap-2 transition hover:text-white"
              >
                <span className="text-white/60">✉</span> nextacademi@gmail.com
              </a>
              <span className="flex items-start gap-2">
                <span className="text-white/60">📍</span>
                <span className="leading-6">
                  <b className="font-semibold text-white">{ACADEMY_INFO.legalName}</b>
                  {ACADEMY_INFO.addressLines.map((line) => (
                    <span key={line} className="block">{line}</span>
                  ))}
                </span>
              </span>
            </div>
          </div>
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-white/60">
              Next Academy
            </p>
            <p className="mt-4 max-w-xs text-sm leading-6 text-white/70">
              © 2026 Next Academy. Learning for what comes next.
            </p>
            <a href="/privacy" className="mt-3 inline-block text-sm text-white/70 underline transition hover:text-white">
              Privacy Policy
            </a>
          </div>
        </div>
      </footer>
    </main>
  );
}
