import type { CellInput } from "jspdf-autotable";
import { MARGIN, pdfFooter, pdfHeader } from "./pdf-common";
import { formatDateShort } from "@/lib/format";
import { clock, groups, num, restLabel, workHours, type RentalEntry, type RentalProject } from "@/lib/rental-calc";

/** Satu lembar (atau lebih) per kontraktor + jenis alat, mengikuti format rekap cetak. */
export async function exportRentalPDF(project: RentalProject, list: RentalEntry[]) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ format: "a4", orientation: "portrait" });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();

  groups(list).forEach((g, index) => {
    if (index) doc.addPage();
    const top = pdfHeader(doc, [project.name.toUpperCase(), "DATA SEWA ALAT"], [
      ["NO. SPK", project.spkNumber], ["JENIS ALAT", g.equipment], ["LOKASI", project.location],
      ["PEKERJAAN", project.work], ["KONTRAKTOR", g.contractor],
    ].map(([label, value]) => [label, value.toUpperCase()]));

    // Nomor urut per tanggal; jika ada plat, tiap unit mendapat barisnya sendiri di bawah tanggal.
    const byPlate = g.plates.length > 0;
    const dates = [...new Set(g.entries.map((e) => e.workDate))];
    const body: CellInput[][] = dates.flatMap((date, n) =>
      g.entries.filter((e) => e.workDate === date).map((e, i, same) => [
        ...(i ? [] : [{ content: String(n + 1), rowSpan: same.length }, { content: formatDateShort(date), rowSpan: same.length }]),
        ...(byPlate ? [e.plate || "-"] : []),
        clock(e.startTime), restLabel(e), clock(e.endTime), num(workHours(e)), e.halfDay ? "0,5" : "1",
      ]));
    const head = ["No", "Tanggal", ...(byPlate ? ["Plat Nomor"] : []), "Mulai Jam", "Istirahat", "Selesai Jam", "Jumlah Jam", "Jumlah Hari"];

    autoTable(doc, {
      startY: top,
      margin: { left: MARGIN, right: MARGIN, top: MARGIN, bottom: MARGIN + 6 },
      theme: "grid",
      head: [head],
      body,
      foot: [[{ content: "TOTAL", colSpan: head.length - 2 }, num(g.hours), num(g.days)]],
      showFoot: "lastPage",
      rowPageBreak: "avoid",
      styles: { fontSize: 8.5, halign: "center", valign: "middle", lineColor: 120, lineWidth: 0.2, textColor: 20 },
      headStyles: { fillColor: [235, 235, 235], fontStyle: "bold" },
      footStyles: { fillColor: [235, 235, 235], textColor: 20, fontStyle: "bold" },
      columnStyles: { 0: { cellWidth: 10 } },
    });

    // Tanda tangan; pindah halaman jika tidak muat.
    let end = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
    if (end + 45 > height - MARGIN - 6) { doc.addPage(); end = MARGIN; }
    doc.setFont("helvetica", "normal").setFontSize(10);
    doc.text("Kontraktor", MARGIN + 32, end + 12, { align: "center" });
    doc.text("(.......................................)", MARGIN + 32, end + 38, { align: "center" });
    doc.text(["Mengetahui", "Pakuwon"], width - MARGIN - 32, end + 12, { align: "center" });
    doc.text(project.supervisor.toUpperCase(), width - MARGIN - 32, end + 38, { align: "center" });
  });

  pdfFooter(doc);
  doc.save(`rekap-sewa-${project.spkNumber.replace(/[^\w-]+/g, "_")}.pdf`);
}
