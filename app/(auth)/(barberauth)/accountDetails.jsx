import Ionicons from "@expo/vector-icons/Ionicons";
import PhoneInput from "@linhnguyen96114/react-native-phone-input";
import DateTimePicker from "@react-native-community/datetimepicker";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { scale, verticalScale } from "react-native-size-matters";
import { Toast } from "toastify-react-native";

import { darkTheme } from "../../../constants/appTheme";
import { CalendarIcon, LeftArrowIcon } from "../../../constants/icons";
import { useBarberAuth } from "../../../context/barber/AuthContext";
import api from "../../../utils/api";
import i18n from "../../src/localization/i18n";

const AccountDetails = () => {
  const baseContent = i18n.t("auth.barberauth.accountDetails");
  const router = useRouter();
  const { email: paramEmail } = useLocalSearchParams();
  const { authenticatedUser } = useBarberAuth() || {};

  const [name, setName] = useState("");
  const [gender, setGender] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [calenderModal, setCalenderModal] = useState(false);
  const [date, setDate] = useState(new Date());
  const [value, setValue] = useState("");
  const [countryCode, setCountryCode] = useState("44");
  const [loading, setLoading] = useState(false);

  const targetEmail = paramEmail || authenticatedUser?.email || "";

  const handleAccountDetail = async () => {
    if (!name.trim()) {
      Toast.error("Please enter your name");
      return;
    }

    const digits = String(value || "").replace(/\D/g, "");
    if (digits.length < 7) {
      Toast.error("Please enter a valid mobile number");
      return;
    }

    if (!gender) {
      Toast.error("Please select your gender");
      return;
    }

    try {
      setLoading(true);
      const formattedDob = selectedDate
        ? selectedDate.split("/").reverse().join("-")
        : "";
      const payload = {
        salonId: authenticatedUser?.salonId || 0,
        email: targetEmail,
        name: name.trim(),
        nickName: "",
        countryCode: Number(countryCode),
        mobileNumber: Number(digits),
        dateOfBirth: formattedDob,
        gender,
        barberServices: authenticatedUser?.barberServices || [],
      };

      const accessToken = await SecureStore.getItemAsync("barberRefreshToken");
      const { data } = await api.put(
        "/barber/updateBarberAccountDetails",
        payload,
        accessToken
          ? { headers: { Authorization: `Bearer ${accessToken}` } }
          : undefined,
      );

      router.replace({
        pathname: "/(barberauth)/chooseSalon",
        params: { email: targetEmail },
      });
    } catch (error) {
      Toast.error(
        error?.response?.data?.message || "Failed to update account details",
      );
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (d) => {
    return `${String(d.getDate()).padStart(2, "0")}/${String(
      d.getMonth() + 1,
    ).padStart(2, "0")}/${d.getFullYear()}`;
  };

  const onChange = (event, selected) => {
    if (Platform.OS === "android") {
      setCalenderModal(false);
      if (selected) {
        setDate(selected);
        setSelectedDate(formatDate(selected));
      }
    } else {
      if (selected) setDate(selected);
    }
  };

  const onDoneIOS = () => {
    setSelectedDate(formatDate(date));
    setCalenderModal(false);
  };

  return (
    <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
      <SafeAreaView style={[styles.container, { backgroundColor: darkTheme.colors.background }]}>

        {/* Back navigation header layout anchor */}
        <View style={styles.backRow}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: scale(10) }}>
            <TouchableOpacity
              onPress={() => router.push("/")}
              style={[
                styles.homeIcon,
                {
                  backgroundColor: darkTheme.colors.card,
                  borderRadius: darkTheme.layout.borderRadiusMedium,
                },
              ]}
            >
              <LeftArrowIcon size={20} color={darkTheme.colors.textMain} />
            </TouchableOpacity>
            <Text style={[darkTheme.typography.bodyMuted]}>Back to home</Text>
          </View>

          <TouchableOpacity
            onPress={() =>
              router.replace({
                pathname: "/(barberauth)/chooseSalon",
                params: { email: targetEmail },
              })
            }
            style={[
              styles.skipBtn,
              {
                backgroundColor: darkTheme.colors.card,
                borderRadius: darkTheme.layout.borderRadiusSmall,
              },
            ]}
            activeOpacity={0.8}
          >
            <Text style={[darkTheme.typography.bodyMuted, { color: darkTheme.colors.accent }]}>Skip</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.wrapper}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={{ gap: verticalScale(6) }}>
            <Text style={[darkTheme.typography.headerTitle, styles.title]}>
              {baseContent.header}
            </Text>
            <Text style={[darkTheme.typography.headerSubtitle, styles.subtitle]}>
              {baseContent.subHeader}
            </Text>
          </View>

          {/* Name Input Group */}
          <View style={styles.inputGroup}>
            <Text style={[darkTheme.typography.inputLabel]}>
              {baseContent.nameInput.header}
            </Text>
            <TextInput
              placeholder={baseContent.nameInput.placeholder}
              value={name}
              onChangeText={setName}
              placeholderTextColor={darkTheme.colors.textMuted}
              selectionColor={darkTheme.colors.accent}
              style={[
                styles.textInput,
                darkTheme.typography.bodyMain,
                {
                  backgroundColor: darkTheme.colors.card,
                  borderColor: darkTheme.colors.border,
                  borderRadius: darkTheme.layout.borderRadiusMedium,
                  height: darkTheme.layout.componentHeight,
                },
              ]}
            />
          </View>

          {/* Phone Input Group */}
          <View style={styles.inputGroup}>
            <Text style={[darkTheme.typography.inputLabel]}>
              {baseContent.mobileNumber.header}
            </Text>
            <PhoneInput
              defaultValue={value}
              defaultCode="GB"
              onChangeText={setValue}
              onChangeCountry={(country) => {
                const newCode = country?.callingCode?.[0];
                if (newCode) setCountryCode(newCode);
              }}
              withDarkTheme={true}
              renderDropdownImage={
                <Ionicons
                  name="chevron-down"
                  size={scale(13)}
                  color={darkTheme.colors.textMain}
                />
              }
              containerStyle={[
                styles.phoneContainer,
                {
                  backgroundColor: darkTheme.colors.card,
                  borderColor: darkTheme.colors.border,
                  borderRadius: darkTheme.layout.borderRadiusMedium,
                  height: darkTheme.layout.componentHeight,
                },
              ]}
              textContainerStyle={{
                backgroundColor: "transparent",
                paddingVertical: 0,
              }}
              textInputStyle={[darkTheme.typography.bodyMain, { height: "100%" }]}
              codeTextStyle={{ color: darkTheme.colors.textMain }}
            />
          </View>

          {/* Gender Selector Group */}
          <View style={styles.inputGroup}>
            <Text style={[darkTheme.typography.inputLabel]}>
              {baseContent.genderDropdown.header}
            </Text>

            <View style={styles.genderRow}>
              {["Male", "Female", "Other"].map((item) => {
                const isSelected = gender === item;
                return (
                  <TouchableOpacity
                    key={item}
                    onPress={() => setGender(item)}
                    activeOpacity={0.8}
                    style={[
                      styles.genderBox,
                      {
                        borderColor: isSelected
                          ? darkTheme.colors.accent
                          : darkTheme.colors.border,
                        backgroundColor: isSelected
                          ? "rgba(255, 149, 0, 0.08)"
                          : darkTheme.colors.card,
                        borderRadius: darkTheme.layout.borderRadiusMedium,
                      },
                    ]}
                  >
                    <Ionicons
                      name={
                        item === "Male"
                          ? "male"
                          : item === "Female"
                            ? "female"
                            : "transgender"
                      }
                      size={scale(18)}
                      color={
                        isSelected
                          ? darkTheme.colors.accent
                          : darkTheme.colors.textMuted
                      }
                    />
                    <Text
                      style={
                        isSelected
                          ? [
                            darkTheme.typography.bodyMain,
                            { color: darkTheme.colors.accent, fontWeight: "600" },
                          ]
                          : darkTheme.typography.bodyMuted
                      }
                    >
                      {item}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Date Of Birth Picker Group */}
          <View style={styles.inputGroup}>
            <Text style={[darkTheme.typography.inputLabel]}>
              {baseContent.dateOfBirth.header}
            </Text>

            <TouchableOpacity
              activeOpacity={0.8}
              style={[
                styles.textInput,
                {
                  justifyContent: "center",
                  backgroundColor: darkTheme.colors.card,
                  borderColor: darkTheme.colors.border,
                  borderRadius: darkTheme.layout.borderRadiusMedium,
                  height: darkTheme.layout.componentHeight,
                },
              ]}
              onPress={() => setCalenderModal(true)}
            >
              <Text
                style={[
                  darkTheme.typography.bodyMain,
                  {
                    color: selectedDate
                      ? darkTheme.colors.textMain
                      : darkTheme.colors.textMuted,
                  },
                ]}
              >
                {selectedDate || baseContent.dateOfBirth.placeholder}
              </Text>

              <CalendarIcon
                size={18}
                color={darkTheme.colors.textMuted}
                style={{ position: "absolute", right: scale(14) }}
              />
            </TouchableOpacity>
          </View>

          {/* Form Action Submit Button */}
          <TouchableOpacity
            onPress={handleAccountDetail}
            activeOpacity={0.8}
            disabled={loading}
          >
            <LinearGradient
              colors={[darkTheme.colors.accent, darkTheme.colors.accent]}
              style={[
                styles.button,
                {
                  borderRadius: darkTheme.layout.borderRadiusMedium,
                  height: darkTheme.layout.buttonHeight,
                },
              ]}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#000000" />
              ) : (
                <Text style={[darkTheme.typography.btnText, { color: "#000000" }]}>
                  {baseContent.mobileNumber.update}
                </Text>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </ScrollView>

        {/* Calendar Picker Framework Overlay (iOS) */}
        {Platform.OS === "ios" && (
          <Modal transparent visible={calenderModal} animationType="fade">
            <Pressable
              style={styles.modalOverlay}
              onPress={() => setCalenderModal(false)}
            >
              <View style={[styles.modalBox, { backgroundColor: darkTheme.colors.card }]}>
                <DateTimePicker
                  value={date}
                  mode="date"
                  display="inline"
                  onChange={onChange}
                  themeVariant="dark"
                  accentColor={darkTheme.colors.accent}
                  maximumDate={new Date()}
                />

                <TouchableOpacity onPress={onDoneIOS} activeOpacity={0.8}>
                  <LinearGradient
                    colors={[darkTheme.colors.accent, darkTheme.colors.accent]}
                    style={[
                      styles.button,
                      {
                        borderRadius: darkTheme.layout.borderRadiusMedium,
                        height: darkTheme.layout.buttonHeight,
                      },
                    ]}
                  >
                    <Text style={[darkTheme.typography.btnText, { color: "#000000" }]}>
                      Done
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>
            </Pressable>
          </Modal>
        )}

        {/* Android DatePicker Instance trigger */}
        {Platform.OS === "android" && calenderModal && (
          <DateTimePicker
            value={date}
            mode="date"
            display="default"
            maximumDate={new Date()}
            onChange={onChange}
          />
        )}
      </SafeAreaView>
    </TouchableWithoutFeedback>
  );
};

export default AccountDetails;

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  wrapper: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: darkTheme.layout.paddingHorizontal,
    paddingTop: verticalScale(76),
    paddingBottom: verticalScale(24),
    gap: verticalScale(14),
  },
  title: {
    textAlign: "center",
  },
  subtitle: {
    textAlign: "center",
  },
  inputGroup: {
    width: "100%",
  },
  textInput: {
    width: "100%",
    borderWidth: 1,
    paddingHorizontal: scale(14),
    marginTop: verticalScale(8),
  },
  phoneContainer: {
    width: "100%",
    borderWidth: 1,
    marginTop: verticalScale(8),
    paddingLeft: scale(6),
  },
  genderRow: {
    flexDirection: "row",
    gap: scale(10),
    marginTop: verticalScale(8),
  },
  genderBox: {
    flex: 1,
    paddingVertical: verticalScale(10),
    borderWidth: 1,
    alignItems: "center",
    gap: verticalScale(4),
  },
  button: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    marginTop: verticalScale(10),
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.75)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalBox: {
    padding: scale(16),
    width: "90%",
  },
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    position: "absolute",
    top: Platform.OS === "ios" ? verticalScale(50) : verticalScale(30),
    left: scale(16),
    right: scale(16),
    zIndex: 10,
  },
  homeIcon: {
    width: scale(40),
    height: scale(40),
    justifyContent: "center",
    alignItems: "center",
  },
  skipBtn: {
    paddingHorizontal: scale(14),
    paddingVertical: verticalScale(6),
    alignItems: "center",
    justifyContent: "center",
  },
  scrollView: {
    flex: 1,
  },
});