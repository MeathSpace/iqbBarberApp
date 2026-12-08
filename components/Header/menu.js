const ROUTE_SUBSCREEN_ALIASES = {
  "/(admin)/(salon)/createSalon": ["(createSteps)"],
  "/(admin)/(salon)/editSalon": ["(editSteps)"],
  "/(admin)/(barber)/(steps)": ["createBarber"],
};

const hasOwnLeafSegment = (segments, route, siblingRoutes = []) => {
  const parts = route.replace(/\/+$/, "").split("/").filter(Boolean);
  if (parts.length === 0) return false;

  const aliases = ROUTE_SUBSCREEN_ALIASES[route] || [];
  const parentParts = parts.slice(0, -1);
  const lastPart = parts[parts.length - 1];

  // Match explicit leaf route or routes with nested step/creation aliases
  if (aliases.length > 0 || (lastPart && !lastPart.startsWith("("))) {
    const parentMatches = parentParts.every((part) => segments.includes(part));
    return (
      parentMatches &&
      (segments.includes(lastPart) ||
        aliases.some((alias) => segments.includes(alias)))
    );
  }

  // Group route (e.g. "/(admin)/(salon)" or "/(admintabs)/(queue)")
  if (!parts.every((part) => segments.includes(part))) {
    return false;
  }

  // Do not mark a parent/index route active if a sibling sub-route is active
  return !siblingRoutes.some(
    (sibling) =>
      sibling !== route && hasOwnLeafSegment(segments, sibling, []),
  );
};

export const isMenuRouteActive = (segments, route, siblingRoutes = []) => {
  if (!Array.isArray(segments) || !route) return false;
  return hasOwnLeafSegment(segments, route, siblingRoutes);
};

export const isMenuItemActive = (segments, item) => {
  if (!item) return false;
  if (item.isAccordion && Array.isArray(item.children)) {
    const siblingRoutes = item.children.map((child) => child.route);
    return item.children.some((child) =>
      isMenuRouteActive(segments, child.route, siblingRoutes),
    );
  }
  return isMenuRouteActive(segments, item.route);
};

export const MENU_ITEMS = [
  {
    key: "dashboard",
    label: "Dashboard",
    iconFamily: "Feather",
    iconName: "grid",
    route: "/(admintabs)/(home)",
  },
  {
    key: "change-salon", // New tactical toggle option action hook trigger
    label: "Change Salon",
    iconFamily: "Ionicons",
    iconName: "swap-horizontal-outline",
    isActionTrigger: true,
  },
  {
    key: "profile",
    label: "Profile",
    iconFamily: "Feather",
    iconName: "user",
    route: "/(admin)/(profile)",
  },
  {
    key: "customer",
    label: "Customers",
    iconFamily: "Feather",
    iconName: "users",
    route: "/(admin)/(customer)",
  },
  {
    key: "salon",
    label: "Salons",
    iconFamily: "Ionicons",
    iconName: "storefront-outline",
    isAccordion: true,
    children: [
      {
        key: "salon-list",
        label: "Salon List",
        iconFamily: "Ionicons",
        iconName: "list-outline",
        route: "/(admin)/(salon)",
      },
      {
        key: "create-salon",
        label: "Create Salon",
        iconFamily: "Ionicons",
        iconName: "add-circle-outline",
        route: "/(admin)/(salon)/createSalon",
      },
      {
        key: "edit-salon",
        label: "Edit Salon",
        iconFamily: "Ionicons",
        iconName: "add-circle-outline",
        route: "/(admin)/(salon)/editSalon",
      },
    ],
  },
  {
    key: "barber",
    label: "Barbers",
    iconFamily: "Ionicons",
    iconName: "cut-outline",
    isAccordion: true,
    children: [
      {
        key: "barber-list",
        label: "Barber List",
        iconFamily: "Ionicons",
        iconName: "list-outline",
        route: "/(admin)/(barber)",
      },
      {
        key: "create-barber",
        label: "Create Barber",
        iconFamily: "Ionicons",
        iconName: "person-add-outline",
        route: "/(admin)/(barber)/(steps)",
      },
    ],
  },
  {
    key: "reports",
    label: "Analytics",
    iconFamily: "Feather",
    iconName: "bar-chart-2",
    route: "/(admin)/(reports)",
  },
  {
    key: "payments",
    label: "Payments",
    iconFamily: "Feather",
    iconName: "credit-card",
    isAccordion: true,
    children: [
      {
        key: "payment-history",
        label: "History",
        iconFamily: "Feather",
        iconName: "activity",
        route: "/(admin)/(payments)/",
      },
      {
        key: "payment-settings",
        label: "Gateways",
        iconFamily: "Feather",
        iconName: "sliders",
        route: "/(admin)/(payments)/paymentSettings",
      },
    ],
  },
  {
    key: "queue",
    label: "Live Queue",
    iconFamily: "Ionicons",
    iconName: "git-commit-outline",
    isAccordion: true,
    children: [
      {
        key: "queue-list",
        label: "Active List",
        iconFamily: "Ionicons",
        iconName: "list-outline",
        route: "/(admintabs)/(queue)",
      },
      {
        key: "queue-history",
        label: "History Log",
        iconFamily: "Ionicons",
        iconName: "time-outline",
        route: "/(admintabs)/(queue)/queueHistory",
      },
    ],
  },
  {
    key: "appointment",
    label: "Appointments",
    iconFamily: "Feather",
    iconName: "calendar",
    isAccordion: true,
    children: [
      {
        key: "appointment-list",
        label: "Schedules",
        iconFamily: "Feather",
        iconName: "clock",
        route: "/(admintabs)/(appointment)",
      },
      {
        key: "appointment-history",
        label: "Historical Records",
        iconFamily: "Feather",
        iconName: "archive",
        route: "/(admintabs)/(appointment)/appointmentHistory",
      },
    ],
  },
  {
    key: "subscriptions",
    label: "Premium Membership",
    iconFamily: "Feather",
    iconName: "award",
    route: "/(admin)/(subscriptions)",
  },
];