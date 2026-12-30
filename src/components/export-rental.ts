import type { CellInput } from "jspdf-autotable";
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
    doc.setFont("helvetica", "bold").setFontSize(13).text(project.name.toUpperCase(), width / 2, 16, { align: "center" });
    doc.setFontSize(11).text("DATA SEWA ALAT", width / 2, 22, { align: "center" });

    doc.setFontSize(9);
    let y = 32;
    for (const [label, value] of [
      ["NO. SPK", project.spkNumber], ["JENIS ALAT", g.equipment], ["LOKASI", project.location],
      ["PEKERJAAN", project.work], ["KONTRAKTOR", g.contractor],
    ]) {
      const lines: string[] = doc.setFont("helvetica", "normal").splitTextToSize(value.toUpperCase(), width - 58);
      doc.setFont("helvetica", "bold").text(label, 14, y);
      doc.setFont("helvetica", "normal").text(":", 41, y);
      doc.text(lines, 44, y);
      y += 5 * lines.length;
    }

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
      startY: y + 2,
      margin: { left: 14, right: 14, top: 14, bottom: 18 },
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
    if (end + 45 > height - 14) { doc.addPage(); end = 14; }
    doc.setFont("helvetica", "normal").setFontSize(10);
    doc.text("Kontraktor", 45, end + 12, { align: "center" });
    doc.text("(.......................................)", 45, end + 38, { align: "center" });
    doc.text(["Mengetahui", "Pakuwon"], width - 45, end + 12, { align: "center" });
    doc.text(project.supervisor.toUpperCase(), width - 45, end + 38, { align: "center" });
  });

  const stamp = new Date().toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" });
  const pages = doc.getNumberOfPages();
  for (let n = 1; n <= pages; n++) {
    doc.setPage(n);
    doc.setFont("helvetica", "normal").setFontSize(8);
    doc.text(`Diexport pada ${stamp}`, 14, height - 8);
    doc.text(`Halaman ${n} dari ${pages}`, width - 14, height - 8, { align: "right" });
  }
  doc.save(`rekap-sewa-${project.spkNumber.replace(/[^\w-]+/g, "_")}.pdf`);
}
