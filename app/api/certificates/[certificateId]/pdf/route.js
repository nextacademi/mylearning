import { NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "../../../../../lib/firebase-admin";
import { getCachedUserSnapshot } from "../../../../../lib/server/cached-profile";
import { renderCertificatePdf } from "../../../../../lib/server/certificate-pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const managers = new Set(["Admin", "Director"]);

async function access(request) {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return { denied: NextResponse.json({ message: "Sign in to continue." }, { status: 401 }) };
  const db = getAdminDb();
  const decoded = await getAdminAuth().verifyIdToken(token);
  const profile = await getCachedUserSnapshot(db, decoded.uid);
  const data = profile.data() || {};
  if (!profile.exists || data.active === false) return { denied: NextResponse.json({ message: "Sign in to continue." }, { status: 403 }) };
  return { db, uid: decoded.uid, role: data.role };
}

// Certificate PDF is rendered on demand from the certificate's own stored
// fields — never regenerated from live student/course data, so a later
// name change etc. can never retroactively alter an already-issued
// certificate's content. Same data the Preview screen shows (both read the
// same certificate doc + template config), per Phase 14/15.
export async function GET(request, context) {
  try {
    const a = await access(request);
    if (a.denied) return a.denied;
    const { certificateId } = await context.params;
    const snapshot = await a.db.collection("certificates").doc(certificateId).get();
    if (!snapshot.exists) return NextResponse.json({ message: "Certificate not found." }, { status: 404 });
    const cert = snapshot.data();

    const isOwner = cert.studentId === a.uid;
    const isTeacher = cert.teacherId === a.uid;
    if (!isOwner && !isTeacher && !managers.has(a.role)) {
      return NextResponse.json({ message: "You do not have access to this certificate." }, { status: 403 });
    }

    const templateSnap = cert.templateId ? await a.db.collection("certificateTemplates").doc(cert.templateId).get() : null;
    const template = templateSnap?.exists ? templateSnap.data() : {};

    let background = null;
    if (template.backgroundUrl) {
      try {
        const response = await fetch(template.backgroundUrl);
        if (response.ok) background = new Uint8Array(await response.arrayBuffer());
      } catch (error) {
        console.error("[certificate-pdf-api] background fetch failed", { message: error?.message });
      }
    }

    // QR encodes ONLY the verification URL — never student data (Phase 19).
    const origin = new URL(request.url).origin;
    const verifyUrl = `${origin}/verify/${encodeURIComponent(cert.certificateCode || cert.id)}`;
    const bytes = await renderCertificatePdf({ cert, template, background, verifyUrl });
    return new NextResponse(bytes, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${(cert.certificateCode || cert.id)}.pdf"`,
      },
    });
  } catch (error) {
    console.error("[certificate-pdf-api] failed", { code: error?.code || "unknown", message: error?.message });
    return NextResponse.json({ message: "Unable to generate the certificate PDF right now." }, { status: 500 });
  }
}
