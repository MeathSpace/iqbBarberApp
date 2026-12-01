import { Feather, Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import moment from "moment";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { BarChart, LineChart } from "react-native-gifted-charts";
import { SafeAreaView } from "react-native-safe-area-context";
import { scale, verticalScale } from "react-native-size-matters";
import { Toast } from "toastify-react-native";

import Header from "../../../../components/Header/Header";
import RangeCalendarModal from "../../../../components/RangeCalender";
import { darkTheme } from "../../../../constants/appTheme";
import { useAdminAuth } from "../../../../context/admin/AuthContext";
import api from "../../../../utils/api";
import { useLocalSearchParams } from "expo-router";

const TIME_FILTERS = ["Daily", "Weekly", "Monthly"];

const REPORT_TYPES = [
  { label: "Appt Served", value: "appointmentServed" },
  { label: "Appt Cancelled", value: "appointmentCancelled" },
  { label: "Appt Performance", value: "appointmentPerformance" },
  { label: "Appt Hours", value: "appointmentWorkingHours" },
  { label: "Queue Served", value: "queueServed" },
  { label: "Queue Cancelled", value: "queueCancelled" },
  { label: "Queue Performance", value: "queuePerformance" },
  { label: "Queue Hours", value: "queueWorkingHours" },
  { label: "Online Presence", value: "onlinePresence" },
];

const ChartsDetailScreen = () => {
  const params = useLocalSearchParams();
  const { authenticatedUser } = useAdminAuth();
  const salonId = authenticatedUser?.salonId;

  const [activeTimeFilter, setActiveTimeFilter] = useState("Monthly");
  const [chartType, setChartType] = useState("bar");
  const [calendarVisible, setCalendarVisible] = useState(false);
  const [loading, setLoading] = useState(false);

  // Report type selector
  const [activeReportType, setActiveReportType] = useState(
    params?.reportType || "appointmentServed",
  );

  useEffect(() => {
    if (params?.reportType) {
      setActiveReportType(params.reportType);
    }
  }, [params?.reportType]);

  // Date range state
  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);

  // API response data
  const [chartData, setChartData] = useState([]);

  const fetchChartReport = useCallback(async () => {
    if (!salonId) return;

    try {
      setLoading(true);

      const payload = {
        salonId,
        barberId: [],
        reportValue: activeTimeFilter.toLowerCase(),
        reportType: activeReportType,
      };

      // If custom date range is set, include it
      if (startDate && endDate) {
        payload.startDate = moment(startDate).format("DD-MM-YYYY");
        payload.endDate = moment(endDate).format("DD-MM-YYYY");
      }

      const { data } = await api.post(
        "/reports/getSalonChartReport",
        payload,
      );

      const responseData = Array.isArray(data?.response)
        ? data.response
        : [];

      setChartData(responseData);
    } catch (error) {
      console.log(
        "[getSalonChartReport] error:",
        JSON.stringify(error?.response?.data || error?.message),
      );
      Toast.error(
        error?.response?.data?.message || "Failed to load chart report",
      );
      setChartData([]);
    } finally {
      setLoading(false);
    }
  }, [salonId, activeTimeFilter, activeReportType, startDate, endDate]);

  useEffect(() => {
    fetchChartReport();
  }, [fetchChartReport]);

  // Transform API response into bar chart data
  const barData = useMemo(() => {
    if (!chartData.length) return [];

    return chartData.map((item) => {
      const val = Number(item.yaxis) || 0;
      const label = String(item.xaxis || "");
      // Truncate long labels for readability
      const shortLabel =
        label.length > 8 ? label.substring(0, 8) + "…" : label;

      return {
        value: val,
        label: shortLabel,
        frontColor: item.fill || darkTheme.colors.accent,
        topLabelComponent: () => (
          <Text style={styles.chartTopValueText}>
            {val >= 1000 ? `${(val / 1000).toFixed(1)}K` : String(val)}
          </Text>
        ),
      };
    });
  }, [chartData]);

  // Transform API response into line chart data
  const lineData = useMemo(() => {
    if (!chartData.length) return [];

    return chartData.map((item) => {
      const val = Number(item.yaxis) || 0;
      const label = String(item.xaxis || "");
      const shortLabel =
        label.length > 8 ? label.substring(0, 8) + "…" : label;

      return {
        value: val,
        label: shortLabel,
        dataPointText:
          val >= 1000 ? `${(val / 1000).toFixed(1)}k` : String(val),
      };
    });
  }, [chartData]);

  // Legend data from API response (each barber gets unique color)
  const legendData = useMemo(() => {
    if (!chartData.length) return [];

    return chartData
      .filter((item) => item.xaxis && item.fill)
      .map((item) => ({
        name: String(item.xaxis),
        color: item.fill || darkTheme.colors.accent,
      }));
  }, [chartData]);

  // Compute max value for Y axis
  const maxValue = useMemo(() => {
    if (!chartData.length) return 10;
    const max = Math.max(...chartData.map((d) => Number(d.yaxis) || 0));
    return max <= 0 ? 10 : Math.ceil(max * 1.2);
  }, [chartData]);

  // Y-axis label generation
  const yAxisLabels = useMemo(() => {
    const sections = 4;
    return Array.from({ length: sections + 1 }, (_, i) => {
      const val = Math.round((maxValue / sections) * (sections - i));
      if (val >= 1000) return `${(val / 1000).toFixed(1)}K`;
      return String(val);
    });
  }, [maxValue]);

  const chartCommonConfig = {
    noOfSections: 4,
    maxValue,
    initialSpacing: scale(12),
    isAnimated: true,
    animationDuration: 400,
    yAxisThickness: 0,
    xAxisThickness: 1,
    xAxisColor: "rgba(255,255,255,0.1)",
    rulesType: "dashed",
    rulesColor: "rgba(255,255,255,0.05)",
    xAxisLabelTextStyle: styles.xAxisLabelStyle,
    hideRules: false,
    hideYAxisText: true,
    width: scale(Math.max(barData.length, 1) * 56 + 32),
  };

  const activeReportLabel =
    REPORT_TYPES.find((r) => r.value === activeReportType)?.label ||
    "Report";

  return (
    <SafeAreaView
      edges={["top", "right", "left"]}
      style={[
        styles.container,
        { backgroundColor: darkTheme.colors.background },
      ]}
    >
      <Header
        title="Performance Dashboard"
        subTitle={activeReportLabel}
        showBack={true}
      />

      {/* Top Bar Filter */}
      <View style={styles.premiumMinimalistStatusBar}>
        <TouchableOpacity
          style={[
            styles.dateTextPillBadge,
            {
              backgroundColor: darkTheme.colors.card,
              borderColor: darkTheme.colors.border,
            },
          ]}
          activeOpacity={0.7}
          onPress={() => setCalendarVisible(true)}
        >
          <Feather
            name="calendar"
            size={scale(12)}
            color={darkTheme.colors.accent}
            style={{ marginRight: scale(6) }}
          />
          <Text
            style={[
              darkTheme.typography.bodyMain,
              styles.statusBarDateText,
              { color: darkTheme.colors.textMain },
            ]}
          >
            {startDate && endDate
              ? `${moment(startDate).format("DD/MM/YY")} — ${moment(endDate).format("DD/MM/YY")}`
              : "Date Range"}
          </Text>
          {startDate && endDate ? (
            <TouchableOpacity
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              onPress={(e) => {
                e.stopPropagation();
                setStartDate(null);
                setEndDate(null);
              }}
              style={{ marginLeft: scale(6) }}
            >
              <Ionicons
                name="close-circle"
                size={scale(13)}
                color={darkTheme.colors.textMuted}
              />
            </TouchableOpacity>
          ) : (
            <Ionicons
              name="chevron-down"
              size={scale(11)}
              color={darkTheme.colors.textMuted}
              style={{ marginLeft: scale(4) }}
            />
          )}
        </TouchableOpacity>

        <View style={styles.rightActionToolsSubgroup}>
          <TouchableOpacity
            style={[
              styles.minimalistSquareTool,
              { borderColor: darkTheme.colors.border },
              chartType === "line" && {
                backgroundColor: "rgba(255, 149, 0, 0.12)",
                borderColor: darkTheme.colors.accent,
              },
            ]}
            activeOpacity={0.7}
            onPress={() => setChartType(chartType === "bar" ? "line" : "bar")}
          >
            <MaterialCommunityIcons
              name={chartType === "bar" ? "chart-line" : "chart-bar"}
              size={scale(14)}
              color={
                chartType === "line"
                  ? darkTheme.colors.accent
                  : darkTheme.colors.textMain
              }
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.minimalistSquareTool,
              { borderColor: darkTheme.colors.border },
            ]}
            activeOpacity={0.7}
            onPress={fetchChartReport}
          >
            <Ionicons
              name="refresh"
              size={scale(13)}
              color={darkTheme.colors.textMain}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Content Body */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContainer}
      >
        {/* Report Type Selector */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.reportTypeSelectorRow}
        >
          {REPORT_TYPES.map((rt) => {
            const isActive = activeReportType === rt.value;
            return (
              <TouchableOpacity
                key={rt.value}
                activeOpacity={0.8}
                onPress={() => setActiveReportType(rt.value)}
                style={[
                  styles.reportTypePill,
                  {
                    backgroundColor: isActive
                      ? "rgba(255, 149, 0, 0.12)"
                      : darkTheme.colors.card,
                    borderColor: isActive
                      ? darkTheme.colors.accent
                      : darkTheme.colors.border,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.reportTypePillText,
                    {
                      color: isActive
                        ? darkTheme.colors.accent
                        : darkTheme.colors.textMuted,
                    },
                  ]}
                >
                  {rt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View
          style={[
            styles.chartContainerCard,
            {
              backgroundColor: darkTheme.colors.card,
              borderColor: darkTheme.colors.border,
            },
          ]}
        >
          {/* Time filter: Daily / Weekly / Monthly */}
          <View
            style={[
              styles.segmentedPillTrack,
              { backgroundColor: "rgba(255,255,255,0.02)" },
            ]}
          >
            {TIME_FILTERS.map((filter) => {
              const isSelected = activeTimeFilter === filter;
              return (
                <TouchableOpacity
                  key={filter}
                  onPress={() => setActiveTimeFilter(filter)}
                  style={[
                    styles.segmentTabNode,
                    isSelected && {
                      backgroundColor: "rgba(255, 149, 0, 0.1)",
                    },
                  ]}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.segmentNodeText,
                      {
                        color: isSelected
                          ? darkTheme.colors.accent
                          : darkTheme.colors.textMuted,
                        fontWeight: isSelected ? "700" : "500",
                      },
                    ]}
                  >
                    {filter}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator
                color={darkTheme.colors.accent}
                size="large"
              />
              <Text
                style={[
                  styles.loadingText,
                  { color: darkTheme.colors.textMuted },
                ]}
              >
                Loading report…
              </Text>
            </View>
          ) : barData.length === 0 ? (
            <View style={styles.emptyContainer}>
              <MaterialCommunityIcons
                name="chart-box-outline"
                size={scale(32)}
                color={darkTheme.colors.textMuted}
              />
              <Text
                style={[
                  styles.emptyText,
                  { color: darkTheme.colors.textMuted },
                ]}
              >
                No data available for this report
              </Text>
            </View>
          ) : (
            <View style={styles.chartMasterLayoutFrame}>
              <View style={styles.fixedYAxisLayoutColumn}>
                {yAxisLabels.map((yLabel, yIdx) => (
                  <Text key={yIdx} style={styles.fixedYAxisTextLabel}>
                    {yLabel}
                  </Text>
                ))}
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chartHorizontalScrollContainer}
              >
                {chartType === "bar" ? (
                  <BarChart
                    {...chartCommonConfig}
                    data={barData}
                    barWidth={scale(24)}
                    spacing={scale(16)}
                    roundedTop
                  />
                ) : (
                  <LineChart
                    {...chartCommonConfig}
                    data={lineData}
                    color={darkTheme.colors.accent}
                    thickness={3}
                    textFontSize={scale(9)}
                    textColor="#FFFFFF"
                    dataPointsColor="#FFFFFF"
                    dataPointsRadius={4}
                  />
                )}
              </ScrollView>
            </View>
          )}

          {/* Legends */}
          {legendData.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.legendsHorizontalScrollTrack}
            >
              {legendData.map((legend, index) => (
                <View
                  key={index}
                  style={[
                    styles.legendPillItemNode,
                    {
                      backgroundColor: "rgba(255,255,255,0.03)",
                      borderColor: darkTheme.colors.border,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.legendStatusColorDot,
                      { backgroundColor: legend.color },
                    ]}
                  />
                  <Text
                    style={[
                      darkTheme.typography.bodyMuted,
                      styles.legendLabelNodeText,
                      { color: darkTheme.colors.textMain },
                    ]}
                  >
                    {legend.name}
                  </Text>
                </View>
              ))}
            </ScrollView>
          )}
        </View>

        <Text
          style={[
            darkTheme.typography.cardTitle,
            styles.sectionTitleOverviewText,
          ]}
        >
          Analytics Overview
        </Text>
        <Text
          style={[
            darkTheme.typography.bodyMuted,
            styles.sectionSubtitleOverviewText,
          ]}
        >
          Track performance insights across your salon
        </Text>

        <View style={styles.asymmetricBalancedGridRow}>
          {[
            {
              id: "a1",
              title: "Appointments Served",
              desc: "General analytics overview of customer check-ins.",
              icon: "chart-box-outline",
              reportType: "appointmentServed",
            },
            {
              id: "a2",
              title: "Queue Served",
              desc: "Insight summary tracking real-time queue performance.",
              icon: "account-group-outline",
              reportType: "queueServed",
            },
          ].map((item) => (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.88}
              onPress={() => setActiveReportType(item.reportType)}
              style={[
                styles.gridBalancedMetricBox,
                {
                  backgroundColor: darkTheme.colors.card,
                  borderColor:
                    activeReportType === item.reportType
                      ? darkTheme.colors.accent
                      : darkTheme.colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.gridBoxIconMask,
                  { backgroundColor: "rgba(255, 149, 0, 0.06)" },
                ]}
              >
                <MaterialCommunityIcons
                  name={item.icon}
                  size={scale(16)}
                  color={darkTheme.colors.accent}
                />
              </View>
              <Text
                style={[
                  darkTheme.typography.cardTitle,
                  styles.gridItemTitleText,
                  { color: darkTheme.colors.textMain },
                ]}
              >
                {item.title}
              </Text>
              <Text
                style={[
                  darkTheme.typography.bodyMuted,
                  styles.gridItemDescText,
                  { color: darkTheme.colors.textMuted },
                ]}
              >
                {item.desc}
              </Text>
              <View style={styles.topCornerArrowLink}>
                <Ionicons
                  name="arrow-forward-sharp"
                  size={scale(11)}
                  color={darkTheme.colors.accent}
                />
              </View>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      {/* Range Calendar Modal */}
      <RangeCalendarModal
        visible={calendarVisible}
        onClose={() => setCalendarVisible(false)}
        startDate={startDate}
        endDate={endDate}
        onSelectRange={({ startDate: newStart, endDate: newEnd }) => {
          setStartDate(newStart);
          setEndDate(newEnd);
        }}
      />
    </SafeAreaView>
  );
};

export default ChartsDetailScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  premiumMinimalistStatusBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: scale(16),
    marginTop: verticalScale(8),
    marginBottom: verticalScale(10),
    width: "100%",
  },
  dateTextPillBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: scale(12),
    height: scale(32),
    borderRadius: scale(16),
    borderWidth: 1,
  },
  statusBarDateText: {
    fontSize: scale(12),
    fontWeight: "600",
  },
  rightActionToolsSubgroup: {
    flexDirection: "row",
    gap: scale(6),
  },
  minimalistSquareTool: {
    width: scale(32),
    height: scale(32),
    borderRadius: scale(8),
    borderWidth: 1,
    backgroundColor: "rgba(255,255,255,0.01)",
    justifyContent: "center",
    alignItems: "center",
  },
  scrollContainer: {
    paddingHorizontal: scale(16),
    paddingBottom: verticalScale(32),
  },
  reportTypeSelectorRow: {
    flexDirection: "row",
    gap: scale(8),
    paddingBottom: verticalScale(12),
  },
  reportTypePill: {
    paddingHorizontal: scale(12),
    height: scale(28),
    borderRadius: scale(14),
    borderWidth: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  reportTypePillText: {
    fontSize: scale(10),
    fontWeight: "600",
  },
  chartContainerCard: {
    borderWidth: 1,
    borderRadius: scale(12),
    padding: scale(14),
    marginBottom: verticalScale(24),
  },
  segmentedPillTrack: {
    flexDirection: "row",
    borderRadius: scale(8),
    padding: scale(3),
    marginBottom: verticalScale(20),
  },
  segmentTabNode: {
    flex: 1,
    height: scale(26),
    borderRadius: scale(6),
    justifyContent: "center",
    alignItems: "center",
  },
  segmentNodeText: {
    fontSize: scale(11),
  },
  loadingContainer: {
    height: verticalScale(195),
    justifyContent: "center",
    alignItems: "center",
    gap: verticalScale(12),
  },
  loadingText: {
    fontSize: scale(11),
    fontWeight: "500",
  },
  emptyContainer: {
    height: verticalScale(195),
    justifyContent: "center",
    alignItems: "center",
    gap: verticalScale(10),
  },
  emptyText: {
    fontSize: scale(11),
    fontWeight: "500",
    textAlign: "center",
  },
  chartMasterLayoutFrame: {
    width: "100%",
    flexDirection: "row",
    marginBottom: verticalScale(14),
    height: verticalScale(195),
  },
  fixedYAxisLayoutColumn: {
    width: scale(44),
    height: verticalScale(158),
    justifyContent: "space-between",
    alignItems: "flex-start",
    paddingTop: verticalScale(14),
    zIndex: 10,
  },
  fixedYAxisTextLabel: {
    color: "rgba(255,255,255,0.4)",
    fontSize: scale(9),
    fontWeight: "500",
  },
  chartHorizontalScrollContainer: {
    paddingRight: scale(24),
  },
  chartTopValueText: {
    fontSize: scale(9),
    fontWeight: "700",
    color: "#FFFFFF",
    width: scale(32),
    textAlign: "center",
    marginBottom: verticalScale(50),
  },
  xAxisLabelStyle: {
    color: "rgba(255,255,255,0.4)",
    fontSize: scale(9),
    width: scale(70),
    textAlign: "center",
    marginTop: verticalScale(6),
  },
  legendsHorizontalScrollTrack: {
    flexDirection: "row",
    gap: scale(8),
    paddingVertical: verticalScale(2),
  },
  legendPillItemNode: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: scale(10),
    height: scale(26),
    borderRadius: scale(13),
    borderWidth: 1,
  },
  legendStatusColorDot: {
    width: scale(6),
    height: scale(6),
    borderRadius: scale(3),
    marginRight: scale(6),
  },
  legendLabelNodeText: {
    fontSize: scale(11),
    fontWeight: "500",
  },
  sectionTitleOverviewText: {
    fontSize: scale(14),
    fontWeight: "700",
    letterSpacing: -0.1,
  },
  sectionSubtitleOverviewText: {
    fontSize: scale(11),
    marginTop: verticalScale(2),
    marginBottom: verticalScale(16),
    opacity: 0.5,
  },
  asymmetricBalancedGridRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    gap: scale(12),
  },
  gridBalancedMetricBox: {
    width: "48.2%",
    borderWidth: 1,
    borderRadius: scale(14),
    padding: scale(14),
    position: "relative",
    height: scale(132),
  },
  gridBoxIconMask: {
    width: scale(30),
    height: scale(30),
    borderRadius: scale(8),
    justifyContent: "center",
    alignItems: "center",
    marginBottom: verticalScale(12),
  },
  gridItemTitleText: {
    fontSize: scale(12),
    fontWeight: "700",
    lineHeight: scale(15),
    marginBottom: verticalScale(3),
  },
  gridItemDescText: {
    fontSize: scale(10),
    lineHeight: scale(13),
    opacity: 0.4,
  },
  topCornerArrowLink: {
    position: "absolute",
    right: scale(14),
    top: scale(14),
    opacity: 0.5,
  },
});
