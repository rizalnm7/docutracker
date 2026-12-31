import { MARGIN, pdfFooter, pdfHeader } from "./pdf-common";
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
  const head = headers(list);
  const body = rows(order, list).map((r) => r.map((c) => (typeof c === "number" ? fmt(c) : c)));
  // Baris unit ke-2 = label diawali angka "isi per unit"; baris pertama item = nama itemnya.
  const isSecond = (label: string) => order.items.some((i) =>
    [i.ratio, ...(i.variants ?? []).map((v) => v.ratio)].some((r) => label.trim() === `${fmt(r)} ${i.unit2}/${i.unit}`));
  const names = new Set(order.items.map((i) => i.name));

  let end = 0;
  // Lebar kolom surat jalan selalu sama: ruang sisa halaman dibagi 6, berapa pun isinya.
  const sjWidth = (width - MARGIN * 2 - 126) / 6;
  // Maksimal 6 surat jalan per halaman; lebar kolomnya dibagi rata agar tabel selalu selebar margin.
  for (let start = 0; start === 0 || start < list.length; start += 6) {
    if (start) doc.addPage();
    const count = Math.min(6, list.length - start);
    const pick = <T,>(r: T[]) => [...r.slice(0, 5), ...r.slice(5 + start, 5 + start + count)];
    const top = pdfHeader(doc, ["REKAPITULASI SURAT JALAN"], info(order).map(([k, v]) => [k.toUpperCase(), v]));
    autoTable(doc, {
      startY: top,
      tableWidth: count ? 126 + count * sjWidth : "auto",
      margin: { top: MARGIN, left: MARGIN, right: MARGIN, bottom: MARGIN + 6 },
      theme: "grid",
      tableLineColor: 185,
      tableLineWidth: 0.1,
      head: [pick(head)],
      body: body.map(pick),
      styles: { fontSize: 8.5, halign: "right", lineColor: 185, lineWidth: 0.1, textColor: 20 },
      headStyles: { fillColor: [235, 235, 235], fontStyle: "bold", halign: "center", valign: "middle", fontSize: 8 },
      columnStyles: {
        0: { halign: "left", cellWidth: count ? 46 : "auto" }, 1: { halign: "center", cellWidth: 14 },
        2: { cellWidth: 22 }, 3: { cellWidth: 22 }, 4: { cellWidth: 22 },
        ...Object.fromEntries(Array.from({ length: count }, (_, n) => [5 + n, { cellWidth: sjWidth }])),
      },
      didParseCell: (data) => {
        if (data.section !== "body") return;
        const label = String((data.row.raw as string[])[0]);
        if (isSecond(label)) {
          // Unit ke-2: kecil, abu-abu, tanpa garis pemisah dari unit utama.
          Object.assign(data.cell.styles, { fontSize: 6, textColor: 125, fontStyle: "italic", cellPadding: { top: 0, bottom: 1, left: 1.8, right: 1.8 } });
          data.cell.styles.lineWidth = { top: 0, bottom: 0, left: 0.1, right: 0.1 };
        } else if (names.has(label) && data.column.index < 5) {
          data.cell.styles.fontStyle = "bold";
        }
      },
      didDrawCell: (data) => {
        if (data.section === "foot") return;
        const { x, y, width: w, height: h } = data.cell;
        doc.setDrawColor(60).setLineWidth(0.6);
        // Pembatas tebal antara kolom Sisa dan rekap surat jalan.
        if (data.column.index === 4 && count) doc.line(x + w, y, x + w, y + h);
        // Garis tebal pembeda antar item.
        if (data.section === "body" && names.has(String((data.row.raw as string[])[0]))) {
          doc.setLineWidth(0.5).line(x, y, x + w, y);
        }
      },
      didDrawPage: (data) => { end = data.cursor?.y ?? end; },
    });
  }

  // Kolom tanda tangan di bawah rekap; pindah halaman jika tidak muat.
  if (end + 42 > height - MARGIN - 6) { doc.addPage(); end = MARGIN; }
  const x = width - MARGIN - 32;
  doc.setFont("helvetica", "normal").setFontSize(10);
  doc.text("Mengetahui,", x, end + 10, { align: "center" });
  doc.text("(.......................................)", x, end + 36, { align: "center" });
  pdfFooter(doc);
  doc.save(`${fileName(order)}.pdf`);
}
