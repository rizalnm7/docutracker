export const STATUSES = [
  "submit",
  "review",
  "scan",
  "approval",
  "reject",
  "hold",
  "out",
] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<Status, string> = {
  submit: "Submit",
  review: "Review",
  scan: "Scan",
  approval: "Approval",
  reject: "Reject",
  hold: "Hold",
  out: "Out",
};
