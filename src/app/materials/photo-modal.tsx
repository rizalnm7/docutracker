"use client";

import { compressImage } from "@/lib/compress-image";
import { savePhoto } from "./actions";

export async function uploadPhoto(deliveryId: string, file: File) {
  const form = new FormData();
  form.set("deliveryId", deliveryId);
  form.set("photo", await compressImage(file), "sj.jpg");
  return savePhoto(form);
}

