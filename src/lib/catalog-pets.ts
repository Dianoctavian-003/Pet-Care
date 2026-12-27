import { getSupabaseClient } from "@/lib/supabase";

export interface CatalogPet {
  id: string;
  name: string;
  type: string;
  age: number;
  country: string | null;
  description: string;
  photo_path: string | null;
}

export type CatalogPetInput = Omit<CatalogPet, "id" | "photo_path">;

function isCatalogPet(value: unknown): value is CatalogPet {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const pet = value as Partial<CatalogPet>;
  return (
    typeof pet.id === "string" &&
    typeof pet.name === "string" &&
    typeof pet.type === "string" &&
    typeof pet.age === "number" &&
    (typeof pet.country === "string" || pet.country === null) &&
    typeof pet.description === "string" &&
    (typeof pet.photo_path === "string" || pet.photo_path === null)
  );
}

export function getCatalogErrorMessage(error: unknown): string {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" &&
          error !== null &&
          "message" in error &&
          typeof error.message === "string"
        ? error.message
        : "Gagal memuat katalog hewan.";
  const normalizedMessage = message.toLowerCase();
  if (
    normalizedMessage.includes("pet_catalog") &&
    (normalizedMessage.includes("does not exist") ||
      normalizedMessage.includes("could not find the table"))
  ) {
    return "Tabel pet_catalog belum tersedia. Jalankan supabase/schema.sql dan supabase/migrate-catalog-pets.sql di SQL Editor Supabase.";
  }
  if (
    normalizedMessage.includes("row-level security") ||
    normalizedMessage.includes("permission denied")
  ) {
    return "Akses katalog ditolak. Periksa role akun dan kebijakan RLS pet_catalog di Supabase.";
  }
  return message;
}

export async function fetchCatalogPets(): Promise<CatalogPet[]> {
  const { data, error } = await getSupabaseClient()
    .from("pet_catalog")
    .select("id,name,type,age,country,description,photo_path")
    .order("name", { ascending: true });
  if (error) {
    throw error;
  }

  const payload: unknown = data;
  if (!Array.isArray(payload) || !payload.every(isCatalogPet)) {
    throw new Error("Format data katalog hewan dari Supabase tidak sesuai.");
  }
  return payload;
}