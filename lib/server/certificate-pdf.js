import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";

// Builds a certificate PDF from the certificate's own stored fields plus its
// template. Kept separate from the route so the drawing has no Firestore or
// auth in it.
//
// Two layouts:
// - "standard" (default, unchanged behaviour): the system writes the whole
//   certificate text over an optional background image.
// - "design": the background is a finished design (for example a Canva
//   export with the name and date left blank), and the system prints only
//   the student's name and the completion date at the template's positions.
//   The background can be a PDF (drawn as vectors, so it stays sharp) or an
//   image.

const A4_LANDSCAPE = [842, 595];

// Positions are PDF points from the bottom-left corner of the visible page. The
// defaults match Next Academy's "Certificate of Attendance" design (the AI
// Skill Boost Workshop sample), measured from the original Canva PDF.
export const DESIGN_DEFAULTS = {
  nameX: 253,
  nameY: 281.4,
  nameAlign: "left",
  nameSize: 40.5,
  nameMaxWidth: 530,
  nameColor: "#8F0307",
  nameUppercase: true,
  dateX: 328,
  dateY: 96.5,
  dateAlign: "center",
  dateSize: 12,
  dateColor: "#000000",
  showVerification: true,
};

// Times-Roman with letter spacing is the closest built-in match for the
// design's spaced serif name; 0.126em reproduces the sample's line width.
const NAME_TRACKING_EM = 0.126;

function hexColor(value, fallback) {
  const match = /^#?([0-9a-f]{6})$/i.exec(String(value || ""));
  const hex = match ? match[1] : fallback.replace("#", "");
  return rgb(parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255);
}

function number(value, fallback) {
  const parsed = Number(value);
  return value === "" || value == null || !Number.isFinite(parsed) ? fallback : parsed;
}

// "2026-11-09" -> "09/11/2026" (Singapore day-first order, as on the sample).
export function formatCertificateDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ""));
  return match ? `${match[3]}/${match[2]}/${match[1]}` : String(value || "");
}

function sniffBackground(bytes) {
  if (!bytes || bytes.length < 4) return null;
  if (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) return "pdf"; // %PDF
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "jpg";
  return null;
}

function trackedWidth(font, text, size, tracking) {
  return font.widthOfTextAtSize(text, size) + Math.max(0, text.length - 1) * tracking;
}

// Draws text one glyph at a time so letter spacing can be applied (pdf-lib's
// drawText has no tracking option).
function drawTracked(page, text, { x, y, size, font, color, tracking }) {
  let cursor = x;
  for (const char of text) {
    page.drawText(char, { x: cursor, y, size, font, color });
    cursor += font.widthOfTextAtSize(char, size) + tracking;
  }
}

function alignedX(x, width, align) {
  if (align === "center") return x - width / 2;
  if (align === "right") return x - width;
  return x;
}

async function drawVerification(pdf, page, { cert, verifyUrl, font }) {
  const box = page.getCropBox();
  const width = box.x + box.width;
  const bottom = box.y;
  const code = cert.certificateCode || cert.id || "";
  if (verifyUrl) {
    try {
      const qrBuffer = await QRCode.toBuffer(verifyUrl, { margin: 1, width: 120 });
      const qrImage = await pdf.embedPng(qrBuffer);
      page.drawImage(qrImage, { x: width - 58, y: bottom + 10, width: 46, height: 46 });
    } catch (error) {
      console.error("[certificate-pdf] qr embed failed", { message: error?.message });
    }
  }
  if (code) {
    const label = `Certificate ID: ${code}`;
    const size = 7;
    page.drawText(label, { x: width - 64 - font.widthOfTextAtSize(label, size), y: bottom + 14, size, font, color: rgb(0.45, 0.45, 0.45) });
  }
}

async function renderDesign(pdf, { cert, template, background, verifyUrl }) {
  const config = { ...DESIGN_DEFAULTS, ...(template.config || {}) };
  const kind = sniffBackground(background);

  let page;
  if (kind === "pdf") {
    // Copy the design's page as-is (not embedPdf): Canva exports can have a
    // page box that doesn't start at 0,0, which embedding shifts.
    const source = await PDFDocument.load(background);
    const [copied] = await pdf.copyPages(source, [0]);
    page = pdf.addPage(copied);
  } else {
    page = pdf.addPage(A4_LANDSCAPE);
    const { width, height } = page.getSize();
    if (kind) {
      const image = kind === "png" ? await pdf.embedPng(background) : await pdf.embedJpg(background);
      page.drawImage(image, { x: 0, y: 0, width, height });
    }
  }

  // Config positions are relative to the visible page's bottom-left corner.
  const box = page.getCropBox();
  const at = (x, y) => ({ x: box.x + x, y: box.y + y });

  const serif = await pdf.embedFont(StandardFonts.TimesRoman);
  const italic = await pdf.embedFont(StandardFonts.HelveticaOblique);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);

  let name = String(cert.metadata?.studentName || "Student").trim();
  if (config.nameUppercase !== false) name = name.toUpperCase();
  const maxWidth = number(config.nameMaxWidth, DESIGN_DEFAULTS.nameMaxWidth);
  let size = number(config.nameSize, DESIGN_DEFAULTS.nameSize);
  // Long names shrink to fit the space instead of running off the design.
  while (size > 14 && trackedWidth(serif, name, size, size * NAME_TRACKING_EM) > maxWidth) size -= 0.5;
  const tracking = size * NAME_TRACKING_EM;
  drawTracked(page, name, {
    ...at(
      alignedX(number(config.nameX, DESIGN_DEFAULTS.nameX), trackedWidth(serif, name, size, tracking), config.nameAlign),
      number(config.nameY, DESIGN_DEFAULTS.nameY),
    ),
    size,
    font: serif,
    color: hexColor(config.nameColor, DESIGN_DEFAULTS.nameColor),
    tracking,
  });

  const date = formatCertificateDate(cert.metadata?.completionDate);
  if (date) {
    const dateSize = number(config.dateSize, DESIGN_DEFAULTS.dateSize);
    page.drawText(date, {
      ...at(
        alignedX(number(config.dateX, DESIGN_DEFAULTS.dateX), italic.widthOfTextAtSize(date, dateSize), config.dateAlign),
        number(config.dateY, DESIGN_DEFAULTS.dateY),
      ),
      size: dateSize,
      font: italic,
      color: hexColor(config.dateColor, DESIGN_DEFAULTS.dateColor),
    });
  }

  if (config.showVerification !== false) await drawVerification(pdf, page, { cert, verifyUrl, font: regular });
}

async function renderStandard(pdf, { cert, template, background, verifyUrl }) {
  const config = template.config || {};
  const page = pdf.addPage(A4_LANDSCAPE);
  const { width, height } = page.getSize();
  const font = await pdf.embedFont(StandardFonts.HelveticaBold);
  const regularFont = await pdf.embedFont(StandardFonts.Helvetica);
  const kind = sniffBackground(background);

  if (kind === "png" || kind === "jpg") {
    try {
      const image = kind === "png" ? await pdf.embedPng(background) : await pdf.embedJpg(background);
      page.drawImage(image, { x: 0, y: 0, width, height });
    } catch (error) {
      console.error("[certificate-pdf] background embed failed", { message: error?.message });
    }
  } else if (kind === "pdf") {
    const [embedded] = await pdf.embedPdf(background, [0]);
    page.drawPage(embedded, { x: 0, y: 0, width, height });
  } else {
    page.drawRectangle({ x: 0, y: 0, width, height, color: rgb(1, 1, 1) });
    page.drawRectangle({ x: 20, y: 20, width: width - 40, height: height - 40, borderColor: rgb(0.72, 0.11, 0.11), borderWidth: 3 });
  }

  const centerText = (text, y, size, useFont = font, color = rgb(0.1, 0.1, 0.1)) => {
    const textWidth = useFont.widthOfTextAtSize(text, size);
    page.drawText(text, { x: (width - textWidth) / 2, y, size, font: useFont, color });
  };

  if (!kind) {
    centerText("CERTIFICATE", height - 100, 32, font, rgb(0.72, 0.11, 0.11));
    centerText(template.type || "OF COMPLETION", height - 130, 14, regularFont);
  }
  centerText(cert.metadata?.studentName || "Student", config.namePosition?.y ? height - config.namePosition.y : height - 260, 26, font);
  centerText(`has successfully completed`, height - 300, 12, regularFont, rgb(0.35, 0.35, 0.35));
  centerText(cert.metadata?.courseName || cert.title || "Course", height - 325, 18, font);
  if (cert.metadata?.completionDate) centerText(`Completion Date: ${cert.metadata.completionDate}`, height - 360, 11, regularFont, rgb(0.35, 0.35, 0.35));

  page.drawText(`Certificate ID: ${cert.certificateCode || cert.id}`, { x: 40, y: 40, size: 9, font: regularFont, color: rgb(0.4, 0.4, 0.4) });

  // QR encodes ONLY the verification URL — never student data (Phase 19).
  if (verifyUrl) {
    try {
      const qrBuffer = await QRCode.toBuffer(verifyUrl, { margin: 1, width: 120 });
      const qrImage = await pdf.embedPng(qrBuffer);
      page.drawImage(qrImage, { x: width - 160, y: 30, width: 90, height: 90 });
    } catch (error) {
      console.error("[certificate-pdf] qr embed failed", { message: error?.message });
    }
  }
}

// background: the template background's bytes (Uint8Array) or null.
export async function renderCertificatePdf({ cert, template = {}, background = null, verifyUrl = "" }) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Certificate — ${cert.metadata?.studentName || "Student"}`);
  if (template.config?.layout === "design") {
    await renderDesign(pdf, { cert, template, background, verifyUrl });
  } else {
    await renderStandard(pdf, { cert, template, background, verifyUrl });
  }
  return pdf.save();
}
