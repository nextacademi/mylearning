import Link from "next/link";
import { getAdminDb } from "../../lib/firebase-admin";
import { getPrivacy } from "../../lib/server/site-content-core";
import { PRIVACY_DEFAULTS } from "../../lib/privacy-policy";

export const metadata = {
  title: "Privacy Policy",
  description:
    "How Next Academy collects, uses and protects your personal data on nextacademy.sg and in the Next Academy mobile app.",
  alternates: { canonical: "/privacy" },
};

// Required by Google Play and the App Store: both store listings link here.
// Text is edited in Website → Privacy policy; saving calls
// revalidatePath("/privacy") so changes show right away.
export const revalidate = 300;

async function loadPolicy() {
  try {
    return await getPrivacy(getAdminDb());
  } catch {
    return PRIVACY_DEFAULTS; // e.g. no Admin credentials at build time
  }
}

const BULLET = /^\s*[-•]\s+/;

// Same text format as the member agreement: blank line = new paragraph,
// "- " lines = bullets, other single line breaks are kept.
function PolicyText({ body }) {
  const blocks = String(body || "").split(/\n\s*\n/).map((block) => block.split("\n").filter((line) => line.trim()));
  return blocks.map((lines, i) => {
    const firstBullet = lines.findIndex((line) => BULLET.test(line));
    const text = firstBullet === -1 ? lines : lines.slice(0, firstBullet);
    const bullets = firstBullet === -1 ? [] : lines.slice(firstBullet);
    return (
      <div key={i}>
        {text.length > 0 && (
          <p className="mt-3 leading-7 text-gray-700">
            {text.map((line, j) => <span key={j} className="block">{line}</span>)}
          </p>
        )}
        {bullets.length > 0 && (
          <ul className="mt-3 list-disc space-y-2 pl-5 leading-7 text-gray-700">
            {bullets.map((line, j) => <li key={j}>{line.replace(BULLET, "")}</li>)}
          </ul>
        )}
      </div>
    );
  });
}

export default async function PrivacyPage() {
  const policy = await loadPolicy();
  return (
    <main className="min-h-screen bg-[#FAFAF7] text-[#111827]">
      <div className="mx-auto max-w-3xl px-5 py-10 md:py-16">
        <Link href="/" className="text-sm font-bold text-[#E53935]">
          ← Back to Next Academy
        </Link>
        <h1 className="mt-6 text-3xl font-bold tracking-tight md:text-4xl">{policy.title}</h1>
        {policy.updatedDate && <p className="mt-2 text-sm text-gray-500">Last updated: {policy.updatedDate}</p>}

        {policy.sections.map((section, i) => (
          <section key={i} className="mt-8">
            {section.heading && <h2 className="text-xl font-bold">{section.heading}</h2>}
            <PolicyText body={section.body} />
          </section>
        ))}
      </div>
    </main>
  );
}
