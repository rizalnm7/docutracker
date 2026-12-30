import type { Delivery, MaterialItem, Order } from "./material-types";

const round = (n: number) => Math.round(n * 100) / 100;

/** Ringkasan satu item (unit utama), termasuk produk turunannya. */
export function summarize(item: MaterialItem, deliveries: Delivery[]) {
  const parts = [{ id: item.id, name: item.name, ratio: item.ratio }, ...(item.variants ?? [])].map((p) => ({
    ...p,
    qty: round(deliveries.reduce((s, d) => s + (d.lines[p.id]?.qty ?? 0), 0)),
    qty2: round(deliveries.reduce((s, d) => s + (d.lines[p.id]?.qty2 ?? 0), 0)),
  }));
  const sent = round(parts.reduce((s, p) => s + p.qty, 0));
  const left = Math.round(item.qty - sent);
  const percent = item.qty > 0 ? Math.min(100, Math.floor((sent / item.qty) * 100)) : 0;
  return { parts, sent, left, percent: item.qty > 0 && left <= 0 ? 100 : percent };
}

export function orderProgress(order: Order, deliveries: Delivery[]) {
  const all = order.items.map((i) => summarize(i, deliveries));
  return Math.floor(all.reduce((s, x) => s + x.percent, 0) / (all.length || 1));
}
