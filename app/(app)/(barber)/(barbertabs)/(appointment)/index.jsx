import { Feather, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import moment from "moment";
import { useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Modal, Platform, Pressable, RefreshControl, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { scale, verticalScale } from "react-native-size-matters";

import BarberHeader from "../../../../../components/Header/BarberHeader";
import { darkTheme } from "../../../../../constants/appTheme";
import { useBarberAuth } from "../../../../../context/barber/AuthContext";
import api from "../../../../../utils/api";

const AppointmentsDashboard = () => {
  const { authenticatedUser } = useBarberAuth();
  const [dateTimeline] = useState(() => {
    const today = moment().startOf("day");
    return Array.from({ length: 14 }, (_, index) => {
      const date = today.clone().add(index, "days");
      return {
        id: date.format("YYYY-MM-DD"),
        dayName: date.format("dd"),
        dayNum: date.format("DD"),
        monthLabel: date.format("MMMM YYYY"),
        dateStr: date.format("MMM DD, dddd"),
        fullDate: date.format("YYYY-MM-DD"),
        weekIndex: Math.floor(index / 7),
      };
    });
  });
  const [currentWeek, setCurrentWeek] = useState(0);
  const [selectedDay, setSelectedDay] = useState(dateTimeline[0]);
  const [searchQuery, setSearchQuery] = useState("");
  const [appointments, setAppointments] = useState([]);
  const [bookedDatesSet, setBookedDatesSet] = useState(new Set());
  const [appointmentsLoading, setAppointmentsLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [appointmentActionLoading, setAppointmentActionLoading] = useState(false);

  // Modal Sheet Interaction States
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedAppointment, setSelectedAppointment] = useState(null);

  // Filters timeline segments by sliding window week index
  const visibleDays = useMemo(() => {
    return dateTimeline
      .filter((day) => day.weekIndex === currentWeek)
      .map((day) => ({
        ...day,
        hasAppointments: bookedDatesSet.has(day.fullDate),
      }));
  }, [currentWeek, dateTimeline, bookedDatesSet]);

  const loadAllBarberAppointmentDates = useCallback(async () => {
    const salonId = authenticatedUser?.salonId;
    const barberId = authenticatedUser?.barberId;
    if (!salonId || !barberId) return;
    try {
      const { data } = await api.post(
        "/appointments/getAllAppointmentsByBarberId",
        { salonId, barberId },
      );
      const list = Array.isArray(data?.response) ? data.response : [];
      const dates = new Set(
        list
          .map((item) =>
            item?.appointmentDate
              ? moment(item.appointmentDate).format("YYYY-MM-DD")
              : null,
          )
          .filter(Boolean),
      );
      setBookedDatesSet(dates);
    } catch (_error) {
      // ignore indicator error
    }
  }, [authenticatedUser]);

  const loadAppointments = useCallback(async (isRefresh = false) => {
    const salonId = authenticatedUser?.salonId;
    const barberId = authenticatedUser?.barberId;
    if (!salonId || !barberId || !selectedDay?.fullDate) {
      setAppointments([]);
      return;
    }

    if (isRefresh) {
      setRefreshing(true);
    } else {
      setAppointmentsLoading(true);
    }
    try {
      const { data } = await api.post(
        "/appointments/getAppointmentListByBarberIdAppointmentDate",
        { salonId, barberId, appointmentDate: selectedDay.fullDate },
      );
      const appointmentGroups = Array.isArray(data?.response) ? data.response : [];
      const appointmentItems = appointmentGroups.flatMap((group) => group?.appointments || []);
      setAppointments(appointmentItems.map((appointment) => {
        const services = appointment.services || [];
        const price = services.reduce((total, service) => total + Number(service.servicePrice || 0), 0);
        return {
          ...appointment,
          id: appointment._id,
          clientName: appointment.customerName || "Customer",
          email: appointment.customerEmail || "",
          stylist: authenticatedUser.name || "Assigned barber",
          timeSlot: appointment.timeSlots || [appointment.startTime, appointment.endTime].filter(Boolean).join(" - "),
          service: services.map((service) => service.serviceName).filter(Boolean).join(", ") || "Service",
          price: `₹ ${price}`,
          phone: [appointment.countryCode, appointment.mobileNumber].filter(Boolean).join(" "),
        };
      }));
    } catch (error) {
      const message = String(error?.response?.data?.message || "").toLowerCase();
      const isNotFound =
        error?.response?.status === 404 ||
        error?.response?.status === 400 ||
        message.includes("no appointment");
      if (!isNotFound) {
        console.log("Failed to fetch barber appointments:", error?.response?.data || error.message);
      }
      setAppointments([]);
    } finally {
      setAppointmentsLoading(false);
      setRefreshing(false);
    }
  }, [authenticatedUser, selectedDay?.fullDate]);

  useFocusEffect(
    useCallback(() => {
      loadAppointments(false);
      loadAllBarberAppointmentDates();
    }, [loadAppointments, loadAllBarberAppointmentDates]),
  );

  // Interactive Chevron State Shifter Actions
  const handleNextWeek = () => {
    if (currentWeek < 1) {
      setCurrentWeek(prev => prev + 1);
      const nextWeekMatch = dateTimeline.find(day => day.weekIndex === currentWeek + 1);
      if (nextWeekMatch) setSelectedDay(nextWeekMatch);
    }
  };

  const handlePrevWeek = () => {
    if (currentWeek > 0) {
      setCurrentWeek(prev => prev - 1);
      const prevWeekMatch = dateTimeline.find(day => day.weekIndex === currentWeek - 1);
      if (prevWeekMatch) setSelectedDay(prevWeekMatch);
    }
  };

  const currentAppointments = appointments.filter((item) =>
    [item.stylist, item.clientName, item.service]
      .some((value) => value?.toLowerCase().includes(searchQuery.toLowerCase())),
  );

  const handleCardPress = (appointment) => {
    setSelectedAppointment(appointment);
    setModalVisible(true);
  };

  const handleServeAction = async () => {
    if (!selectedAppointment?._id || appointmentActionLoading) return;
    setAppointmentActionLoading(true);
    try {
      await api.post("/appointments/barberServedAppointment", {
        salonId: authenticatedUser?.salonId,
        barberId: authenticatedUser?.barberId,
        _id: selectedAppointment._id,
        appointmentDate: selectedDay.fullDate,
      });
      setModalVisible(false);
      setSelectedAppointment(null);
      await loadAppointments();
    } catch (error) {
      Alert.alert("Could not mark appointment served", error?.response?.data?.message || "Please try again.");
    } finally {
      setAppointmentActionLoading(false);
    }
  };

  const handleCancelAction = () => {
    if (!selectedAppointment?._id || appointmentActionLoading) return;
    Alert.alert("Cancel appointment?", "This will cancel the selected appointment.", [
      { text: "Keep appointment", style: "cancel" },
      {
        text: "Cancel appointment",
        style: "destructive",
        onPress: async () => {
          setAppointmentActionLoading(true);
          try {
            await api.post("/appointments/barberCancelAppointment", {
              salonId: authenticatedUser?.salonId,
              barberId: authenticatedUser?.barberId,
              idsToCancel: [selectedAppointment._id],
              appointmentDate: selectedDay.fullDate,
              subject: "Appointment cancelled",
              body: "Your appointment has been cancelled by the barber.",
            });
            setModalVisible(false);
            setSelectedAppointment(null);
            await loadAppointments();
          } catch (error) {
            Alert.alert("Could not cancel appointment", error?.response?.data?.message || "Please try again.");
          } finally {
            setAppointmentActionLoading(false);
          }
        },
      },
    ]);
  };

  const renderAppointmentCard = ({ item }) => (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={() => handleCardPress(item)}
      style={[
        styles.premiumLuxuryCard,
        {
          backgroundColor: darkTheme.colors.card,
          borderColor: darkTheme.colors.border,
          borderRadius: scale(14),
        },
      ]}
    >
      {/* Upper Segment: Asymmetrical Profile Grid Layout */}
      <View style={styles.cardHeaderRow}>
        <View style={styles.headerLeftSubgroup}>
          <View style={[styles.avatarBoxContainer, { backgroundColor: "rgba(255,255,255,0.03)", borderColor: "rgba(255,255,255,0.05)" }]}>
            <Feather name="user" size={scale(15)} color={darkTheme.colors.accent} />
          </View>
          <View style={styles.clientMetaBlock}>
            <Text style={[darkTheme.typography.cardTitle, styles.clientNameText]}>
              {item.clientName}
            </Text>
            <Text style={[darkTheme.typography.bodyMuted, styles.emailText]}>
              {item.email}
            </Text>
          </View>
        </View>

        <View style={styles.headerRightSubgroup}>
          <View style={[styles.stylistPillBadge, { backgroundColor: "rgba(255,255,255,0.04)" }]}>
            <Text style={[darkTheme.typography.bodyMain, styles.stylistText, { color: darkTheme.colors.textMain }]}>
              {item.stylist}
            </Text>
          </View>
          <View style={styles.timeScheduleRow}>
            <Ionicons name="time-outline" size={scale(11)} color={darkTheme.colors.textMuted} style={{ marginRight: scale(4) }} />
            <Text style={[darkTheme.typography.bodyMuted, styles.timeText]}>
              {item.timeSlot}
            </Text>
          </View>
        </View>
      </View>

      <View style={[styles.fineDividerLine, { backgroundColor: "rgba(255,255,255,0.05)" }]} />

      {/* Middle Segment: High-End Accounting Breakdown Box */}
      <View style={styles.pricingSection}>
        <View style={styles.pricingRow}>
          <Text style={[darkTheme.typography.bodyMuted, styles.priceLabel]}>{item.service}</Text>
          <Text style={[darkTheme.typography.bodyMain, styles.priceValue]}>{item.price}</Text>
        </View>
        <View style={styles.pricingRow}>
          <Text style={[darkTheme.typography.bodyMain, styles.totalLabel]}>Total Balance</Text>
          <Text style={[darkTheme.typography.bodyMain, styles.totalValue, { color: darkTheme.colors.accent }]}>
            {item.price}
          </Text>
        </View>
      </View>

      <View style={[styles.fineDividerLine, { backgroundColor: "rgba(255,255,255,0.05)" }]} />

      {/* Footer Segment: Direct Action Access Call String */}
      <View style={styles.cardFooterRow}>
        <View style={[styles.phoneActionButtonRow, { backgroundColor: "rgba(255, 149, 0, 0.04)", borderRadius: scale(8) }]}>
          <Ionicons name="call-outline" size={scale(11)} color={darkTheme.colors.accent} style={{ marginRight: scale(6) }} />
          <Text style={[darkTheme.typography.bodyMuted, styles.footerText]}>
            Contact Client: <Text style={[styles.phoneLink, { color: darkTheme.colors.accent }]}>{item.phone}</Text>
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView
      edges={["top", "right", "left"]}
      style={[styles.container, { backgroundColor: darkTheme.colors.background }]}
    >
      <BarberHeader title="Appointment List" subTitle="Live appointment schedule manager" showBack={false} />

      {/* Dynamic Scrolling Calendar Header Module */}
      <View style={styles.calendarContainer}>
        <View style={styles.calendarHeaderRow}>
          <Text style={[darkTheme.typography.headerTitle, styles.monthTitleText]}>
            {selectedDay.monthLabel}
          </Text>
          <View style={styles.monthToggleChevrons}>
            <TouchableOpacity
              onPress={handlePrevWeek}
              disabled={currentWeek === 0}
              style={[styles.chevronButton, currentWeek === 0 && { opacity: 0.2 }]}
            >
              <Ionicons name="chevron-back" size={scale(13)} color="#FFFFFF" />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleNextWeek}
              disabled={currentWeek === 1}
              style={[styles.chevronButton, currentWeek === 1 && { opacity: 0.2 }]}
            >
              <Ionicons name="chevron-forward" size={scale(13)} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Dynamic Days Array Container Map */}
        <View style={styles.daysHorizontalRow}>
          {visibleDays.map((day) => {
            const isSelected = selectedDay.id === day.id;
            return (
              <TouchableOpacity
                key={day.id}
                activeOpacity={0.8}
                onPress={() => setSelectedDay(day)}
                style={styles.daySelectionNode}
              >
                <Text style={[darkTheme.typography.bodyMuted, styles.dayLabelName]}>
                  {day.dayName}
                </Text>
                <View
                  style={[
                    styles.dayNumberCircle,
                    {
                      borderColor: isSelected ? darkTheme.colors.accent : "transparent",
                      borderWidth: isSelected ? 1 : 0,
                      backgroundColor: isSelected ? "rgba(255, 149, 0, 0.05)" : "transparent",
                    },
                  ]}
                >
                  <Text style={[darkTheme.typography.bodyMain, styles.dayNumberText, isSelected && { fontWeight: "700" }]}>
                    {day.dayNum}
                  </Text>
                  {day.hasAppointments && (
                    <View style={[styles.activeIndicatorDot, { backgroundColor: darkTheme.colors.accent }]} />
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Interactive Sub-Header Search Row Area */}
      <View style={styles.searchTimelineSection}>
        <View style={[styles.premiumSearchBox, { backgroundColor: darkTheme.colors.card, borderColor: darkTheme.colors.border }]}>
          <Ionicons name="search-outline" size={scale(13)} color={darkTheme.colors.textMuted} style={styles.searchIcon} />
          <TextInput
            placeholder="Search barber, client, or service profile..."
            placeholderTextColor={darkTheme.colors.textMuted}
            value={searchQuery}
            onChangeText={setSearchQuery}
            style={[darkTheme.typography.bodyMain, styles.searchFieldInput]}
            autoCapitalize="none"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery("")}>
              <Ionicons name="close-circle" size={scale(14)} color={darkTheme.colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        <Text style={[darkTheme.typography.bodyMain, styles.selectedTimelineLabel]}>
          {selectedDay.dateStr}
        </Text>
      </View>

      {/* Main Core FlatList Execution Frame */}
      <FlatList
        data={currentAppointments}
        keyExtractor={(item) => item.id}
        renderItem={renderAppointmentCard}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              loadAppointments(true);
              loadAllBarberAppointmentDates();
            }}
            tintColor={darkTheme.colors.accent}
            colors={[darkTheme.colors.accent]}
          />
        }
        maxToRenderPerBatch={10}
        windowSize={5}
        initialNumToRender={10}
        removeClippedSubviews={Platform.OS === "android"}
        ListEmptyComponent={
          appointmentsLoading ? (
            <ActivityIndicator color={darkTheme.colors.accent} style={{ marginTop: verticalScale(40) }} />
          ) : (
            <View style={styles.luxuryEmptyStateBox}>
              <View style={styles.glassCircleWrapper}>
                <MaterialCommunityIcons name="calendar-blank-outline" size={scale(24)} color="rgba(255,255,255,0.15)" />
                <View style={[styles.miniStatusOrbitDot, { backgroundColor: darkTheme.colors.accent }]} />
              </View>
              <Text style={[darkTheme.typography.cardTitle, styles.luxuryEmptyTitle]}>
                No Bookings Scheduled
              </Text>
              <Text style={[darkTheme.typography.bodyMuted, styles.luxuryEmptySubtitle]}>
                No appointments are scheduled for this date.
              </Text>
            </View>
          )
        }
      />

      {/* Premium Luxury Bottom Action Sheet Modal */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={() => setModalVisible(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setModalVisible(false)}
        >
          <Pressable
            style={[styles.modalContentPane, { backgroundColor: darkTheme.colors.card, borderColor: darkTheme.colors.border }]}
            pointerEvents="box-none"
          >
            {/* Context Drag Indicator Handle */}
            <View style={styles.modalDragHandle} />

            {selectedAppointment && (
              <View style={styles.modalBodyWrapper}>
                {/* Header Context Data */}
                <View style={styles.modalHeaderRow}>
                  <View style={styles.modalHeaderTitleBlock}>
                    <Text style={[darkTheme.typography.headerTitle, styles.modalClientTitle]}>
                      {selectedAppointment.clientName}
                    </Text>
                    <Text style={[darkTheme.typography.bodyMuted, styles.modalSubtitle]}>
                      {selectedAppointment.email} • {selectedAppointment.phone}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.modalCloseIconCircle}
                    onPress={() => setModalVisible(false)}
                  >
                    <Ionicons name="close" size={scale(16)} color={darkTheme.colors.textMuted} />
                  </TouchableOpacity>
                </View>

                {/* Structured Overview Meta Matrix Grid */}
                <View style={[styles.metaGridMatrix, { backgroundColor: "rgba(255,255,255,0.02)", borderColor: "rgba(255,255,255,0.04)" }]}>
                  <View style={styles.matrixRow}>
                    <View style={styles.matrixColumn}>
                      <Text style={[darkTheme.typography.bodyMuted, styles.matrixLabel]}>SERVICE</Text>
                      <Text style={[darkTheme.typography.bodyMain, styles.matrixValue]}>{selectedAppointment.service}</Text>
                    </View>
                    <View style={styles.matrixColumn}>
                      <Text style={[darkTheme.typography.bodyMuted, styles.matrixLabel]}>ASSIGNED STYLIST</Text>
                      <Text style={[darkTheme.typography.bodyMain, styles.matrixValue]}>{selectedAppointment.stylist}</Text>
                    </View>
                  </View>

                  <View style={[styles.fineDividerLine, { marginVertical: verticalScale(8), backgroundColor: "rgba(255,255,255,0.03)" }]} />

                  <View style={styles.matrixRow}>
                    <View style={styles.matrixColumn}>
                      <Text style={[darkTheme.typography.bodyMuted, styles.matrixLabel]}>SCHEDULED TIME</Text>
                      <View style={{ flexDirection: "row", alignItems: "center", marginTop: verticalScale(2) }}>
                        <Ionicons name="time-outline" size={scale(12)} color={darkTheme.colors.accent} style={{ marginRight: scale(4) }} />
                        <Text style={[darkTheme.typography.bodyMain, styles.matrixValue, { marginTop: 0 }]}>{selectedAppointment.timeSlot}</Text>
                      </View>
                    </View>
                    <View style={styles.matrixColumn}>
                      <Text style={[darkTheme.typography.bodyMuted, styles.matrixLabel]}>AMOUNT DUE</Text>
                      <Text style={[darkTheme.typography.bodyMain, styles.matrixValue, { color: darkTheme.colors.accent, fontWeight: "700" }]}>{selectedAppointment.price}</Text>
                    </View>
                  </View>
                </View>

                {/* Micro Action Button Infrastructure Group */}
                <View style={styles.modalActionGroupRow}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={handleCancelAction}
                    style={[styles.actionBtnBase, styles.cancelActionButton]}
                  >
                    <MaterialCommunityIcons name="calendar-remove" size={scale(15)} color="#FF3B30" style={{ marginRight: scale(6) }} />
                    <Text style={styles.cancelBtnText}>Cancel Booking</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={handleServeAction}
                    style={[styles.actionBtnBase, styles.serveActionButton, { backgroundColor: darkTheme.colors.accent }]}
                  >
                    <Ionicons name="checkmark-circle-outline" size={scale(15)} color="#FFFFFF" style={{ marginRight: scale(6) }} />
                    <Text style={styles.serveBtnText}>Serve Client</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
};

export default AppointmentsDashboard;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  calendarContainer: {
    paddingHorizontal: darkTheme.layout.paddingHorizontal,
    marginBottom: verticalScale(16),
  },
  calendarHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: verticalScale(14),
  },
  monthTitleText: {
    fontSize: scale(14),
    fontWeight: "700",
    letterSpacing: -0.1,
  },
  monthToggleChevrons: {
    flexDirection: "row",
    gap: scale(6),
  },
  chevronButton: {
    width: scale(26),
    height: scale(26),
    borderRadius: scale(13),
    backgroundColor: "rgba(255,255,255,0.04)",
    justifyContent: "center",
    alignItems: "center",
  },
  daysHorizontalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
  },
  daySelectionNode: {
    alignItems: "center",
    flex: 1,
  },
  dayLabelName: {
    fontSize: scale(11),
    marginBottom: verticalScale(6),
    opacity: 0.35,
  },
  dayNumberCircle: {
    width: scale(34),
    height: scale(34),
    borderRadius: scale(17),
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  dayNumberText: {
    fontSize: scale(12),
  },
  activeIndicatorDot: {
    width: scale(3),
    height: scale(3),
    borderRadius: scale(1.5),
    position: "absolute",
    bottom: scale(4),
  },
  searchTimelineSection: {
    paddingHorizontal: darkTheme.layout.paddingHorizontal,
    marginBottom: verticalScale(14),
    gap: verticalScale(12),
  },
  selectedTimelineLabel: {
    fontSize: scale(13),
    fontWeight: "700",
    letterSpacing: -0.1,
    opacity: 0.9,
  },
  premiumSearchBox: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: scale(10),
    paddingHorizontal: scale(12),
    height: scale(38),
    width: "100%",
  },
  searchIcon: {
    marginRight: scale(8),
  },
  searchFieldInput: {
    flex: 1,
    fontSize: scale(12),
    padding: 0,
    color: "#FFFFFF",
  },
  listContent: {
    paddingHorizontal: darkTheme.layout.paddingHorizontal,
    paddingBottom: verticalScale(32),
    gap: verticalScale(12),
  },
  premiumLuxuryCard: {
    borderWidth: 1,
    padding: scale(16),
  },
  cardHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  headerLeftSubgroup: {
    flexDirection: "row",
    gap: scale(12),
    flex: 1,
  },
  avatarBoxContainer: {
    width: scale(36),
    height: scale(36),
    borderRadius: scale(10),
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  clientMetaBlock: {
    flex: 1,
    justifyContent: "center",
  },
  clientNameText: {
    fontSize: scale(13),
    fontWeight: "700",
    letterSpacing: -0.1,
  },
  emailText: {
    fontSize: scale(11),
    marginTop: verticalScale(2),
    opacity: 0.5,
  },
  headerRightSubgroup: {
    alignItems: "flex-end",
    gap: verticalScale(4),
  },
  stylistPillBadge: {
    paddingHorizontal: scale(8),
    paddingVertical: verticalScale(3),
    borderRadius: scale(6),
  },
  stylistText: {
    fontSize: scale(11),
    fontWeight: "600",
  },
  timeScheduleRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: verticalScale(2),
  },
  timeText: {
    fontSize: scale(11),
  },
  fineDividerLine: {
    height: 1,
    width: "100%",
    marginVertical: verticalScale(12),
  },
  pricingSection: {
    gap: verticalScale(6),
  },
  pricingRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  priceLabel: {
    fontSize: scale(12),
    opacity: 0.6,
  },
  priceValue: {
    fontSize: scale(12),
    fontWeight: "600",
  },
  totalLabel: {
    fontSize: scale(12),
    fontWeight: "600",
  },
  totalValue: {
    fontSize: scale(14),
    fontWeight: "700",
  },
  cardFooterRow: {
    width: "100%",
  },
  phoneActionButtonRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: verticalScale(6),
    paddingHorizontal: scale(10),
    alignSelf: "flex-start",
  },
  footerText: {
    fontSize: scale(11),
  },
  phoneLink: {
    fontWeight: "600",
  },
  luxuryEmptyStateBox: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: verticalScale(48),
    paddingHorizontal: scale(32),
    marginTop: verticalScale(16),
  },
  glassCircleWrapper: {
    width: scale(52),
    height: scale(52),
    borderRadius: scale(26),
    backgroundColor: "rgba(255,255,255,0.02)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: verticalScale(14),
    position: "relative",
  },
  miniStatusOrbitDot: {
    width: scale(6),
    height: scale(6),
    borderRadius: scale(3),
    position: "absolute",
    right: scale(14),
    top: scale(12),
  },
  luxuryEmptyTitle: {
    fontSize: scale(14),
    fontWeight: "700",
    letterSpacing: -0.1,
    marginBottom: verticalScale(6),
    textAlign: "center",
  },
  luxuryEmptySubtitle: {
    fontSize: scale(11),
    textAlign: "center",
    lineHeight: scale(16),
    opacity: 0.35,
    paddingHorizontal: scale(12),
  },

  // Bottom Modal Component Matrix Layout Style Definitions
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "flex-end",
  },
  modalContentPane: {
    borderTopLeftRadius: scale(20),
    borderTopRightRadius: scale(20),
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingBottom: Platform.OS === "ios" ? verticalScale(34) : verticalScale(24),
  },
  modalDragHandle: {
    width: scale(36),
    height: verticalScale(4),
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: scale(2),
    alignSelf: "center",
    marginTop: verticalScale(10),
  },
  modalBodyWrapper: {
    paddingHorizontal: scale(20),
    paddingTop: verticalScale(16),
  },
  modalHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: verticalScale(18),
  },
  modalHeaderTitleBlock: {
    flex: 1,
    paddingRight: scale(12),
  },
  modalClientTitle: {
    fontSize: scale(16),
    fontWeight: "700",
    color: "#FFFFFF",
  },
  modalSubtitle: {
    fontSize: scale(11),
    marginTop: verticalScale(2),
    opacity: 0.5,
  },
  modalCloseIconCircle: {
    width: scale(26),
    height: scale(26),
    borderRadius: scale(13),
    backgroundColor: "rgba(255,255,255,0.04)",
    justifyContent: "center",
    alignItems: "center",
  },
  metaGridMatrix: {
    borderWidth: 1,
    borderRadius: scale(12),
    padding: scale(14),
    marginBottom: verticalScale(20),
  },
  matrixRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  matrixColumn: {
    flex: 1,
  },
  matrixLabel: {
    fontSize: scale(9),
    fontWeight: "600",
    letterSpacing: 0.5,
    opacity: 0.4,
  },
  matrixValue: {
    fontSize: scale(12),
    fontWeight: "600",
    marginTop: verticalScale(4),
    color: "#FFFFFF",
  },
  modalActionGroupRow: {
    flexDirection: "row",
    gap: scale(12),
  },
  actionBtnBase: {
    flex: 1,
    height: scale(40),
    borderRadius: scale(10),
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  cancelActionButton: {
    backgroundColor: "rgba(255, 59, 48, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(255, 59, 48, 0.15)",
  },
  cancelBtnText: {
    color: "#FF3B30",
    fontSize: scale(12),
    fontWeight: "600",
  },
  serveActionButton: {
    shadowColor: darkTheme.colors.accent,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  serveBtnText: {
    color: "#FFFFFF",
    fontSize: scale(12),
    fontWeight: "700",
  },
});