import { Feather, Ionicons } from "@expo/vector-icons";
import { Text, TouchableOpacity, View } from "react-native";
import { scale } from "react-native-size-matters";

import { darkTheme } from "../../constants/appTheme";
import { isMenuItemActive, isMenuRouteActive } from "./menu";

const renderMenuIcon = (family, name, size, color) => {
  if (family === "Feather") {
    return <Feather name={name} size={size} color={color} />;
  }
  return <Ionicons name={name} size={size} color={color} />;
};

/**
 * Shared drawer navigation menu list for Admin and Barber headers,
 * highlighting the currently active route instead of action triggers.
 */
const NavigationMenuItems = ({
  items,
  segments,
  expandedSections,
  isActionTriggerActive = false,
  onToggleSection,
  onNavigate,
  onActionTriggerPress,
  styles,
}) => {
  return items.map((item) => {
    const isItemActive = isMenuItemActive(segments, item);
    const isExpanded = expandedSections[item.key] ?? isItemActive;

    if (item.isActionTrigger) {
      return (
        <TouchableOpacity
          key={item.key}
          style={[
            styles.menuRowItem,
            isActionTriggerActive && {
              backgroundColor: "rgba(255, 149, 0, 0.08)",
              borderColor: "rgba(255, 149, 0, 0.2)",
            },
          ]}
          activeOpacity={0.7}
          onPress={onActionTriggerPress}
        >
          <View style={styles.accordionLeft}>
            <View
              style={[
                styles.iconBoxFrame,
                isActionTriggerActive && {
                  backgroundColor: "rgba(255, 149, 0, 0.14)",
                },
              ]}
            >
              {renderMenuIcon(
                item.iconFamily,
                item.iconName,
                scale(13),
                isActionTriggerActive
                  ? darkTheme.colors.accent
                  : darkTheme.colors.textMuted,
              )}
            </View>
            <Text
              style={[
                darkTheme.typography.bodyMain,
                styles.menuItemText,
                {
                  color: isActionTriggerActive
                    ? darkTheme.colors.accent
                    : darkTheme.colors.textMain,
                },
              ]}
            >
              {item.label}
            </Text>
          </View>
        </TouchableOpacity>
      );
    }

    if (item.isAccordion) {
      const isHighlighted = isItemActive || isExpanded;
      const siblingRoutes = (item.children || []).map((c) => c.route);

      return (
        <View key={item.key} style={styles.accordionContainerWrapper}>
          <TouchableOpacity
            style={[
              styles.menuRowItem,
              styles.accordionHeader,
              isHighlighted && {
                backgroundColor: isItemActive
                  ? "rgba(255, 149, 0, 0.08)"
                  : "rgba(255, 149, 0, 0.04)",
                borderColor: isItemActive
                  ? "rgba(255, 149, 0, 0.2)"
                  : "rgba(255, 149, 0, 0.15)",
              },
            ]}
            activeOpacity={0.7}
            onPress={() => onToggleSection(item.key, isItemActive)}
          >
            <View style={styles.accordionLeft}>
              <View
                style={[
                  styles.iconBoxFrame,
                  isHighlighted && {
                    backgroundColor: "rgba(255, 149, 0, 0.12)",
                  },
                ]}
              >
                {renderMenuIcon(
                  item.iconFamily,
                  item.iconName,
                  scale(13),
                  isHighlighted
                    ? darkTheme.colors.accent
                    : darkTheme.colors.textMuted,
                )}
              </View>
              <Text
                style={[
                  darkTheme.typography.bodyMain,
                  styles.menuItemText,
                  {
                    color: isHighlighted
                      ? darkTheme.colors.accent
                      : darkTheme.colors.textMain,
                  },
                ]}
              >
                {item.label}
              </Text>
            </View>
            <Ionicons
              name={isExpanded ? "chevron-down" : "chevron-forward"}
              size={scale(13)}
              color={
                isHighlighted
                  ? darkTheme.colors.accent
                  : darkTheme.colors.textMuted
              }
            />
          </TouchableOpacity>

          {isExpanded && item.children && (
            <View
              style={[
                styles.submenuContainer,
                { borderLeftColor: "rgba(255, 149, 0, 0.2)" },
              ]}
            >
              {item.children.map((subItem) => {
                const isSubActive = isMenuRouteActive(
                  segments,
                  subItem.route,
                  siblingRoutes,
                );

                return (
                  <TouchableOpacity
                    key={subItem.key}
                    style={styles.submenuRowItem}
                    activeOpacity={0.7}
                    onPress={() => onNavigate(subItem.route, isSubActive)}
                  >
                    <View style={{ marginRight: scale(10) }}>
                      {renderMenuIcon(
                        subItem.iconFamily,
                        subItem.iconName,
                        scale(12),
                        isSubActive
                          ? darkTheme.colors.accent
                          : darkTheme.colors.textMuted,
                      )}
                    </View>
                    <Text
                      style={[
                        darkTheme.typography.bodyMain,
                        styles.submenuItemText,
                        {
                          color: isSubActive
                            ? darkTheme.colors.accent
                            : darkTheme.colors.textMuted,
                          fontWeight: isSubActive ? "700" : "500",
                        },
                      ]}
                    >
                      {subItem.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      );
    }

    return (
      <TouchableOpacity
        key={item.key}
        style={[
          styles.menuRowItem,
          isItemActive && {
            backgroundColor: "rgba(255, 149, 0, 0.08)",
            borderColor: "rgba(255, 149, 0, 0.2)",
          },
        ]}
        activeOpacity={0.7}
        onPress={() => onNavigate(item.route, isItemActive)}
      >
        <View style={styles.accordionLeft}>
          <View
            style={[
              styles.iconBoxFrame,
              isItemActive && {
                backgroundColor: "rgba(255, 149, 0, 0.14)",
              },
            ]}
          >
            {renderMenuIcon(
              item.iconFamily,
              item.iconName,
              scale(13),
              isItemActive
                ? darkTheme.colors.accent
                : darkTheme.colors.textMuted,
            )}
          </View>
          <Text
            style={[
              darkTheme.typography.bodyMain,
              styles.menuItemText,
              {
                color: isItemActive
                  ? darkTheme.colors.accent
                  : darkTheme.colors.textMain,
                fontWeight: isItemActive ? "700" : "600",
              },
            ]}
          >
            {item.label}
          </Text>
        </View>
      </TouchableOpacity>
    );
  });
};

export default NavigationMenuItems;

