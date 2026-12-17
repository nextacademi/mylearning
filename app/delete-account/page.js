import Link from "next/link";

export const metadata = {
  title: "Delete your account",
  description:
    "How to delete your Next Academy account and personal data, in the app or by email, without needing to sign in.",
  alternates: { canonical: "/delete-account" },
};

// Public page (no sign-in needed). Its URL is entered as the account deletion
// URL in the Google Play Console Data safety form.
const CONTACT_EMAIL = "nextacademi@gmail.com";

export default function DeleteAccountPage() {
  return (
    <main className="min-h-screen bg-[#FAFAF7] text-[#111827]">
      <div className="mx-auto max-w-3xl px-5 py-10 md:py-16">
        <Link href="/" className="text-sm font-bold text-[#E53935]">
          ← Back to Next Academy
        </Link>
        <h1 className="mt-6 text-3xl font-bold tracking-tight md:text-4xl">Delete your Next Academy account</h1>
        <p className="mt-2 text-sm text-gray-500">
          Applies to nextacademy.sg and the Next Academy mobile app.
        </p>

        <section className="mt-8">
          <h2 className="text-xl font-bold">Option 1: Delete it yourself</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 leading-7 text-gray-700">
            <li>Sign in on nextacademy.sg or in the Next Academy app.</li>
            <li>Open <b>Settings</b>.</li>
            <li>Choose <b>Delete account</b> and confirm.</li>
          </ol>
        </section>

        <section className="mt-8">
          <h2 className="text-xl font-bold">Option 2: Ask us by email</h2>
          <p className="mt-3 leading-7 text-gray-700">
            If you can no longer sign in, or you don&apos;t have the app, email{" "}
            <a className="font-bold text-[#E53935] underline" href={`mailto:${CONTACT_EMAIL}?subject=Account%20deletion%20request`}>
              {CONTACT_EMAIL}
            </a>{" "}
            from the email address registered on your account with the subject{" "}
            <b>Account deletion request</b>. Include your full name so we can find your account. We may ask you to
            confirm it is you, and we will reply once the account is deleted, normally within 30 days.
          </p>
        </section>

        <section className="mt-8">
          <h2 className="text-xl font-bold">What is deleted</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 leading-7 text-gray-700">
            <li>Your login (including Google sign-in) and your personal profile: name, email, phone number, date of birth, address, profile photo, emergency contact and other details you entered.</li>
          </ul>
        </section>

        <section className="mt-8">
          <h2 className="text-xl font-bold">What we may keep</h2>
          <p className="mt-3 leading-7 text-gray-700">
            Enrolment, attendance, assignment and exam records, certificates, and fee records (invoices and receipts)
            may be kept where we need them for training history, certificate verification, or legal and accounting
            duties. After that period they are deleted or anonymised. See our{" "}
            <Link className="font-bold text-[#E53935] underline" href="/privacy">
              Privacy Policy
            </Link>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
