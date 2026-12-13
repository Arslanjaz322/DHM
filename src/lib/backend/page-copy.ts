// Default on-page text for the pages that were flagged as "low word count" / "low text-HTML ratio":
// home, /newsflash, /doc, /contact, /projects and the three project categories.
//
// One source for both sides: pages.server.ts writes this text into the server HTML (so crawlers that do
// not run JavaScript read it) and also sends it to the page script inside /boot.js as `pageCopyDef`, so the
// visitor sees exactly the same text under the page. Anything saved in the admin / site JSON as
// `pageCopy["/path"]` (or `homeBody` for the home page) overrides these defaults.
//
// Rules for this text: plain-language, no invented fees, dates or deadlines, and always a pointer to the
// official source. DHAMULTAN is an independent information website, not DHA Multan.

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- free-form site JSON
type Json = any;

export const PAGE_COPY_DEFAULT: Record<string, string> = {
  "/": `<h2>DHA Multan Property Information in Plain Language</h2>
<p><strong>DHAMULTAN (dhamultan.online) is an independent information website for plot owners, buyers and investors who follow Defence Housing Authority (DHA) Multan.</strong> We publish plain-language summaries of public notices, free property calculators and practical checklists, so you can understand what an update means for your plot before you make a financial decision. DHAMULTAN is not DHA Multan and does not sell, allot or transfer plots. For anything that involves money or ownership, confirm the details in writing with the society office.</p>
<h3>Development charges, surcharge waivers and relief schemes</h3>
<p>Development charges, instalment plans, surcharge waivers and relief schemes are the topics plot owners ask about most. Our Newsflash section summarises each notice in simple words and links to the issuing source, so you can check the dates, deadlines and conditions yourself. When a new relief scheme is announced, read the original notice, note the last date, work out the total you would pay, and get the exact amount confirmed in writing before you deposit anything.</p>
<h3>Free tools for plot owners and buyers</h3>
<p>The property tools on this page let you run your numbers before you speak to a seller, a dealer or a bank. The Transfer Fee tool gives a quick estimate of transfer-related costs, including stamp duty and the withholding taxes that apply to filers and non-filers. Transfer Set lists the documents usually needed for different kinds of transfer. Doc Print formats forms and affidavits so they print cleanly on A4 or Legal paper, and PDF EDIT helps you merge, compress and organise scanned CNICs, allotment letters and challans in your browser. All tools are free, and every result is an estimate only.</p>
<h3>A simple checklist before you buy or transfer a plot</h3>
<ul>
<li>Ask for the allotment or ownership papers and check that the name and plot number match the society record.</li>
<li>Confirm that development charges, dues and surcharges are cleared, and ask for proof.</li>
<li>Verify the plot size, category and location, and compare the price per marla with recent offers.</li>
<li>Pay only through official channels and keep a copy of every receipt, challan and agreement.</li>
<li>If anything is unclear, ask the society office or a qualified property lawyer before you go ahead.</li>
</ul>
<h3>Who uses DHAMULTAN</h3>
<p>Local plot owners use the site to track charges and deadlines, buyers use it to prepare their paperwork, and overseas Pakistanis use it to follow DHA Multan news without relying on second-hand messages. Our FAQs answer common questions about owning, buying and transferring a plot in Multan, and the Documents page offers sample checklists and templates that you can adapt.</p>
<h3>Stay updated</h3>
<p>Visit the Newsflash page regularly for new notices and updates, open the Projects page to see developed, under-development and upcoming areas, and use the Contact page to report a mistake or suggest a new tool. Our goal is simple: clear, careful information that helps you ask the right questions.</p>`,

  "/newsflash": `<h2>About the DHA Multan Newsflash</h2>
<p>Newsflash is where DHAMULTAN publishes short, plain-language summaries of public notices and updates that affect DHA Multan plot owners and buyers. Notices from a housing society can be long, full of references and written in formal language. Each article here picks out what matters most: who is affected, what has changed, which dates apply and where to read the original notice.</p>
<h3>What you will find here</h3>
<ul>
<li><strong>Surcharge waivers and relief schemes:</strong> what the notice offers, who can apply and the last date to act.</li>
<li><strong>Development charges and instalments:</strong> changes to payment schedules, reminders and official announcements.</li>
<li><strong>Transfer and documentation updates:</strong> new forms, revised procedures and checklists for transfer, NDC and related requests.</li>
<li><strong>Project and sector news:</strong> progress on development work, balloting and possession announcements when they are published.</li>
</ul>
<h3>How to use a Newsflash article</h3>
<p>Start with the summary at the top, then open the source link and read the original notice yourself. Check the dates, the conditions and any amount mentioned. If you are planning to pay or sign something, ask the society office to confirm the figure in writing. Our articles are written to help you understand a notice, not to replace it.</p>
<h3>How we write and update articles</h3>
<p>We rely on public notices and official announcements. When a notice changes or is withdrawn, we update or correct the related article and show the date. If you spot a mistake, an outdated date or a broken link, please tell us through the Contact page and we will review it.</p>
<h3>Independent and unofficial</h3>
<p>DHAMULTAN is an independent website. We are not DHA Multan, we do not issue notices, and we do not accept payments for plots or fees. Always confirm important details with the society office before you act on any information published here.</p>`,

  "/doc": `<h2>About the Documents Page</h2>
<p>The Documents page collects sample forms, affidavits and application templates that plot owners and buyers often need when dealing with a housing society in Multan. Each file can be previewed in your browser, opened in the Word-style editor to fill in your own details, or downloaded to your device. They are meant to save you time when you prepare your paperwork, so you arrive at the society office organised and with fewer repeat visits.</p>
<h3>Typical documents you may need</h3>
<ul>
<li><strong>NDC (No Demand Certificate) requests:</strong> applications to cancel, extend or convert an NDC, together with the supporting affidavits.</li>
<li><strong>Affidavits:</strong> sample wording for lost or duplicate allotment letters and for other declarations the society may ask for.</li>
<li><strong>General power of attorney:</strong> a sample format that shows the usual parts of the document and what must be completed.</li>
<li><strong>Representative and dealer cards:</strong> forms for new or renewed registration.</li>
<li><strong>Transfer set papers:</strong> templates linked to a transfer, including cancellation by the buyer.</li>
</ul>
<h3>Before you use any template</h3>
<p>Every case is different, and the society can change a form or ask for extra papers at any time. Treat each template as a starting point. Compare it with the latest version from the society office, fill in every detail carefully, and have important documents such as a power of attorney or an affidavit checked by a qualified lawyer. Legal stamp paper, attestation and signatures must follow the current rules.</p>
<h3>Tips for tidy paperwork</h3>
<p>Keep clear scans of your CNIC, allotment letter, payment challans and previous transfer papers in one folder. Use the free Doc Print tool to format a form for A4 or Legal paper, and the PDF EDIT tool to merge or compress scanned pages. Check names, plot numbers and dates twice before printing, and keep copies of everything you submit.</p>
<h3>Missing a document?</h3>
<p>If you need a form that is not listed here, send us a request through the Contact page and we will consider adding it. These templates are provided for convenience only and are not legal advice.</p>`,

  "/contact": `<h2>Before You Contact Us</h2>
<p>DHAMULTAN is an independent information website. We can explain a public notice in simple words, correct a mistake on this site or look into a problem with one of our free tools. We cannot act for DHA Multan, approve a transfer, confirm an account balance or take payments. For those matters, please contact the society office directly and ask for written confirmation.</p>
<h3>How to get a quick and useful reply</h3>
<ul>
<li>Say which page or tool you are writing about and include its address.</li>
<li>For a calculator problem, tell us the figures you entered and the result you expected.</li>
<li>For a correction, give the correct detail and, if you can, a link to the official notice.</li>
<li>Never send your CNIC number, bank details or passwords by email or message. We do not need them.</li>
</ul>
<h3>Reporting a mistake</h3>
<p>Rates, dates and procedures change often, and we want this site to stay accurate. If you notice an outdated figure, a broken link or an unclear explanation, please let us know. We review every report, update the page when the correction is confirmed, and show the date of the change.</p>
<h3>Suggestions and partnerships</h3>
<p>Do you have an idea for a new calculator, checklist or guide? Tell us what would help you most. We are also open to content collaborations with real estate professionals who share our approach of clear, careful and honest information. We do not publish sponsored claims about prices or guaranteed returns.</p>
<h3>Privacy</h3>
<p>Messages are used only to answer your question or improve the website. Read our Privacy Policy to learn what information we collect and how we protect it.</p>`,

  "/projects": `<h2>About DHA Multan Projects</h2>
<p>The Projects page gives plot owners and buyers one place to see how DHA Multan is developing. Projects are grouped by stage of progress: developed, under development and upcoming. Each group has its own page, and every project page shows photos, the location and the main facts. If you are comparing areas before you buy, start here, then visit the site in person and ask the society office for the latest position.</p>
<h3>Three stages of development</h3>
<ul>
<li><strong>Developed projects:</strong> completed areas with operating infrastructure such as roads, utilities and community facilities, where residents are already living.</li>
<li><strong>Under-development projects:</strong> sectors where earthwork, sewerage, electrification and road construction are in progress.</li>
<li><strong>Upcoming projects:</strong> planned commercial centres, mixed-use buildings, healthcare facilities and residential extensions that are scheduled for later phases.</li>
</ul>
<h3>What to check before choosing a plot or sector</h3>
<p>Development status affects both price and risk. A developed area usually offers immediate use but may cost more per marla. An area under development may offer a lower entry price but needs patience and regular follow-up on progress. An upcoming project depends on approvals and schedules that can change. Ask for the current development schedule, the dues paid to date and the confirmed possession position, all in writing.</p>
<h3>How we keep this section reliable</h3>
<p>We describe projects using public information and clearly show when a page was last reviewed. Timelines, availability and prices are decided by the society and can change without notice. If you see something that looks outdated, please report it through the Contact page.</p>
<h3>Independent information only</h3>
<p>DHAMULTAN does not sell plots or represent any developer. The photos and descriptions here are for general information, not an offer, and you should always verify details with the official society office.</p>`,

  "/projects/developed-projects": `<h2>Developed Projects in DHA Multan</h2>
<p>Developed projects are areas where the main development work is finished and families are living or can take possession. They typically have carpeted roads, electricity, water and sewerage connections, street lighting and nearby community facilities. For many buyers, a developed area is the lowest-risk choice because you can see the neighbourhood as it is, rather than as it is planned.</p>
<h3>Why buyers choose developed areas</h3>
<ul>
<li><strong>Visible infrastructure:</strong> you can walk the streets, check road quality and see which utilities are connected.</li>
<li><strong>Faster use of the plot:</strong> construction can usually begin once approvals are in place, without waiting for the sector to be finished.</li>
<li><strong>A clearer picture of the community:</strong> you can speak to current residents about daily life, security and maintenance.</li>
<li><strong>Established amenities:</strong> clubs, parks and commercial areas are easier to judge when they already exist.</li>
</ul>
<h3>Questions to ask before you buy</h3>
<p>Even in a developed sector, check that the plot file is clear, all dues and charges are paid, and the plot size and category match the record. Ask whether any balance of development charges is still outstanding and who must pay it. Compare the price with recent genuine sales in the same block, not only with advertised prices.</p>
<h3>Visit before you decide</h3>
<p>Photos are helpful, but nothing replaces a site visit. Go at different times of day, look at the surrounding plots, and ask the society office for the latest layout plan. Confirm everything that affects your money in writing, and keep every receipt.</p>
<p>This page is provided for general information. DHAMULTAN is independent and does not sell plots.</p>`,

  "/projects/under-development-projects": `<h2>Under-Development Projects in DHA Multan</h2>
<p>Under-development projects are sectors where construction is active. Work normally covers earthwork and levelling, sewerage and drainage, electrification, water supply and the road network. Plots in these areas can be attractive for long-term buyers because the entry price is often lower than in a finished sector, but progress takes time, and results depend on funding and schedules.</p>
<h3>What development stages mean</h3>
<ul>
<li><strong>Earthwork and levelling:</strong> the land is prepared and plot boundaries are marked out.</li>
<li><strong>Sewerage and utilities:</strong> underground lines are laid before roads are finished.</li>
<li><strong>Roads and electrification:</strong> main and internal roads are built, then poles and street lighting are installed.</li>
<li><strong>Handover:</strong> the sector is opened for possession and construction once the society confirms it is ready.</li>
</ul>
<h3>Points to check before you invest</h3>
<p>Ask the society office for the current development schedule and the stage of the specific block you are considering. Find out which development charges you must still pay and when instalments fall due. Be careful with promises about dates: a verbal assurance from a seller or dealer is not the same as an official notice. Understand that possession can take longer than expected, and make sure your plan allows for it.</p>
<h3>Following progress</h3>
<p>Watch our Newsflash section for notices about development work and charges, and visit the area to see progress with your own eyes. Keep your papers and receipts in order so that you can show your payment history whenever the society asks.</p>
<p>This page is general information only. DHAMULTAN is an independent website and does not sell plots.</p>`,

  "/projects/upcoming-projects": `<h2>Upcoming Projects in DHA Multan</h2>
<p>Upcoming projects are developments that have been planned but have not yet started or have only just started. They can include commercial centres, high-rise mixed-use buildings, healthcare facilities, schools and future residential extensions. Because these plans depend on approvals, funding and market conditions, details may change as the society announces new phases.</p>
<h3>What an upcoming project usually involves</h3>
<ul>
<li><strong>Planning and approvals:</strong> layout plans, regulatory permissions and design work come first.</li>
<li><strong>Announcement and registration:</strong> the society publishes a notice with eligibility, price lists and dates if a scheme is opened to the public.</li>
<li><strong>Payment schedule:</strong> instalments and deadlines are stated in the official terms and must be followed exactly.</li>
<li><strong>Development and handover:</strong> the project moves to under-development status when work begins.</li>
</ul>
<h3>Be careful with early offers</h3>
<p>Early offers can be tempting, but they carry more uncertainty than developed areas. Rely only on official notices, never on a rumour or a screenshot. Ask for the terms in writing, understand what happens if a date slips, and never pay a person who cannot show an official receipt in the society's name. If an offer promises guaranteed profit, treat it with suspicion.</p>
<h3>How we can help</h3>
<p>We summarise public notices on the Newsflash page and explain terms in simple words. Use the calculators to estimate costs before you speak to a seller, and use the Documents page to prepare your paperwork in advance.</p>
<p>This page is for general information. DHAMULTAN is independent and does not sell plots or represent any developer.</p>`,
};

/** The default text for one address ("/", "/newsflash", "/projects/developed-projects"...), or "". */
export function defaultCopyFor(path: string): string {
  const p = path.replace(/\/+$/, "") || "/";
  return PAGE_COPY_DEFAULT[p] || "";
}

/** Text for an address: the owner's own `pageCopy` entry first, then the built-in default. */
export function pageCopyFor(d: Json, path: string): string {
  const p = path.replace(/\/+$/, "") || "/";
  const own = d && typeof d.pageCopy === "object" && d.pageCopy && !Array.isArray(d.pageCopy) ? d.pageCopy[p] : "";
  return String(own || "").trim() || defaultCopyFor(p);
}

const ALLOWED = new Set(["h2", "h3", "h4", "p", "ul", "ol", "li", "strong", "b", "em", "i", "a", "br", "hr", "table", "thead", "tbody", "tr", "th", "td", "blockquote", "code"]);

/** Small allow-list cleaner so admin rich text can be written into the server HTML safely (no scripts, no event attributes). */
export function cleanRich(html: string): string {
  return String(html || "")
    .replace(/<(script|style|iframe|object|embed|svg|form)\b[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\/?([a-z][a-z0-9]*)\b([^>]*)>/gi, (all, tag: string, attrs: string) => {
      const t = tag.toLowerCase();
      if (!ALLOWED.has(t)) return "";
      if (all.startsWith("</")) return `</${t}>`;
      if (t === "a") {
        const m = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs);
        const href = (m?.[1] ?? m?.[2] ?? "").trim();
        return /^(https?:\/\/|\/|#|mailto:|tel:)/i.test(href) ? `<a href="${href.replace(/"/g, "&quot;")}">` : "<a>";
      }
      return `<${t}>`;
    });
}
