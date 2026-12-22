/** ratio = jumlah unit2 dalam 1 unit (mis. 44 pcs per m²) */
export type MaterialItem = { id: string; name: string; unit: string; qty: number; unit2: string; ratio: number; variants?: Variant[] };
/** Produk turunan: dikirim sebagai pengganti sebagian item PO, dengan isi per unit sendiri */
export type Variant = { id: string; name: string; ratio: number };
export type DeliveryLines = Record<string, { qty: number; qty2: number }>;
export type Delivery = { id: string; orderId: string; sjNumber: string; sjDate: string; lines: DeliveryLines };
export type Order = { id: string; supplier: string; project: string; poNumber: string; poDate: string; items: MaterialItem[] };
