import { getSupabaseClient } from "@/lib/supabase";

const petPhotoBucket = "pet-photos";

function getStorageErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (
    typeof error === "object" &&
    error !== null &&
    "message" in error &&
    typeof error.message === "string"
  ) {
    return error.message;
  }
  return String(error);
}

export function getPetPhotoPublicUrl(photoPath: string): string {
  const { data } = getSupabaseClient().storage
    .from(petPhotoBucket)
    .getPublicUrl(photoPath);
  return data.publicUrl;
}

export async function uploadPetPhoto(
  userId: string,
  petId: string,
  uri: string,
): Promise<string> {
  const response = await fetch(uri);
  if (!response.ok) {
    throw new Error(`Foto tidak dapat dibaca (${response.status}).`);
  }

  const photo = await response.arrayBuffer();
  const photoPath = `${userId}/${petId}.jpg`;
  const { error } = await getSupabaseClient().storage
    .from(petPhotoBucket)
    .upload(photoPath, photo, {
      contentType: "image/jpeg",
      upsert: true,
    });

  if (error) {
    throw new Error(`Upload foto gagal: ${getStorageErrorMessage(error)}`);
  }
  return photoPath;
}

export async function removePetPhoto(
  userId: string,
  petId: string,
): Promise<void> {
  const { error } = await getSupabaseClient().storage
    .from(petPhotoBucket)
    .remove([`${userId}/${petId}.jpg`]);

  if (error) {
    throw new Error(`Hapus foto gagal: ${getStorageErrorMessage(error)}`);
  }
}
