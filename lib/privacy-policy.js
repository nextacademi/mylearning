import { ACADEMY_INFO } from "./academy-info";

// Privacy Policy shown at /privacy (Google Play and the App Store link
// to it). Admins edit it in Website → Privacy policy; until then these
// defaults are shown. Section bodies use the agreement text format: a
// blank line starts a new paragraph, lines starting with "- " are bullets.
export const PRIVACY_LIMITS = { title: 120, updatedDate: 40, heading: 160, body: 6000, sections: 40 };

export const PRIVACY_DEFAULTS = {
  title: "Privacy Policy",
  updatedDate: "15 December 2026",
  sections: [
    {
      heading: "Who we are",
      body: `${ACADEMY_INFO.legalName} ("Next Academy", "we", "us") runs the website ${ACADEMY_INFO.website} and the Next Academy mobile app for Android and iOS. The app shows the same service as the website. This policy covers both.\n\nWe handle personal data in line with Singapore's Personal Data Protection Act 2012 (PDPA).`,
    },
    {
      heading: "What we collect",
      body: [
        "- Account details: your name, email address and password (passwords are stored securely by our sign-in provider; we never see them).",
        "- Profile details you choose to give: phone number, date of birth, gender, nationality, address, profile photo and an emergency contact.",
        "- Learning records: the trainings and events you register for, your attendance, assignments, exam results, certificates and payments.",
        "- Messages you send us through the contact form, chat or appointment booking.",
        "- Technical data needed to run the service, such as device type, browser and sign-in session information.",
      ].join("\n"),
    },
    {
      heading: "Camera and photos",
      body: "The app asks for camera access only when you scan an attendance QR code or take a photo to upload, and photo library access only when you choose a file to upload. We do not access your camera or photos in the background.",
    },
    {
      heading: "How we use your data",
      body: [
        "- To create and manage your account and student ID card.",
        "- To run trainings and events: registration, attendance, assignments, exams and certificates.",
        "- To process fees and issue invoices and receipts.",
        "- To contact you about your classes, bookings and account.",
        "- To keep the service secure and to fix problems.",
        "",
        "We do not sell your personal data, and we do not use it for third-party advertising.",
      ].join("\n"),
    },
    {
      heading: "Who we share it with",
      body: "Your trainers and our staff see the information they need to teach and support you. We use trusted service providers to run the service, mainly Google Firebase (sign-in, database, file storage and hosting). They process data only on our instructions. We may also disclose data where the law requires it.",
    },
    {
      heading: "How long we keep it",
      body: "We keep your data while your account is active and for as long as we need it for training records, certificates, and legal or accounting duties. After that we delete or anonymise it.",
    },
    {
      heading: "Your choices and rights",
      body: [
        "- View and update your profile at any time in Settings.",
        "- Delete your account yourself in the app or website: Settings → Delete account. This removes your account and personal profile.",
        "- Ask us for a copy of your data, to correct it, or to withdraw consent by emailing us.",
      ].join("\n"),
    },
    {
      heading: "Security",
      body: "Data is sent over encrypted connections (HTTPS) and access is limited by role. No system is perfectly secure, but we work to protect your information.",
    },
    {
      heading: "Children",
      body: "Some of our learners are under 18. Where a learner is a minor, we expect a parent or guardian to consent to their registration.",
    },
    {
      heading: "Changes to this policy",
      body: "We may update this policy. The date at the top shows the latest version. Important changes will be announced on the website or in the app.",
    },
    {
      heading: "Contact us",
      body: `For any privacy question or request, contact our Data Protection Officer:\n\n${ACADEMY_INFO.legalName}, ${ACADEMY_INFO.addressLines.join(", ")}\nEmail: ${ACADEMY_INFO.email}`,
    },
  ],
};

const str = (value, max) => (typeof value === "string" ? value.trim().slice(0, max) : "");

// Shared by the server save and the admin form: trims, caps and drops
// empty sections so the public page never shows a blank heading.
export function cleanPrivacy(input) {
  const sections = (Array.isArray(input?.sections) ? input.sections : [])
    .slice(0, PRIVACY_LIMITS.sections)
    .map((section) => ({ heading: str(section?.heading, PRIVACY_LIMITS.heading), body: str(section?.body, PRIVACY_LIMITS.body) }))
    .filter((section) => section.heading || section.body);
  return {
    title: str(input?.title, PRIVACY_LIMITS.title) || PRIVACY_DEFAULTS.title,
    updatedDate: str(input?.updatedDate, PRIVACY_LIMITS.updatedDate),
    sections,
  };
}
