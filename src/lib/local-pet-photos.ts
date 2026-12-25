import { Directory, File, Paths } from "expo-file-system";
import { Platform } from "react-native";

const browserDatabaseName = "pet-care-local";
const browserPhotoStore = "pet-photos";

function openBrowserPhotoDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined") {
    return Promise.reject(
      new Error("Penyimpanan lokal foto tidak tersedia di browser ini."),
    );
  }

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(browserDatabaseName, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(browserPhotoStore)) {
        request.result.createObjectStore(browserPhotoStore);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Gagal membuka penyimpanan foto lokal."));
    request.onblocked = () =>
      reject(new Error("Penyimpanan foto lokal sedang diblokir browser."));
  });
}

function runBrowserPhotoRequest<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openBrowserPhotoDatabase().then(
    (database) =>
      new Promise((resolve, reject) => {
        const transaction = database.transaction(browserPhotoStore, mode);
        const request = operation(transaction.objectStore(browserPhotoStore));
        let result: T;

        request.onsuccess = () => {
          result = request.result;
        };
        request.onerror = () => {
          reject(
            request.error ?? new Error("Gagal mengakses foto lokal di browser."),
          );
        };
        transaction.oncomplete = () => {
          database.close();
          resolve(result);
        };
        transaction.onerror = () => {
          database.close();
          reject(
            transaction.error ??
              new Error("Gagal menyimpan perubahan foto lokal."),
          );
        };
        transaction.onabort = () => {
          database.close();
          reject(
            transaction.error ??
              new Error("Penyimpanan foto lokal dibatalkan browser."),
          );
        };
      }),
  );
}

async function loadBrowserPetPhotos(
  petIds: string[],
): Promise<Record<string, string>> {
  const wantedIds = new Set(petIds);
  const database = await openBrowserPhotoDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(browserPhotoStore, "readonly");
    const request = transaction.objectStore(browserPhotoStore).openCursor();
    const photos: Record<string, string> = {};

    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor) {
        return;
      }

      const petId = String(cursor.key);
      if (wantedIds.has(petId)) {
        photos[petId] = URL.createObjectURL(cursor.value as Blob);
      }
      cursor.continue();
    };
    request.onerror = () => {
      database.close();
      reject(request.error ?? new Error("Gagal memuat foto lokal."));
    };
    transaction.oncomplete = () => {
      database.close();
      resolve(photos);
    };
    transaction.onerror = () => {
      database.close();
      reject(
        transaction.error ?? new Error("Gagal membaca foto lokal di browser."),
      );
    };
    transaction.onabort = () => {
      database.close();
      reject(
        transaction.error ?? new Error("Pembacaan foto lokal dibatalkan."),
      );
    };
  });
}

function getNativePhotoDirectory(): Directory {
  return new Directory(Paths.document, "pet-photos");
}

function getNativePhotoFile(petId: string): File {
  return new File(getNativePhotoDirectory(), `pet-${encodeURIComponent(petId)}.jpg`);
}

export async function loadLocalPetPhotos(
  petIds: string[],
): Promise<Record<string, string>> {
  if (Platform.OS === "web") {
    return loadBrowserPetPhotos(petIds);
  }

  const directory = getNativePhotoDirectory();
  if (!directory.exists) {
    return {};
  }

  const photos: Record<string, string> = {};
  for (const petId of petIds) {
    const file = getNativePhotoFile(petId);
    if (file.exists) {
      photos[petId] = file.uri;
    }
  }
  return photos;
}

export async function saveLocalPetPhoto(
  petId: string,
  uri: string,
): Promise<string> {
  if (Platform.OS === "web") {
    const response = await fetch(uri);
    if (!response.ok) {
      throw new Error(`Foto tidak dapat dibaca dari browser (${response.status}).`);
    }

    const photoBlob = await response.blob();
    await runBrowserPhotoRequest("readwrite", (store) =>
      store.put(photoBlob, petId),
    );
    return URL.createObjectURL(photoBlob);
  }

  const directory = getNativePhotoDirectory();
  directory.create({ idempotent: true, intermediates: true });

  const source = new File(uri);
  if (!source.exists) {
    throw new Error("File foto dari kamera sudah tidak tersedia.");
  }

  const destination = getNativePhotoFile(petId);
  await source.copy(destination, { overwrite: true });
  return destination.uri;
}

export async function removeLocalPetPhoto(petId: string): Promise<void> {
  if (Platform.OS === "web") {
    await runBrowserPhotoRequest("readwrite", (store) =>
      store.delete(petId),
    );
    return;
  }

  const file = getNativePhotoFile(petId);
  if (file.exists) {
    file.delete();
  }
}
