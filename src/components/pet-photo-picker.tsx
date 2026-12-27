import { CameraView, useCameraPermissions } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import { useRef, useState } from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { PetCareColors } from "@/constants/styles";

type Props = {
  uri: string | null;
  onChange: (uri: string | null) => void;
};

function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Terjadi kesalahan.";
}

export function PetPhotoPicker({ uri, onChange }: Props) {
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pickerError, setPickerError] = useState("");

  const openCamera = async () => {
    setPickerError("");
    try {
      const result = permission?.granted
        ? permission
        : await requestPermission();

      if (!result.granted) {
        setPickerError(
          "Izin kamera diperlukan. Izinkan akses kamera untuk mengambil foto.",
        );
        return;
      }

      setCameraReady(false);
      setCameraOpen(true);
    } catch (error) {
      setPickerError(`Kamera tidak dapat dibuka: ${errorText(error)}`);
    }
  };

  const pickFromLibrary = async () => {
    if (busy) {
      return;
    }

    setBusy(true);
    setPickerError("");
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled) {
        const selectedUri = result.assets[0]?.uri;
        if (selectedUri) {
          onChange(selectedUri);
        }
      }
    } catch (error) {
      setPickerError(`Foto dari galeri tidak dapat dipilih: ${errorText(error)}`);
    } finally {
      setBusy(false);
    }
  };

  const takePhoto = async () => {
    if (!cameraRef.current || !cameraReady || busy) return;

    setBusy(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.8 });
      if (photo?.uri) {
        setPickerError("");
        onChange(photo.uri);
        setCameraOpen(false);
      }
    } catch (error) {
      setPickerError(`Gagal mengambil foto: ${errorText(error)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      {uri ? (
        <Image source={{ uri }} style={styles.preview} />
      ) : (
        <View style={styles.placeholder}>
          <Text style={styles.placeholderIcon}>📷</Text>
          <Text style={styles.placeholderText}>Tambahkan foto hewan</Text>
        </View>
      )}

      {!cameraOpen ? (
        <View style={styles.sourceActions}>
          <Pressable
            accessibilityRole="button"
            style={[styles.sourceButton, styles.galleryButton, busy && styles.disabledButton]}
            onPress={() => void pickFromLibrary()}
            disabled={busy}
          >
            <Text style={styles.galleryButtonText}>
              {busy ? "Memproses..." : "Pilih dari galeri"}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={[styles.sourceButton, styles.cameraButton]}
            onPress={() => void openCamera()}
          >
            <Text style={styles.cameraButtonText}>Ambil foto</Text>
          </Pressable>
        </View>
      ) : null}

      {pickerError ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {pickerError}
        </Text>
      ) : null}

      {cameraOpen ? (
        <View style={styles.cameraPanel}>
          <CameraView
            ref={cameraRef}
            style={styles.camera}
            onCameraReady={() => setCameraReady(true)}
          />
          <View style={styles.cameraActions}>
            <Pressable
              style={[
                styles.captureButton,
                (!cameraReady || busy) && styles.disabledButton,
              ]}
              disabled={!cameraReady || busy}
              onPress={() => void takePhoto()}
            >
              <Text style={styles.captureButtonText}>
                {busy ? "Memproses..." : "Jepret"}
              </Text>
            </Pressable>
            <Pressable
              style={styles.cancelButton}
              onPress={() => setCameraOpen(false)}
            >
              <Text style={styles.cancelButtonText}>Batal</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {uri ? (
        <Pressable
          accessibilityRole="button"
          style={styles.removeButton}
          onPress={() => onChange(null)}
        >
          <Text style={styles.removeButtonText}>Hapus foto</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
    marginVertical: 12,
  },
  preview: {
    width: "100%",
    height: 220,
    borderRadius: 20,
    backgroundColor: PetCareColors.softPink,
    borderWidth: 1,
    borderColor: PetCareColors.border,
  },
  placeholder: {
    minHeight: 120,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: PetCareColors.border,
    borderRadius: 18,
    backgroundColor: "#FFFBFD",
  },
  placeholderIcon: {
    fontSize: 28,
  },
  placeholderText: {
    marginTop: 6,
    color: PetCareColors.textSecondary,
  },
  cameraButton: {
    backgroundColor: PetCareColors.secondary,
  },
  cameraButtonText: {
    color: PetCareColors.card,
    fontWeight: "700",
  },
  sourceActions: {
    flexDirection: "row",
    gap: 10,
  },
  sourceButton: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    borderRadius: 14,
  },
  galleryButton: {
    backgroundColor: PetCareColors.softPink,
  },
  galleryButtonText: {
    color: PetCareColors.secondary,
    fontWeight: "700",
  },
  error: {
    color: "#B42318",
    fontSize: 13,
    lineHeight: 19,
  },
  cameraPanel: {
    height: 320,
    overflow: "hidden",
    borderRadius: 18,
    backgroundColor: "#222222",
  },
  camera: {
    flex: 1,
  },
  cameraActions: {
    flexDirection: "row",
    gap: 10,
    padding: 10,
    backgroundColor: PetCareColors.card,
  },
  captureButton: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 42,
    borderRadius: 10,
    backgroundColor: PetCareColors.secondary,
  },
  captureButtonText: {
    color: PetCareColors.card,
    fontWeight: "700",
  },
  disabledButton: {
    opacity: 0.55,
  },
  cancelButton: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 42,
    paddingHorizontal: 18,
    borderRadius: 10,
    backgroundColor: PetCareColors.softPink,
  },
  cancelButtonText: {
    color: PetCareColors.secondary,
    fontWeight: "700",
  },
  removeButton: {
    alignSelf: "flex-start",
    paddingVertical: 6,
  },
  removeButtonText: {
    color: PetCareColors.secondary,
    fontWeight: "600",
  },
});