// Visible, quotable content for each tool page: a direct answer, a short how-to, FAQs and a "last updated" date.
// Admin-written fields on a tool box (ans, how, upd) win; otherwise built-in copy for the known tools is used.
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- free-form site JSON
type Json = any;

export type ToolInfo = { answer: string; steps: string[]; faqs: { q: string; a: string }[]; updated: string };

/** Date the built-in tool copy was last reviewed (shown as "Last updated"). */
export const TOOL_COPY_UPDATED = "2026-12-06";

const GENERIC_STEPS = ["Open the tool on this page.", "Enter or upload your details.", "Review the result and keep a copy.", "Confirm important figures with DHA Multan or a qualified property lawyer."];

const COPY: { re: RegExp; answer: string; steps: string[] }[] = [
  {
    re: /transfer.*(calc|fee|charge)|(calc|fee|charge).*transfer/i,
    answer:
      "This free calculator estimates DHA Multan plot transfer fees and charges from the plot size, category and transfer type you enter. It gives estimates only. Confirm the final amount with DHA Multan before you pay.",
    steps: ["Select the plot size and category.", "Choose the type of transfer.", "Enter the plot or file details asked for.", "Read the estimated total and keep a copy.", "Confirm the final figure with DHA Multan before paying."],
  },
  {
    re: /transfer\s*set/i,
    answer:
      "Transfer Set helps you prepare the documents for a DHA Multan plot transfer in one place. Check every entry against your original papers before you submit anything to the society.",
    steps: ["Enter the seller, buyer and plot details.", "Check each field against the original papers.", "Review the generated set of documents.", "Print or save the set and submit it as the society requires."],
  },
  {
    re: /pdf/i,
    answer:
      "This free PDF editor lets you open a PDF in your browser, add text or images, edit pages and download the result. The file is processed in your browser, and password-protected PDFs open once you enter the password.",
    steps: ["Upload your PDF (enter the password if it has one).", "Add or edit text, images or pages.", "Preview the changes.", "Download the edited PDF."],
  },
  {
    re: /print|cnic|photo/i,
    answer:
      "This free print tool arranges CNIC copies and passport-size photos on A4 or 4x6 pages so you can print them in one go. Upload the images, check the layout and print with your printer settings.",
    steps: ["Upload the CNIC or photo images.", "Crop or adjust each image if needed.", "Choose the page size (A4 or 4x6) and layout.", "Print with the right printer settings."],
  },
  {
    re: /doc|affidavit|property/i,
    answer:
      "This free documentation tool helps you prepare property documents such as affidavits in a Word-style editor. Fill in the details, review the legal pages and print or save the file.",
    steps: ["Upload a PDF, JPG or PNG, or start from a blank page.", "Replace the names and property details.", "Review the pages and print options.", "Print or save the document, and have a lawyer check it."],
  },
];

const STOP = new Set(["tool", "tools", "dha", "multan", "free", "online", "the", "and", "for"]);

function plainText(v: unknown): string {
  return String(v ?? "")
    .replace(/<\/(p|h[1-6]|li|div)>|<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function shorten(s: string, n: number): string {
  if (s.length <= n) return s;
  const cut = s.slice(0, n - 1);
  return cut.slice(0, Math.max(cut.lastIndexOf(" "), 80)).replace(/[\s,.;:-]+$/, "") + "…";
}

export function toolInfo(d: Json, box: Json): ToolInfo | null {
  const title = String(box?.title || "").trim();
  if (!title) return null;
  const copy = COPY.find((c) => c.re.test(title));
  const answerOwn = plainText(box.ans);
  const answer = answerOwn || copy?.answer || `${title} is a free tool on this site. It gives estimates only, so confirm important figures with DHA Multan, your bank or a qualified property lawyer.`;
  const howOwn = String(box.how || "").split("\n").map((l) => l.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, "").trim()).filter(Boolean);
  const steps = howOwn.length ? howOwn : copy?.steps || GENERIC_STEPS;
  const words = title.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 3 && !STOP.has(w));
  const okCat = new Set((d.faqCats || []).filter((c: Json) => c && c.pub !== false).map((c: Json) => String(c.id)));
  const scored = (d.faqs || [])
    .filter((f: Json) => f && f.pub !== false && okCat.has(String(f.cat)) && String(f.q || "").trim() && plainText(f.a))
    .map((f: Json) => {
      const hay = (String(f.q) + " " + plainText(f.a)).toLowerCase();
      const qh = String(f.q).toLowerCase();
      return { f, score: words.reduce((n, w) => n + (qh.includes(w) ? 2 : 0) + (hay.includes(w) ? 1 : 0), 0) };
    })
    .filter((x: { score: number }) => x.score > 0)
    .sort((a: { score: number }, b: { score: number }) => b.score - a.score)
    .slice(0, 8)
    .map((x: { f: Json }) => ({ q: String(x.f.q).trim(), a: shorten(plainText(x.f.a), 420) }));
  const upd = /^\d{4}-\d{2}-\d{2}/.exec(String(box.upd || ""))?.[0] || TOOL_COPY_UPDATED;
  return { answer, steps, faqs: scored, updated: upd };
}
