import { formatDateShort } from "@/lib/format";
import { summarize } from "@/lib/material-calc";
import type { Delivery, Order } from "@/lib/material-types";

const fmt = (n: number) => n.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const round = (n: number) => Math.round(n * 100) / 100;
const fileName = (order: Order) => `rekap-sj-${order.poNumber.replace(/[^\w-]+/g, "_")}`;
const headers = (list: Delivery[]) => ["Item", "Unit", "Order", "Terkirim", "Sisa", ...list.map((d) => `${formatDateShort(d.sjDate)}\n${d.sjNumber}`)];
const info = (o: Order) => [["Supplier", o.supplier], ["Nama Project", o.project], ["Nomor PO", o.poNumber], ["Tanggal PO", formatDateShort(o.poDate)]];

/** Baris rekap yang sama dengan tabel di layar. Angka kosong = tidak ada kiriman. */
function rows(order: Order, list: Delivery[]) {
  return order.items.flatMap((i) => {
    const all = summarize(i, list);
    const each = list.map((d) => summarize(i, [d]));
    const two = Boolean(i.unit2 && i.ratio);
    const variants = all.parts.length > 1;
    const sent2 = variants ? round(all.sent * i.ratio) : all.parts[0].qty2;
    const out: (string | number)[][] = [[i.name, i.unit, i.qty, all.sent, all.left, ...each.map((x) => x.sent || "")]];
    if (two) {
      const total = round(i.qty * i.ratio);
      out.push([`${fmt(i.ratio)} ${i.unit2}/${i.unit}`, i.unit2, total, sent2, Math.round(total - sent2),
        ...each.map((x) => (variants ? round(x.sent * i.ratio) : x.parts[0].qty2) || "")]);
    }
    if (variants) all.parts.forEach((p, n) => {
      out.push([`- ${p.name}`, i.unit, "", p.qty, "", ...each.map((x) => x.parts[n].qty || "")]);
      if (two) out.push([`  ${fmt(p.ratio)} ${i.unit2}/${i.unit}`, i.unit2, "", p.qty2, "", ...each.map((x) => x.parts[n].qty2 || "")]);
    });
    return out;
  });
}

export async function exportRecapExcel(order: Order, list: Delivery[]) {
  const XLSX = await import("xlsx");
  const ws = XLSX.utils.aoa_to_sheet([["Rekapitulasi Surat Jalan"], ...info(order), [], headers(list), ...rows(order, list)]);
  for (const key in ws) if (ws[key]?.t === "n") ws[key].z = "#,##0.00";
  ws["!cols"] = [28, 8, 14, 14, 14, ...list.map(() => 14)].map((wch) => ({ wch }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Rekap");
  XLSX.writeFile(wb, `${fileName(order)}.xlsx`);
}

export async function exportRecapPDF(order: Order, list: Delivery[]) {
  const [{ jsPDF }, { default: autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ format: "a4", orientation: "landscape" });
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();
  doc.setFontSize(14).setFont("helvetica", "bold").text("Rekapitulasi Surat Jalan", 14, 14);
  doc.setFontSize(9).setFont("helvetica", "normal");
  info(order).forEach(([k, v], n) => doc.text(`${k}: ${v}`, 14, 21 + n * 5));
  let end = 0;
  autoTable(doc, {
    startY: 42,
    margin: { left: 14, right: 14, bottom: 18 },
    theme: "grid",
    head: [headers(list)],
    body: rows(order, list).map((r) => r.map((c) => (typeof c === "number" ? fmt(c) : c))),
    styles: { fontSize: 7.5, halign: "right", lineColor: 180 },
    headStyles: { fillColor: [235, 235, 235], textColor: 20, fontStyle: "bold", halign: "center", valign: "middle" },
    columnStyles: { 0: { halign: "left", cellWidth: 45 }, 1: { halign: "center", cellWidth: 14 }, 2: { cellWidth: 22 }, 3: { cellWidth: 22 }, 4: { cellWidth: 22 } },
    horizontalPageBreak: true,
    horizontalPageBreakRepeat: [0, 1, 2, 3, 4],
    didDrawPage: (data) => { end = data.cursor?.y ?? end; },
  });

  // Kolom tanda tangan di bawah rekap; pindah halaman jika tidak muat.
  if (end + 48 > height - 14) { doc.addPage(); end = 14; }
  const x = width - 48;
  doc.setFontSize(10).text("Mengetahui,", x, end + 12, { align: "center" });
  doc.text("(.......................................)", x, end + 40, { align: "center" });

  const stamp = new Date().toLocaleString("id-ID", { dateStyle: "long", timeStyle: "short" });
  const pages = doc.getNumberOfPages();
  for (let n = 1; n <= pages; n++) {
    doc.setPage(n);
    doc.setFontSize(8).text(`Diexport pada ${stamp}`, width / 2, height - 8, { align: "center" });
    doc.text(`Halaman ${n} dari ${pages}`, width - 14, height - 8, { align: "right" });
  }
  doc.save(`${fileName(order)}.pdf`);
}
