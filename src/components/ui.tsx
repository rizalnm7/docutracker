"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";

export function Icon({
  d,
  size = 14,
  stroke = 1.5,
  style,
}: {
  d: string;
  size?: number;
  stroke?: number;
  style?: React.CSSProperties;
}) {
  return (
    <svg
      style={{ width: size, height: size, ...style }}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
    >
      <path d={d} />
    </svg>
  );
}

export const ICON = {
  close: "M3 3l10 10M13 3L3 13",
  trash: "M3 4h10M6 4V3h4v1M5 4l1 9h4l1-9",
  edit: "M11 2l3 3-9 9H2v-3l9-9z",
  plus: "M8 3v10M3 8h10",
  download: "M8 2v9M4 8l4 4 4-4M2 13h12",
};

export function Badge({ status, small }: { status: string; small?: boolean }) {
  const s = status.toLowerCase();
  return (
    <span
      className={`badge badge-${s}`}
      style={small ? { fontSize: 10 } : undefined}
    >
      {status}
    </span>
  );
}

export function Modal({
  title,
  onClose,
  children,
  footer,
  maxWidth,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer: ReactNode;
  maxWidth?: number;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="modal-overlay open"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="modal" style={maxWidth ? { maxWidth } : undefined}>
        <div className="modal-header">
          <span className="modal-title">{title}</span>
          <button className="btn-icon" onClick={onClose} aria-label="Tutup">
            <Icon d={ICON.close} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        <div className="modal-footer">{footer}</div>
      </div>
    </div>
  );
}

export type ToastItem = { id: number; msg: string; type: "success" | "error" | "info" };

export function Toasts({ items }: { items: ToastItem[] }) {
  return (
    <div className="toast-container">
      {items.map((t) => (
        <div key={t.id} className={`toast toast-${t.type} show`}>
          {t.msg}
        </div>
      ))}
    </div>
  );
}
