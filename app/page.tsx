"use client";

import { useState } from "react";
import { jsPDF } from "jspdf";

const TRADES = [
  "Plumber",
  "Electrician",
  "HVAC Contractor",
  "Roofer",
  "Landscaper",
  "Handyman",
  "Painter",
  "General Contractor",
  "Pressure Washer",
  "Pest Control",
];

interface FormData {
  companyName: string;
  clientName: string;
  clientAddress: string;
  trade: string;
  projectType: string;
  scope: string;
  materials: string;
  price: string;
  timeline: string;
  email: string;
}

export default function Home() {
  const [formData, setFormData] = useState<FormData>({
    companyName: "",
    clientName: "",
    clientAddress: "",
    trade: TRADES[0],
    projectType: "",
    scope: "",
    materials: "",
    price: "",
    timeline: "",
    email: "",
  });

  const [proposal, setProposal] = useState("");
  const [step, setStep] = useState<"form" | "loading" | "preview">("form");
  const [error, setError] = useState("");
  const [aiGenerated, setAiGenerated] = useState(false);

  function updateField<K extends keyof FormData>(key: K, value: FormData[K]) {
    setFormData((prev) => ({ ...prev, [key]: value }));
  }

  function renderMarkdown(md: string): string {
    // Escape HTML first to prevent XSS from AI output
    const escaped = md
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    const lines = escaped.split("\n");
    const out: string[] = [];
    let inTable = false;
    let i = 0;

    while (i < lines.length) {
      let line = lines[i];

      // Inline formatting (bold, italic, code)
      const formatInline = (s: string) =>
        s
          .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
          .replace(/\*(.+?)\*/g, "<em>$1</em>")
          .replace(/`(.+?)`/g, "<code>$1</code>");

      // H3
      if (/^### (.+)/.test(line)) {
        out.push(`<h3 style="font-size:18px;font-weight:bold;color:#1e3a8a;margin-top:24px;margin-bottom:8px;">${formatInline(line.replace(/^### /, ""))}</h3>`);
        i++;
        continue;
      }

      // H2
      if (/^## (.+)/.test(line)) {
        out.push(`<h2 style="font-size:22px;font-weight:bold;color:#1e3a8a;margin-top:32px;margin-bottom:12px;">${formatInline(line.replace(/^## /, ""))}</h2>`);
        i++;
        continue;
      }

      // Horizontal rule
      if (/^[-*_]{3,}\s*$/.test(line)) {
        out.push('<hr style="border:0;border-top:1px solid #e5e7eb;margin:20px 0;" />');
        i++;
        continue;
      }

      // Table row
      if (line.startsWith("|") && line.endsWith("|")) {
        if (!inTable) {
          out.push('<table style="width:100%;border-collapse:collapse;margin:12px 0;">');
          inTable = true;
        }
        const cells = line.split("|").filter(c => c.trim() !== "");
        const isHeader = cells.every(c => /^[-: ]+$/.test(c.trim()));
        if (isHeader) {
          i++;
          continue; // skip separator row
        }
        const tag = i + 1 < lines.length && lines[i + 1] && lines[i + 1].startsWith("|") && lines[i + 1].split("|").filter(c => c.trim() !== "").every(c => /^[-: ]+$/.test(c.trim())) ? "th" : "td";
        // Peek ahead to determine if this row is a header
        const nextIsSep = i + 1 < lines.length && lines[i + 1].startsWith("|") && lines[i + 1].split("|").filter(c => c.trim() !== "").every(c => /^[-: ]+$/.test(c.trim()));
        const cellTag = nextIsSep ? "th" : "td";
        const cellStyle = cellTag === "th" ? 'style="padding:8px 12px;border:1px solid #d1d5db;background:#f3f4f6;font-weight:bold;text-align:left;"' : 'style="padding:8px 12px;border:1px solid #d1d5db;"';
        out.push(`<tr>${cells.map(c => `<${cellTag} ${cellStyle}>${formatInline(c.trim())}</${cellTag}>`).join("")}</tr>`);
        i++;
        continue;
      } else if (inTable) {
        out.push("</table>");
        inTable = false;
      }

      // Unordered list item
      if (/^- (.+)/.test(line)) {
        out.push(`<li style="margin-left:20px;color:#374151;">${formatInline(line.replace(/^- /, ""))}</li>`);
        i++;
        continue;
      }

      // Ordered list item
      if (/^\d+\.\s(.+)/.test(line)) {
        out.push(`<li style="margin-left:20px;color:#374151;">${formatInline(line.replace(/^\d+\.\s/, ""))}</li>`);
        i++;
        continue;
      }

      // Empty line
      if (line.trim() === "") {
        out.push("<br/>");
        i++;
        continue;
      }

      // Regular paragraph text
      out.push(`<p style="margin:0 0 8px;">${formatInline(line)}</p>`);
      i++;
    }

    if (inTable) out.push("</table>");
    return out.join("");
  }

  function buildProposalText(data: FormData) {
    const price = data.price ? "$" + Number(data.price).toLocaleString() : "TBD";
    const company = data.companyName || "Your Company";
    const firstName = data.clientName.split(" ")[0] || "Client";
    const project = data.projectType || "General Service";

    const parts = [
      `## ${project}`,
      ``,
      `### Project Overview`,
      `${company} is pleased to submit this proposal for ${project.toLowerCase()} services at ${data.clientAddress || "the property"}. This proposal outlines the scope of work, materials, timeline, and investment for the project described below.`,
      ``,
      `### Scope of Work`,
      `${data.scope}`,
      ``,
    ];

    if (data.materials) {
      parts.push(
        `### Materials & Equipment`,
        `The following materials will be used for this project:`,
        ...data.materials.split(",").map((m) => `- ${m.trim()}`),
        ``,
      );
    }

    parts.push(
      `### Timeline`,
      `${data.timeline || "To be discussed and agreed upon before work begins."}`,
      ``,
      `### Investment`,
      `**Total Project Cost: ${price}**`,
      ``,
      `Payment terms: 50% due at contract signing, 50% due upon completion and final walkthrough. Price is valid for 30 days from the date of this proposal.`,
      ``,
      `### What's Included`,
      `- All labor for the scope of work described above`,
      `- All materials as specified`,
      `- Jobsite cleanup and debris removal`,
      `- 1-year workmanship warranty`,
      ...(data.materials ? [`- Manufacturer warranties on all materials and equipment`] : []),
      ``,
      `### What's Not Included`,
      `- Permits and inspections (unless otherwise specified)`,
      `- Structural repairs beyond the scope of this proposal`,
      `- Any work not explicitly listed in the scope above`,
      ``,
      `### Client Information`,
      `**Client:** ${data.clientName}`,
      `**Address:** ${data.clientAddress || "N/A"}`,
      ``,
      `### Terms & Conditions`,
      `1. All work shall be performed in a professional and workmanlike manner.`,
      `2. Any changes to the scope of work must be approved in writing by both parties.`,
      `3. Client is responsible for providing reasonable access to the work area during scheduled work hours.`,
      `4. ${company} is fully licensed and insured.`,
      `5. This proposal constitutes the entire agreement between the parties.`,
      ``,
      `---`,
      ``,
      `We look forward to working with you, ${firstName}!`,
      ``,
      `**${company}**`,
      ...(data.email ? [`${data.email}`] : []),
      ``,
      `---`,
      `**Company Representative** _________________  **Date** _________________`,
      ``,
      `**Client** _________________  **Date** _________________`,
    );

    return parts.join("\n");
  }

  async function generateProposal() {
    setError("");
    if (!formData.clientName.trim()) {
      setError("Please enter a client name.");
      return;
    }
    if (!formData.scope.trim()) {
      setError("Please describe the scope of work.");
      return;
    }
    if (!formData.price.trim()) {
      setError("Please enter a price.");
      return;
    }

    setStep("loading");

    try {
      const res = await fetch("/api/generate-proposal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok || !data.proposal) {
        throw new Error(data.error || "API returned no proposal");
      }

      setProposal(data.proposal);
      setAiGenerated(true);
    } catch (err: any) {
      console.error("API call failed, using local fallback:", err.message);
      // Fall back to local template if API fails
      const text = buildProposalText(formData);
      setProposal(text);
      setAiGenerated(false);
    }

    setStep("preview");
  }

  function downloadPDF() {
    const doc = new jsPDF({ format: "a4" });
    const pageW = 210;
    const margin = 25;
    const contentW = pageW - margin * 2;
    let y = 0;

    // ── COVER STRIP at top ──
    doc.setFillColor(15, 23, 42); // dark navy
    doc.rect(0, 0, pageW, 52, "F");
    // accent line
    doc.setFillColor(59, 130, 246);
    doc.rect(0, 52, pageW, 3, "F");

    // Company name on dark strip
    doc.setFontSize(24);
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.text(formData.companyName || "Your Company", margin, 18);

    // Subtitle
    doc.setFontSize(10);
    doc.setTextColor(148, 163, 184);
    doc.setFont("helvetica", "normal");
    doc.text("PROFESSIONAL PROPOSAL", margin, 28);

    // Client badge
    doc.setFontSize(11);
    doc.setTextColor(255, 255, 255);
    doc.text(`Prepared for  ${formData.clientName}`, margin, 42);

    y = 70;

    // ── HELPER: draw bold-aware wrapped text ──
    function drawWrapped(text: string, x: number, size: number, col: [number, number, number], startY: number): number {
      // Parse **bold** and *italic* segments
      const plain = text.replace(/\*\*(.+?)\*\*/g, "$1").replace(/\*(.+?)\*/g, "$1").replace(/`(.+?)`/g, "$1");
      const lines = doc.splitTextToSize(plain, contentW - (x - margin));
      let ly = startY;
      doc.setFontSize(size);
      doc.setTextColor(...col);
      doc.setFont("helvetica", "normal");
      for (const l of (Array.isArray(lines) ? lines : [lines])) {
        if (ly > 278) { doc.addPage(); ly = margin; }
        doc.text(l, x, ly);
        ly += size * 0.48;
      }
      return ly;
    }

    // ── Parse & render markdown ──
    const lines = proposal.split("\n");
    let i = 0;

    while (i < lines.length) {
      const t = lines[i].trim();
      if (y > 275) { doc.addPage(); y = margin; }

      // Empty
      if (t === "") { y += 5; i++; continue; }

      // ## H2: major section
      const h2 = t.match(/^## (.+)/);
      if (h2) {
        y += 8;
        // accent dot
        doc.setFillColor(59, 130, 246);
        doc.circle(margin + 3, y + 2, 2.5, "F");
        doc.setFontSize(14);
        doc.setTextColor(15, 23, 42);
        doc.setFont("helvetica", "bold");
        doc.text(h2[1].toUpperCase(), margin + 10, y + 5.5);
        y += 8;
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.3);
        doc.line(margin + 10, y + 2, pageW - margin, y + 2);
        y += 10;
        i++; continue;
      }

      // ### H3: subsection
      const h3 = t.match(/^### (.+)/);
      if (h3) {
        y += 6;
        doc.setFontSize(11);
        doc.setTextColor(30, 64, 175);
        doc.setFont("helvetica", "bold");
        doc.text(h3[1], margin, y + 4);
        y += 10;
        i++; continue;
      }

      // --- horizontal rule
      if (/^[-*_]{3,}\s*$/.test(t)) {
        y += 2;
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.2);
        doc.line(margin, y + 2, pageW * 0.6, y + 2);
        y += 6;
        i++; continue;
      }

      // - bullet
      const ul = t.match(/^- (.+)/);
      if (ul) {
        if (y > 275) { doc.addPage(); y = margin; }
        doc.setFillColor(59, 130, 246);
        doc.circle(margin + 3, y + 4.5, 1, "F");
        y = drawWrapped(ul[1], margin + 10, 9.5, [55, 65, 81], y + 2) + 2;
        i++; continue;
      }

      // 1. ordered list
      const ol = t.match(/^(\d+)\.\s(.+)/);
      if (ol) {
        if (y > 275) { doc.addPage(); y = margin; }
        doc.setFontSize(9.5);
        doc.setTextColor(59, 130, 246);
        doc.setFont("helvetica", "bold");
        doc.text(`${ol[1]}.`, margin, y + 4.5);
        y = drawWrapped(ol[2], margin + 8, 9.5, [55, 65, 81], y + 2) + 2;
        i++; continue;
      }

      // Table
      if (t.startsWith("|") && t.endsWith("|")) {
        const cells = t.split("|").filter(c => c.trim() !== "");
        if (cells.every(c => /^[-: ]+$/.test(c.trim()))) { i++; continue; }

        // Determine if header row
        const nextLine = i + 1 < lines.length ? lines[i + 1].trim() : "";
        const isHeader = nextLine.startsWith("|") && nextLine.split("|").filter(c => c.trim() !== "").every(c => /^[-: ]+$/.test(c.trim()));
        
        const colW = contentW / cells.length;
        const cellStyle = isHeader ? (c: number) => {
          doc.setFillColor(241, 245, 249);
          doc.rect(margin + c * colW, y, colW, 8, "F");
          doc.setFontSize(9);
          doc.setTextColor(15, 23, 42);
          doc.setFont("helvetica", "bold");
        } : (c: number) => {
          doc.setFontSize(9);
          doc.setTextColor(55, 65, 81);
          doc.setFont("helvetica", "normal");
        };

        if (y > 275) { doc.addPage(); y = margin; }

        cells.forEach((cell, ci) => {
          cellStyle(ci);
          const plain = cell.trim().replace(/\*\*(.+?)\*\*/g, "$1").replace(/\*(.+?)\*/g, "$1");
          doc.text(plain, margin + ci * colW + 2, y + 5.5, { maxWidth: colW - 4 });
        });

        // Draw cell borders
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.1);
        for (let c = 0; c <= cells.length; c++) {
          doc.line(margin + c * colW, y, margin + c * colW, y + 8);
        }
        doc.line(margin, y, margin + contentW, y);
        doc.line(margin, y + 8, margin + contentW, y + 8);

        y += 10;
        i++; continue;
      }

      // Regular paragraph
      if (y > 275) { doc.addPage(); y = margin; }
      y = drawWrapped(t, margin, 9.5, [71, 85, 105], y + 1) + 2;
      i++;
    }

    // ── SIGNATURE BLOCK ──
    y += 14;
    if (y > 250) { doc.addPage(); y = margin + 6; }
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.2);
    doc.line(margin, y, pageW - margin, y);
    y += 10;

    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.setFont("helvetica", "bold");
    doc.text("Agreed & Accepted", margin, y + 4);
    y += 10;

    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.setFont("helvetica", "normal");
    doc.text("By signing below, both parties agree to the terms and scope outlined in this proposal.", margin, y + 3);
    y += 8;

    const sigW = (contentW - 20) / 2;
    // Company sig
    doc.setDrawColor(148, 163, 184);
    doc.setLineWidth(0.3);
    doc.line(margin, y + 4, margin + sigW, y + 4);
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.setFont("helvetica", "bold");
    doc.text(formData.companyName || "Company Representative", margin, y + 11);
    doc.setFont("helvetica", "normal");
    doc.text("Signature", margin, y + 16);
    doc.text(`Date: _______________`, margin, y + 21);

    // Client sig
    doc.line(margin + sigW + 20, y + 4, pageW - margin, y + 4);
    doc.setFont("helvetica", "bold");
    doc.text(formData.clientName || "Client", margin + sigW + 20, y + 11);
    doc.setFont("helvetica", "normal");
    doc.text("Signature", margin + sigW + 20, y + 16);
    doc.text(`Date: _______________`, margin + sigW + 20, y + 21);

    // ── PAGE FOOTERS ──
    const totalPages = doc.getNumberOfPages();
    for (let p = 1; p <= totalPages; p++) {
      doc.setPage(p);
      // subtle top-to-bottom gradient effect via thin line
      doc.setDrawColor(59, 130, 246);
      doc.setLineWidth(0.3);
      doc.line(margin, 287.5, pageW - margin, 287.5);
      doc.setFontSize(7.5);
      doc.setTextColor(148, 163, 184);
      doc.setFont("helvetica", "normal");
      doc.text(`${formData.companyName || "Proposal"}  ·  ${new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" })}`, margin, 291);
      doc.text(`Page ${p} / ${totalPages}`, pageW - margin, 291, { align: "right" });
    }

    const name = (formData.clientName || "client").replace(/\s+/g, "-").toLowerCase();
    doc.save(`proposal-${name}.pdf`);
  }

  if (step === "loading") {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "white" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ width: 48, height: 48, border: "4px solid #e5e7eb", borderTopColor: "#1e40af", borderRadius: "50%", animation: "spin 1s linear infinite", margin: "0 auto 16px" }} />
          <p style={{ fontSize: 18, color: "#374151" }}>Generating your proposal...</p>
          <p style={{ fontSize: 14, color: "#9ca3af", marginTop: 4 }}>This takes about 5 seconds</p>
        </div>
      </div>
    );
  }

  if (step === "preview") {
    return (
      <div className="min-h-screen bg-slate-50">
        {/* Top bar */}
        <div style={{ background: "white", borderBottom: "1px solid #e2e8f0", padding: "16px 24px", display: "flex", justifyContent: "space-between", alignItems: "center", position: "sticky", top: 0, zIndex: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 36, height: 36, borderRadius: 8, background: "linear-gradient(135deg, #1e40af, #3b82f6)", display: "flex", alignItems: "center", justifyContent: "center", color: "white", fontWeight: "bold", fontSize: 16 }}>P</div>
            <div>
              <h1 style={{ fontSize: 16, fontWeight: 700, color: "#111827", margin: 0 }}>Your Proposal</h1>
              <p style={{ fontSize: 12, color: "#6b7280", margin: 0 }}>{formData.clientName} &middot; {formData.projectType || formData.trade}</p>
            </div>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button
              onClick={() => setStep("form")}
              style={{ padding: "8px 16px", background: "transparent", border: "1px solid #d1d5db", borderRadius: 8, fontSize: 14, fontWeight: 500, color: "#374151", cursor: "pointer", display: "flex", alignItems: "center", gap: 6, transition: "all 0.15s" }}
              onMouseEnter={(e) => { e.currentTarget.style.background = "#f9fafb"; e.currentTarget.style.borderColor = "#9ca3af"; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = "transparent"; e.currentTarget.style.borderColor = "#d1d5db"; }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              Edit
            </button>
            <button
              onClick={downloadPDF}
              style={{ padding: "8px 20px", background: "linear-gradient(135deg, #1e40af, #2563eb)", border: "none", borderRadius: 8, fontSize: 14, fontWeight: 600, color: "white", cursor: "pointer", display: "flex", alignItems: "center", gap: 6, boxShadow: "0 2px 8px rgba(30,64,175,0.25)", transition: "all 0.15s" }}
              onMouseEnter={(e) => { e.currentTarget.style.boxShadow = "0 4px 16px rgba(30,64,175,0.35)"; e.currentTarget.style.transform = "translateY(-1px)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.boxShadow = "0 2px 8px rgba(30,64,175,0.25)"; e.currentTarget.style.transform = "none"; }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              Download PDF
            </button>
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 py-10">
          {/* Proposal card */}
          <div style={{ background: "white", borderRadius: 16, boxShadow: "0 1px 3px rgba(0,0,0,0.06), 0 4px 16px rgba(0,0,0,0.04)", border: "1px solid #e5e7eb", overflow: "hidden" }}>
            {/* Card header */}
            <div style={{ background: "linear-gradient(135deg, #1e3a8a, #1e40af)", padding: "28px 36px", color: "white" }}>
              <p style={{ fontSize: 12, fontWeight: 600, textTransform: "uppercase", letterSpacing: 1, opacity: 0.7, margin: "0 0 4px" }}>Proposal</p>
              <h2 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 4px" }}>{formData.projectType || formData.trade + " Services"}</h2>
              <p style={{ fontSize: 13, opacity: 0.85, margin: 0 }}>Prepared for {formData.clientName}{formData.clientAddress ? ` · ${formData.clientAddress}` : ""}</p>
            </div>

            {/* Card body */}
            <div style={{ padding: "36px" }}>
              <div
                style={{ fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif", lineHeight: 1.8, color: "#374151", overflowWrap: "break-word", wordBreak: "break-word" }}
                dangerouslySetInnerHTML={{ __html: renderMarkdown(proposal) }}
              />
            </div>
          </div>

          {!aiGenerated && (
            <div style={{ marginTop: 24, padding: 16, background: "#fffbeb", borderRadius: 12, border: "1px solid #fde68a" }}>
              <p style={{ fontSize: 14, color: "#92400e", margin: 0 }}>
                <strong>⚡ AI generation unavailable.</strong> Showing a standard template instead. 
                Add your <code style={{ background: "#fef3c7", padding: "2px 6px", borderRadius: 4 }}>DEEPSEEK_API_KEY</code> to{" "}
                <code style={{ background: "#fef3c7", padding: "2px 6px", borderRadius: 4 }}>.env.local</code>{" "}
                for AI-written proposals.{" "}
                <a href="https://platform.deepseek.com/api_keys" target="_blank" style={{ color: "#b45309", fontWeight: 600 }}>Get a key →</a>
              </p>
            </div>
          )}

          <div style={{ marginTop: 24, padding: 20, background: "linear-gradient(135deg, #eff6ff, #dbeafe)", borderRadius: 12, border: "1px solid #bfdbfe" }}>
            <p style={{ fontSize: 14, color: "#1e40af", margin: "0 0 12px" }}>
              <strong>Like what you see?</strong> The free version gives you 3 proposals per month. 
              Pro plan ($9/month) gives you unlimited proposals, templates, and more.
            </p>
            <a
              href="https://proposalforge.lemonsqueezy.com/buy/2004200"
              style={{ display: "inline-block", padding: "10px 28px", background: "#16a34a", color: "white", borderRadius: 8, fontWeight: 600, fontSize: 14, textDecoration: "none", boxShadow: "0 2px 4px rgba(22,163,74,0.3)" }}
            >
              Upgrade to Pro — $9/month
            </a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(to bottom, #eff6ff, white)" }}>
      <div style={{ textAlign: "center", paddingTop: 64, paddingBottom: 32, paddingLeft: 16, paddingRight: 16 }}>
        <h1 style={{ fontSize: 36, fontWeight: "bold", color: "#111827", marginBottom: 12 }}>
          Professional Proposals, <span style={{ color: "#1e40af" }}>30 Seconds Flat</span>
        </h1>
        <p style={{ fontSize: 18, color: "#4b5563", maxWidth: 600, margin: "0 auto" }}>
          Stop losing jobs to bad paperwork. Generate branded, trade-specific proposal PDFs in seconds.
        </p>
      </div>

      <div style={{ maxWidth: 672, margin: "0 auto", padding: "0 16px 64px" }}>
        <div style={{ background: "white", borderRadius: 12, boxShadow: "0 4px 24px rgba(0,0,0,0.08)", border: "1px solid #e5e7eb", padding: 32 }}>
          <h2 style={{ fontSize: 20, fontWeight: "bold", color: "#111827", marginBottom: 24 }}>Create Your Proposal</h2>

          {error && (
            <div style={{ marginBottom: 24, padding: 16, background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 8, color: "#b91c1c", fontSize: 14 }}>
              {error}
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div>
              <label style={{ display: "block", fontSize: 14, fontWeight: 500, color: "#374151", marginBottom: 4 }}>
                Your Company Name
              </label>
              <input
                type="text"
                value={formData.companyName}
                onChange={(e) => updateField("companyName", e.target.value)}
                placeholder="e.g. Mike's Plumbing & Heating"
                style={{ width: "100%", padding: "12px 16px", border: "1px solid #d1d5db", borderRadius: 8, fontSize: 16, outline: "none", boxSizing: "border-box" }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: 14, fontWeight: 500, color: "#374151", marginBottom: 4 }}>
                Your Trade
              </label>
              <select
                value={formData.trade}
                onChange={(e) => updateField("trade", e.target.value)}
                style={{ width: "100%", padding: "12px 16px", border: "1px solid #d1d5db", borderRadius: 8, fontSize: 16, background: "white", outline: "none", boxSizing: "border-box" }}
              >
                {TRADES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              <div>
                <label style={{ display: "block", fontSize: 14, fontWeight: 500, color: "#374151", marginBottom: 4 }}>
                  Client Name *
                </label>
                <input
                  type="text"
                  value={formData.clientName}
                  onChange={(e) => updateField("clientName", e.target.value)}
                  placeholder="John and Sarah Smith"
                  style={{ width: "100%", padding: "12px 16px", border: "1px solid #d1d5db", borderRadius: 8, fontSize: 16, outline: "none", boxSizing: "border-box" }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: 14, fontWeight: 500, color: "#374151", marginBottom: 4 }}>
                  Client Address
                </label>
                <input
                  type="text"
                  value={formData.clientAddress}
                  onChange={(e) => updateField("clientAddress", e.target.value)}
                  placeholder="123 Main St, Springfield IL"
                  style={{ width: "100%", padding: "12px 16px", border: "1px solid #d1d5db", borderRadius: 8, fontSize: 16, outline: "none", boxSizing: "border-box" }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: "block", fontSize: 14, fontWeight: 500, color: "#374151", marginBottom: 4 }}>
                Project Type
              </label>
              <input
                type="text"
                value={formData.projectType}
                onChange={(e) => updateField("projectType", e.target.value)}
                placeholder="e.g. Water Heater Replacement"
                style={{ width: "100%", padding: "12px 16px", border: "1px solid #d1d5db", borderRadius: 8, fontSize: 16, outline: "none", boxSizing: "border-box" }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: 14, fontWeight: 500, color: "#374151", marginBottom: 4 }}>
                What needs to be done? *
              </label>
              <textarea
                value={formData.scope}
                onChange={(e) => updateField("scope", e.target.value)}
                rows={3}
                placeholder="Replace 40-gallon water heater with new 50-gallon Rheem unit, including expansion tank, copper fittings, and permit. Dispose of old unit."
                style={{ width: "100%", padding: "12px 16px", border: "1px solid #d1d5db", borderRadius: 8, fontSize: 16, outline: "none", resize: "none", boxSizing: "border-box" }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: 14, fontWeight: 500, color: "#374151", marginBottom: 4 }}>
                Materials Needed
              </label>
              <textarea
                value={formData.materials}
                onChange={(e) => updateField("materials", e.target.value)}
                rows={2}
                placeholder="Rheem 50-gal electric water heater, expansion tank, copper fittings"
                style={{ width: "100%", padding: "12px 16px", border: "1px solid #d1d5db", borderRadius: 8, fontSize: 16, outline: "none", resize: "none", boxSizing: "border-box" }}
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              <div>
                <label style={{ display: "block", fontSize: 14, fontWeight: 500, color: "#374151", marginBottom: 4 }}>
                  Price ($) *
                </label>
                <input
                  type="text"
                  value={formData.price}
                  onChange={(e) => updateField("price", e.target.value)}
                  placeholder="2,450"
                  style={{ width: "100%", padding: "12px 16px", border: "1px solid #d1d5db", borderRadius: 8, fontSize: 16, outline: "none", boxSizing: "border-box" }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: 14, fontWeight: 500, color: "#374151", marginBottom: 4 }}>
                  Timeline
                </label>
                <input
                  type="text"
                  value={formData.timeline}
                  onChange={(e) => updateField("timeline", e.target.value)}
                  placeholder="1 day, or June 12-13"
                  style={{ width: "100%", padding: "12px 16px", border: "1px solid #d1d5db", borderRadius: 8, fontSize: 16, outline: "none", boxSizing: "border-box" }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: "block", fontSize: 14, fontWeight: 500, color: "#374151", marginBottom: 4 }}>
                Your Email
              </label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => updateField("email", e.target.value)}
                placeholder="mike@mikesplumbing.com"
                style={{ width: "100%", padding: "12px 16px", border: "1px solid #d1d5db", borderRadius: 8, fontSize: 16, outline: "none", boxSizing: "border-box" }}
              />
            </div>

            <button
              onClick={generateProposal}
              style={{ width: "100%", padding: 16, background: "#1e40af", color: "white", border: "none", borderRadius: 8, fontWeight: "bold", fontSize: 18, cursor: "pointer" }}
            >
              Generate My Proposal (Free, takes ~5 seconds)
            </button>

            <p style={{ fontSize: 12, color: "#9ca3af", textAlign: "center", marginTop: 8 }}>
              Free for 3 proposals. No credit card required.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}