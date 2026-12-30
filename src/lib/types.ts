// Tipe data yang dikirim server → client (semua serializable: tanggal = string).

export type PersonLite = {
  id: string;
  name: string;
  position: string | null;
  division: string | null;
};

export type Person = PersonLite & { phone: string | null };

export type DocType = {
  id: string;
  name: string;
  description: string | null;
};

export type DocRow = {
  id: string;
  documentTypeId: string;
  typeName: string;
  title: string;
  docNumber: string | null;
  area: string | null;
  currentStatus: string;
  currentHolderId: string | null;
  holder: PersonLite | null;
  submittedBy: string | null;
  submitter: { id: string; name: string; position: string | null } | null;
  submitDate: string | null; // yyyy-mm-dd
  updatedAt: string; // ISO
};

export type HistoryRow = {
  id: string;
  status: string;
  changedAt: string; // ISO
  holderId: string | null;
  notes: string | null;
  holderName: string | null;
  holderPosition: string | null;
  authorName: string | null;
};

export type Result<T = void> =
  | { ok: true; data: T }
  | { ok: false; error: string };
