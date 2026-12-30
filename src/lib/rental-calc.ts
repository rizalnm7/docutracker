export type RentalProject = { id: string; spkNumber: string; name: string; work: string; location: string; supervisor: string };
export type RentalEntry = {
  id: string; projectId: string; workDate: string; equipment: string; plate: string; contractor: string;
  startTime: string; endTime: string; breakStart: string; breakEnd: string; halfDay: boolean; note: string;
};
type Times = Pick<RentalEntry, "startTime" | "endTime" | "breakStart" | "breakEnd">;

const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const round = (n: number) => Math.round(n * 100) / 100;

/** Selesai − mulai − istirahat. Hanya istirahat yang jatuh di dalam jam kerja yang dipotong. */
export function workHours(e: Times) {
  if (!e.startTime || !e.endTime) return 0;
  const start = minutes(e.startTime), end = minutes(e.endTime);
  const rest = e.breakStart && e.breakEnd
    ? Math.max(0, Math.min(end, minutes(e.breakEnd)) - Math.max(start, minutes(e.breakStart)))
    : 0;
  return round(Math.max(0, end - start - rest) / 60);
}

/** Total jam dan hari. Satu unit paling banyak dihitung 1 hari per tanggal. */
export function totals(list: RentalEntry[]) {
  const days = new Map<string, number>();
  let hours = 0;
  for (const e of list) {
    hours += workHours(e);
    const key = [e.workDate, e.contractor, e.equipment, e.plate].join("|").toLowerCase();
    days.set(key, Math.min(1, (days.get(key) ?? 0) + (e.halfDay ? 0.5 : 1)));
  }
  return { hours: round(hours), days: [...days.values()].reduce((s, n) => s + n, 0) };
}

export const byDate = (a: RentalEntry, b: RentalEntry) =>
  a.workDate.localeCompare(b.workDate) || a.equipment.localeCompare(b.equipment) ||
  a.plate.localeCompare(b.plate) || a.startTime.localeCompare(b.startTime);

/** Satu kelompok = satu kontraktor + satu jenis alat (satu lembar rekap). */
export function groups(list: RentalEntry[]) {
  const map = new Map<string, RentalEntry[]>();
  for (const e of [...list].sort(byDate)) {
    const key = `${e.contractor}|${e.equipment}`.toLowerCase();
    map.set(key, [...(map.get(key) ?? []), e]);
  }
  return [...map.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([key, entries]) => ({
    key, entries, contractor: entries[0].contractor, equipment: entries[0].equipment,
    plates: [...new Set(entries.map((e) => e.plate).filter(Boolean))], ...totals(entries),
  }));
}

/** Unit yang sama sudah tercatat dengan jam yang bertumpuk pada tanggal itu? */
export function overlaps(a: Times & Pick<RentalEntry, "workDate" | "equipment" | "plate">, b: RentalEntry) {
  return a.workDate === b.workDate && a.equipment.trim().toLowerCase() === b.equipment.toLowerCase() &&
    a.plate.trim().toLowerCase() === b.plate.toLowerCase() && a.startTime < b.endTime && b.startTime < a.endTime;
}

export const num = (n: number) => n.toLocaleString("id-ID", { maximumFractionDigits: 2 });
export const clock = (t: string) => t.replace(":", ".");
export const restLabel = (e: Times) => (e.breakStart ? `${clock(e.breakStart)} - ${clock(e.breakEnd)}` : "-");
