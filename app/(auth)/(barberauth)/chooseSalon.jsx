import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { scale, verticalScale } from "react-native-size-matters";

import { darkTheme } from "../../../constants/appTheme";
import api from "../../../utils/api";

const ChooseSalon = () => {
    const router = useRouter();
    const { email: paramEmail } = useLocalSearchParams();
    const email = String(paramEmail || "").trim();

    const [salons, setSalons] = useState([]);
    const [selectedSalonId, setSelectedSalonId] = useState(null);
    const [search, setSearch] = useState("");
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        let active = true;

        const fetchSalons = async () => {
            try {
                setLoading(true);
                const { data } = await api.get("/barber/getAllSalons", {
                    params: { search },
                });
                const list = Array.isArray(data?.response)
                    ? data.response
                    : Array.isArray(data?.salons)
                        ? data.salons
                        : [];
                if (active) setSalons(list);
            } catch (error) {
                if (active) setSalons([]);
            } finally {
                if (active) setLoading(false);
            }
        };

        const timer = setTimeout(fetchSalons, search ? 350 : 0);
        return () => {
            active = false;
            clearTimeout(timer);
        };
    }, [search]);

    const handleSubmit = async () => {
        if (!email) {
            Alert.alert("Missing email", "Please sign up again.");
            return;
        }
        if (!selectedSalonId) {
            Alert.alert("Choose a salon", "Select the salon you want to join.");
            return;
        }

        try {
            setSubmitting(true);

            const accessToken = await SecureStore.getItemAsync("barberRefreshToken");
            if (!accessToken) {
                throw new Error("Authentication is missing. Please sign in again.");
            }

            const { data } = await api.post(
                "/barber/connectBarberToSalon",
                {
                    email,
                    salonId: Number(selectedSalonId),
                },
                {
                    headers: { Authorization: `Bearer ${accessToken}` },
                },
            );

            if (data?.success === false) {
                Alert.alert(
                    "Request sent",
                    data?.message || "Your salon connection is pending approval.",
                    [{ text: "OK", onPress: () => router.replace("/signin") }],
                );
            } else {
                Alert.alert("Salon request sent", data?.message || "You will be notified after approval.", [
                    { text: "OK", onPress: () => router.replace("/signin") },
                ]);
            }
        } catch (error) {
            Alert.alert(
                "Could not send request",
                error?.response?.data?.message || "Please try again.",
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <SafeAreaView
            edges={["top", "right", "left"]}
            style={[styles.container, { backgroundColor: darkTheme.colors.background }]}
        >
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <Ionicons name="arrow-back" size={20} color={darkTheme.colors.textMain} />
                </TouchableOpacity>
                <View>
                    <Text style={darkTheme.typography.headerTitle}>Choose Salon</Text>
                    <Text style={darkTheme.typography.headerSubtitle}>Join a salon and wait for admin approval</Text>
                </View>
            </View>

            <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                <Text style={[darkTheme.typography.inputLabel, styles.sectionLabel]}>Search Salon</Text>
                <View style={[styles.searchBox, { backgroundColor: darkTheme.colors.card, borderColor: darkTheme.colors.border }]}>
                    <Ionicons name="search-outline" size={18} color={darkTheme.colors.textMuted} />
                    <TextInput
                        value={search}
                        onChangeText={setSearch}
                        placeholder="Search salon name"
                        placeholderTextColor={darkTheme.colors.textMuted}
                        style={[styles.searchInput, darkTheme.typography.bodyMain]}
                    />
                </View>

                {loading ? (
                    <ActivityIndicator color={darkTheme.colors.accent} style={styles.loader} />
                ) : (
                    <View style={styles.salonsList}>
                        {salons.map((salon) => {
                            const salonId = salon.salonId ?? salon.id ?? salon._id;
                            const isSelected = String(selectedSalonId) === String(salonId);
                            return (
                                <TouchableOpacity
                                    key={String(salonId)}
                                    onPress={() => setSelectedSalonId(salonId)}
                                    style={[
                                        styles.salonCard,
                                        {
                                            backgroundColor: darkTheme.colors.card,
                                            borderColor: isSelected ? darkTheme.colors.accent : darkTheme.colors.border,
                                        },
                                    ]}
                                >
                                    <View style={styles.salonIcon}>
                                        <Ionicons name="business-outline" size={20} color={isSelected ? darkTheme.colors.accent : darkTheme.colors.textMuted} />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={darkTheme.typography.cardTitle}>{salon.salonName || salon.name || `Salon #${salonId}`}</Text>
                                        <Text style={darkTheme.typography.bodyMuted}>{[salon.address, salon.city].filter(Boolean).join(", ") || "Tap to view services"}</Text>
                                    </View>
                                    {isSelected && <Ionicons name="checkmark-circle" size={20} color={darkTheme.colors.accent} />}
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                )}

                {selectedSalonId && (
                    <View style={styles.servicesSection}>
                        <Text style={[darkTheme.typography.cardTitle, styles.sectionTitle]}>
                            After admin approval
                        </Text>
                        <Text style={darkTheme.typography.bodyMuted}>
                            You can select salon services only after the admin approves your request.
                        </Text>
                    </View>
                )}

                <TouchableOpacity
                    style={[styles.submitButton, { backgroundColor: darkTheme.colors.accent }]}
                    activeOpacity={0.85}
                    disabled={submitting}
                    onPress={handleSubmit}
                >
                    {submitting ? (
                        <ActivityIndicator size="small" color="#000000" />
                    ) : (
                        <Text style={[darkTheme.typography.btnText, { color: "#000000" }]}>Send Join Request</Text>
                    )}
                </TouchableOpacity>
            </ScrollView>
        </SafeAreaView>
    );
};

export default ChooseSalon;

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: {
        flexDirection: "row",
        alignItems: "center",
        gap: scale(10),
        paddingHorizontal: darkTheme.layout.paddingHorizontal,
        paddingVertical: verticalScale(12),
    },
    backButton: {
        width: scale(40),
        height: scale(40),
        borderRadius: darkTheme.layout.borderRadiusMedium,
        backgroundColor: darkTheme.colors.card,
        alignItems: "center",
        justifyContent: "center",
    },
    scrollContent: {
        paddingHorizontal: darkTheme.layout.paddingHorizontal,
        paddingBottom: verticalScale(32),
    },
    sectionLabel: { marginBottom: verticalScale(8) },
    searchBox: {
        height: darkTheme.layout.componentHeight,
        borderWidth: 1,
        borderRadius: darkTheme.layout.borderRadiusMedium,
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: scale(12),
    },
    searchInput: { flex: 1, marginLeft: scale(8), paddingVertical: 0 },
    loader: { marginVertical: verticalScale(24) },
    salonsList: { marginTop: verticalScale(12), gap: verticalScale(8) },
    salonCard: {
        borderWidth: 1,
        borderRadius: darkTheme.layout.borderRadiusLarge,
        padding: scale(12),
        flexDirection: "row",
        alignItems: "center",
    },
    salonIcon: {
        width: scale(38),
        height: scale(38),
        borderRadius: scale(19),
        backgroundColor: "rgba(255,255,255,0.04)",
        alignItems: "center",
        justifyContent: "center",
        marginRight: scale(10),
    },
    servicesSection: { marginTop: verticalScale(24), gap: verticalScale(8) },
    sectionTitle: { marginBottom: verticalScale(4) },
    serviceCard: {
        borderWidth: 1,
        borderRadius: darkTheme.layout.borderRadiusMedium,
        padding: scale(12),
        flexDirection: "row",
        alignItems: "center",
    },
    submitButton: {
        height: darkTheme.layout.buttonHeight,
        borderRadius: darkTheme.layout.borderRadiusMedium,
        alignItems: "center",
        justifyContent: "center",
        marginTop: verticalScale(20),
    },
});