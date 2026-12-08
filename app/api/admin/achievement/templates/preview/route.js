import { NextResponse } from "next/server";
import { getAdminAuth, getAdminDb } from "../../../../../../lib/firebase-admin";
import { getCachedUserSnapshot } from "../../../../../../lib/server/cached-profile";
import { renderCertificatePdf } from "../../../../../../lib/server/certificate-pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const managers = new Set(["Admin", "Director"]);

// Sample certificate for a template, so admins can see exactly what students
// will get (uploaded design + name + date + QR) before issuing anything.
// Nothing is written: the sample cert exists only in this response.
export async function GET(request) {
  try {
    const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
    if (!token) return NextResponse.json({ message: "Sign in to continue." }, { status: 401 });
    const db = getAdminDb();
    const decoded = await getAdminAuth().verifyIdToken(token);
    const profile = await getCachedUserSnapshot(db, decoded.uid);
    const data = profile.data() || {};
    if (!profile.exists || data.active === false || !managers.has(data.role)) {
      return NextResponse.json({ message: "Administrator or Director access is required." }, { status: 403 });
    }

    const templateId = new URL(request.url).searchParams.get("templateId");
    if (!templateId) return NextResponse.json({ message: "Template ID is required." }, { status: 400 });
    const snapshot = await db.collection("certificateTemplates").doc(templateId).get();
    if (!snapshot.exists) return NextResponse.json({ message: "Template not found." }, { status: 404 });
    const template = snapshot.data();

    let background = null;
    if (template.backgroundUrl) {
      const response = await fetch(template.backgroundUrl);
      if (response.ok) background = new Uint8Array(await response.arrayBuffer());
    }

    const today = new Date().toISOString().slice(0, 10);
    const cert = {
      id: "SAMPLE",
      certificateCode: "SAMPLE-PREVIEW",
      title: "Sample Course",
      metadata: { studentName: "Student Name", courseName: "Sample Course", completionDate: today },
    };
    const origin = new URL(request.url).origin;
    const bytes = await renderCertificatePdf({ cert, template, background, verifyUrl: `${origin}/verify/SAMPLE-PREVIEW` });
    return new NextResponse(bytes, {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": 'inline; filename="certificate-preview.pdf"', "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("[achievement-template-preview-api] failed", { code: error?.code || "unknown", message: error?.message });
    return NextResponse.json({ message: "Unable to build the certificate preview right now." }, { status: 500 });
  }
}
