export interface RestPet {
  id: string;
  name: string;
  type: string;
  age: number;
  country: string | null;
  description: string;
  photo_path: string | null;
  legacy_catalog_id: string | null;
}

function isRestPet(value: unknown): value is RestPet {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const pet = value as Partial<RestPet>;
  return (
    typeof pet.id === "string" &&
    typeof pet.name === "string" &&
    typeof pet.type === "string" &&
    typeof pet.age === "number" &&
    (typeof pet.country === "string" || pet.country === null) &&
    typeof pet.description === "string" &&
    (typeof pet.photo_path === "string" || pet.photo_path === null) &&
    (typeof pet.legacy_catalog_id === "string" ||
      pet.legacy_catalog_id === null)
  );
}

export function fetchSupabasePetsRest(params: {
  url: string;
  publishableKey: string;
  accessToken: string;
  userId: string;
}): Promise<RestPet[]> {
  const endpoint = new URL("/rest/v1/pets", params.url);
  endpoint.searchParams.set(
    "select",
    "id,name,type,age,country,description,photo_path,legacy_catalog_id",
  );
  endpoint.searchParams.set("user_id", `eq.${params.userId}`);
  endpoint.searchParams.set("legacy_catalog_id", "is.null");
  endpoint.searchParams.set("order", "name.asc");

  return fetch(endpoint.toString(), {
    headers: {
      apikey: params.publishableKey,
      Authorization: `Bearer ${params.accessToken}`,
      Accept: "application/json",
    },
  })
    .then((response) => {
      if (!response.ok) {
        return Promise.reject(
          new Error(`API pets gagal dengan status ${response.status}.`),
        );
      }
      return response.json() as Promise<unknown>;
    })
    .then((payload) => {
      if (!Array.isArray(payload) || !payload.every(isRestPet)) {
        return Promise.reject(
          new Error("Format respons API pets tidak sesuai."),
        );
      }
      return Promise.resolve(payload);
    });
}
