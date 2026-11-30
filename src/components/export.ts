import type { DocRow } from "@/lib/types";

const today = () => new Date().toISOString().slice(0, 10);
const fmt = (s: string | null) =>
  s ? new Date(s).toLocaleDateString("id-ID") : "—";

export async function exportExcel(rows: DocRow[]) {
  const XLSX = await import("xlsx");
  const data = rows.map((d) => ({
    "No. Dokumen": d.docNumber || "—",
    Judul: d.title,
    Jenis: d.typeName || "—",
    Area: d.area || "—",
    Status: d.currentStatus,
    "Tgl Submit": fmt(d.submitDate),
    "Dibuat Oleh": d.submitter?.name || "—",
    Pemegang: d.holder?.name || "—",
    Jabatan: d.holder?.position || "—",
    Divisi: d.holder?.division || "—",
    Diperbarui: fmt(d.updatedAt),
  }));
  const ws = XLSX.utils.json_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Dokumen");
  XLSX.writeFile(wb, `dokumen-${today()}.xlsx`);
}

export async function exportPDF(rows: DocRow[]) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const doc = new jsPDF({ orientation: "landscape" });
  doc.setFontSize(14);
  doc.text("Laporan Document Tracker", 14, 14);
  doc.setFontSize(9);
  doc.text(`Dicetak: ${new Date().toLocaleString("id-ID")}`, 14, 20);
  autoTable(doc, {
    startY: 26,
    head: [
      [
        "No. Dokumen",
        "Judul",
        "Jenis",
        "Area",
        "Status",
        "Tgl Submit",
        "Dibuat Oleh",
        "Pemegang",
      ],
    ],
    body: rows.map((d) => [
      d.docNumber || "—",
      d.title.length > 60 ? d.title.slice(0, 60) + "…" : d.title,
      d.typeName || "—",
      d.area || "—",
      d.currentStatus,
      fmt(d.submitDate),
      d.submitter?.name || "—",
      d.holder?.name || "—",
    ]),
    styles: { fontSize: 7.5 },
    headStyles: { fillColor: [37, 99, 235] },
  });
  doc.save(`dokumen-${today()}.pdf`);
}
