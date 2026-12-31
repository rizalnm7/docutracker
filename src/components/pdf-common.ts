import type { jsPDF } from "jspdf";

export const MARGIN = 14; // sama untuk kiri, kanan, atas, dan bawah (mm)

/** Judul di tengah (turun baris jika panjang) + keterangan dengan titik dua sejajar. Mengembalikan posisi Y berikutnya. */
export function pdfHeader(doc: jsPDF, titles: string[], info: string[][]) {
  const width = doc.internal.pageSize.getWidth();
  let y = MARGIN + 4;
  titles.forEach((title, n) => {
    doc.setFont("helvetica", "bold").setFontSize(n ? 11 : 13);
    const lines: string[] = doc.splitTextToSize(title, width - MARGIN * 2);
    doc.text(lines, width / 2, y, { align: "center" });
    y += lines.length * 5.5;
  });
  y += 4;
  doc.setFontSize(9);
  for (const [label, value] of info) {
    doc.setFont("helvetica", "bold").text(label, MARGIN, y);
    doc.text(":", MARGIN + 31, y);
    const lines: string[] = doc.setFont("helvetica", "normal").splitTextToSize(value || "-", width - MARGIN * 2 - 34);
    doc.text(lines, MARGIN + 34, y);
    y += lines.length * 4.5 + 0.5;
  }
  return y + 2;
}

export function pdfFooter(doc: jsPDF) {
  const width = doc.internal.pageSize.getWidth();
  const y = doc.internal.pageSize.getHeight() - MARGIN;
  const stamp = new Date().toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" });
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p).setFont("helvetica", "normal").setFontSize(8);
    doc.text(`Diexport pada ${stamp}`, width / 2, y, { align: "center" });
    doc.text(`Halaman ${p} dari ${pages}`, width - MARGIN, y, { align: "right" });
  }
}
