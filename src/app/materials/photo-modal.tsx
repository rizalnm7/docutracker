"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { compressImage } from "@/lib/compress-image";
import type { Delivery } from "@/lib/material-types";
import { savePhoto } from "./actions";

export async function uploadPhoto(deliveryId: string, file: File) {
  const form = new FormData();
  form.set("deliveryId", deliveryId);
  form.set("photo", await compressImage(file), "sj.jpg");
  return savePhoto(form);
}

export function PhotoModal({ delivery, version, onClose }: { delivery: Delivery; version?: number; onClose: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const src = `/materials/photo/${delivery.id}?v=${version}`;

  async function pick(file?: File) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const r = await uploadPhoto(delivery.id, file);
      if (!r.ok) setError(r.error);
      else router.refresh();
    } catch {
      setError("Gagal mengunggah. Gunakan foto JPG atau PNG.");
    }
    setBusy(false);
  }

  return (
    <div className="modal-overlay open">
      <div className="modal mat-modal" role="dialog" aria-label={`Foto surat jalan ${delivery.sjNumber}`}>
        <div className="modal-header"><span className="modal-title">Surat jalan {delivery.sjNumber}</span></div>
        <div className="modal-body">
          {error && <div className="login-error show">{error}</div>}
          {version ? (
            <a href={src} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="sj-photo" src={src} alt={`Surat jalan ${delivery.sjNumber}`} />
            </a>
          ) : <p>Belum ada foto untuk surat jalan ini.</p>}
          <label className="form-group">
            <span className="form-label">{busy ? "Mengunggah..." : version ? "Ganti foto" : "Tambah foto"}</span>
            <input className="form-input" type="file" accept="image/*" disabled={busy} onChange={(e) => pick(e.target.files?.[0])} />
          </label>
        </div>
        <div className="modal-footer"><button className="btn" onClick={onClose}>Tutup</button></div>
      </div>
    </div>
  );
}
