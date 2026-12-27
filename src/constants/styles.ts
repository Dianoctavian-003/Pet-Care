import { StyleSheet } from "react-native";

export const PetCareColors = {
  primary: "#D94F8C",
  secondary: "#A72D68",
  background: "#FFF7FB",
  card: "#FFFFFF",
  softPink: "#FCE4EF",
  textPrimary: "#29232A",
  textSecondary: "#8A7D85",
  border: "#F0D5E1",
  error: "#B42318",
  errorBackground: "#FEE4E2",
  success: "#246B45",
  successBackground: "#E5F5ED",
} as const;

export const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: PetCareColors.background,
  },

  content: {
    width: "100%",
    maxWidth: 1080,
    alignSelf: "center",
    padding: 20,
    paddingBottom: 32,
  },

  header: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 18,
  },

  headerTitle: {
    flex: 1,
    minWidth: 0,
  },

  navLink: {
    marginLeft: 8,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: PetCareColors.softPink,
  },

  navLinkText: {
    color: PetCareColors.secondary,
    fontSize: 12,
    fontWeight: "700",
  },

  logo: {
    fontSize: 36,
    marginRight: 10,
  },

  title: {
    fontSize: 26,
    fontWeight: "800",
    color: PetCareColors.secondary,
  },

  subtitle: {
    fontSize: 14,
    color: PetCareColors.textSecondary,
    marginTop: 3,
  },

  welcomeCard: {
    backgroundColor: PetCareColors.softPink,
    padding: 20,
    borderRadius: 20,
    marginBottom: 22,
  },

  welcomeTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: PetCareColors.secondary,
    marginBottom: 8,
  },

  welcomeText: {
    fontSize: 14,
    color: PetCareColors.textSecondary,
  },

  notice: {
    color: PetCareColors.success,
    backgroundColor: PetCareColors.successBackground,
    padding: 12,
    borderRadius: 10,
    marginBottom: 16,
    fontWeight: "600",
  },

  sectionTitle: {
    fontSize: 22,
    fontWeight: "bold",
    color: PetCareColors.textPrimary,
    marginBottom: 12,
  },

  petCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: PetCareColors.card,
    padding: 15,
    borderRadius: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: PetCareColors.border,

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.04,
    shadowRadius: 8,

    elevation: 1,
  },

  petEmoji: {
    fontSize: 38,
    marginRight: 15,
  },

  petImage: {
    width: 64,
    height: 64,
    marginRight: 15,
    borderRadius: 16,
    backgroundColor: PetCareColors.softPink,
  },

  petInfo: {
    flex: 1,
    minWidth: 0,
  },

  petName: {
    fontSize: 18,
    fontWeight: "bold",
    color: PetCareColors.textPrimary,
  },

  petType: {
    fontSize: 14,
    color: PetCareColors.primary,
    marginTop: 3,
  },

  petAge: {
    fontSize: 13,
    color: PetCareColors.textSecondary,
    marginTop: 3,
  },

  petDescription: {
    fontSize: 13,
    color: PetCareColors.textSecondary,
    marginTop: 5,
  },

  petCountry: {
    fontSize: 13,
    color: PetCareColors.textSecondary,
    marginTop: 3,
  },

  button: {
    backgroundColor: PetCareColors.primary,
    minHeight: 50,
    paddingHorizontal: 18,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
  },

  buttonText: {
    color: PetCareColors.card,
    fontSize: 16,
    fontWeight: "bold",
  },

  form: {
    backgroundColor: PetCareColors.card,
    padding: 18,
    borderRadius: 20,
    marginTop: 14,
    borderWidth: 1,
    borderColor: PetCareColors.border,
  },

  formTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: PetCareColors.primary,
    marginBottom: 15,
  },

  input: {
    borderWidth: 1,
    borderColor: PetCareColors.border,
    borderRadius: 12,
    padding: 13,
    marginBottom: 12,
    fontSize: 15,
    color: PetCareColors.textPrimary,
    backgroundColor: "#FFFBFD",
  },

  formFieldLabel: {
    marginBottom: 4,
    color: PetCareColors.textPrimary,
    fontSize: 14,
    fontWeight: "700",
  },

  formFieldHint: {
    marginBottom: 8,
    color: PetCareColors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },

  descriptionInput: {
    minHeight: 72,
    textAlignVertical: "top",
  },

  formError: {
    color: PetCareColors.error,
    fontSize: 13,
    marginBottom: 12,
  },

  loadErrorCard: {
    padding: 16,
    borderWidth: 1,
    borderColor: "#F3C4C3",
    borderRadius: 14,
    backgroundColor: PetCareColors.errorBackground,
    marginBottom: 16,
  },

  loadErrorTitle: {
    color: PetCareColors.error,
    fontSize: 16,
    fontWeight: "700",
  },

  loadErrorText: {
    color: "#7C3B37",
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
  },

  retryButton: {
    alignSelf: "flex-start",
    marginTop: 12,
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: PetCareColors.secondary,
  },

  retryButtonText: {
    color: PetCareColors.card,
    fontWeight: "700",
  },

  emptyState: {
    alignItems: "center",
    padding: 24,
    borderWidth: 1,
    borderColor: PetCareColors.border,
    borderRadius: 18,
    backgroundColor: PetCareColors.card,
    marginBottom: 12,
  },

  emptyStateEmoji: {
    fontSize: 38,
  },

  emptyStateTitle: {
    marginTop: 8,
    color: PetCareColors.secondary,
    fontSize: 17,
    fontWeight: "700",
  },

  emptyStateText: {
    marginTop: 6,
    color: PetCareColors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },

  saveButton: {
    backgroundColor: PetCareColors.secondary,
    minHeight: 50,
    paddingHorizontal: 16,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 5,
  },

  cancelButton: {
    marginTop: 10,
    padding: 12,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: PetCareColors.softPink,
  },

  cancelText: {
    color: PetCareColors.secondary,
    fontSize: 15,
    fontWeight: "bold",
  },

  /* Edit dan Delete */

  actionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: 12,
    alignItems: "center",
  },

  detailButton: {
    backgroundColor: PetCareColors.successBackground,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    marginRight: 8,
    marginTop: 6,
  },

  detailText: {
    color: PetCareColors.success,
    fontSize: 13,
    fontWeight: "bold",
  },

  editButton: {
    backgroundColor: PetCareColors.softPink,
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: 20,
    marginRight: 8,
  },

  deleteButton: {
    backgroundColor: PetCareColors.secondary,
    paddingVertical: 8,
    paddingHorizontal: 18,
    borderRadius: 20,
    minWidth: 70,
    alignItems: "center",
    justifyContent: "center",
  },

  editText: {
    color: PetCareColors.secondary,
    fontSize: 13,
    fontWeight: "bold",
  },

  deleteText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "bold",
  },

  /* Kotak konfirmasi Delete */

  deleteBox: {
    backgroundColor: PetCareColors.card,
    padding: 18,
    borderRadius: 18,
    marginTop: 15,
    borderWidth: 1,
    borderColor: PetCareColors.border,

    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.04,
    shadowRadius: 8,

    elevation: 1,
  },

  deleteTitle: {
    fontSize: 20,
    fontWeight: "bold",
    color: PetCareColors.secondary,
    marginBottom: 8,
  },

  deleteMessage: {
    fontSize: 14,
    color: PetCareColors.textSecondary,
    marginBottom: 15,
  },

  deleteActions: {
    flexDirection: "row",
    alignItems: "center",
  },

  cancelDeleteButton: {
    backgroundColor: PetCareColors.softPink,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 20,
    marginRight: 8,
  },

  cancelDeleteText: {
    color: PetCareColors.secondary,
    fontSize: 13,
    fontWeight: "bold",
  },

  confirmDeleteButton: {
    backgroundColor: PetCareColors.secondary,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 20,
  },

  confirmDeleteText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "bold",
  },

  detailContainer: {
    flexGrow: 1,
    backgroundColor: PetCareColors.background,
    padding: 20,
  },

  detailBackButton: {
    alignSelf: "flex-start",
    backgroundColor: PetCareColors.softPink,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 14,
    marginBottom: 18,
  },

  detailBackText: {
    color: PetCareColors.secondary,
    fontSize: 15,
    fontWeight: "bold",
  },

  detailCard: {
    backgroundColor: PetCareColors.card,
    alignItems: "center",
    padding: 24,
    borderRadius: 20,
  },

  detailEmoji: {
    fontSize: 64,
    marginBottom: 12,
  },

  detailImage: {
    width: 160,
    height: 160,
    marginBottom: 12,
    borderRadius: 80,
    backgroundColor: PetCareColors.softPink,
  },

  detailName: {
    color: PetCareColors.textPrimary,
    fontSize: 26,
    fontWeight: "bold",
    textAlign: "center",
  },

  detailType: {
    color: PetCareColors.primary,
    fontSize: 17,
    marginTop: 8,
    textAlign: "center",
  },

  detailAge: {
    color: PetCareColors.textSecondary,
    fontSize: 15,
    marginTop: 8,
  },

  detailDescription: {
    color: PetCareColors.textSecondary,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 12,
    textAlign: "center",
  },

  detailReplaceButton: {
    backgroundColor: PetCareColors.primary,
    minHeight: 50,
    paddingHorizontal: 18,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
  },
});

