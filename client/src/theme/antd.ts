import type { ThemeConfig } from "antd";

/**
 * Ant Design theme mirroring the tokens in src/app/globals.css.
 * Primary actions are ink (high contrast); brass is the accent for selection
 * and highlights, so text never sits on brass at low contrast.
 */
export const antdTheme: ThemeConfig = {
  cssVar: { key: "ch" },
  token: {
    colorPrimary: "#1c1f24",
    colorInfo: "#2f5fa8",
    colorSuccess: "#3e8e5e",
    colorWarning: "#c97a1a",
    colorError: "#d7362b",
    colorLink: "#8a6a1f",
    colorLinkHover: "#b08a35",
    colorText: "#16181c",
    colorTextSecondary: "#5c636e",
    colorBorder: "#ddd7cb",
    colorBorderSecondary: "#ece7dd",
    colorBgLayout: "#faf8f4",
    colorBgContainer: "#ffffff",
    borderRadius: 4,
    borderRadiusLG: 6,
    fontFamily: "var(--font-inter), system-ui, -apple-system, 'Segoe UI', sans-serif",
    fontSize: 14,
    controlHeight: 36,
    wireframe: false,
  },
  components: {
    Layout: {
      siderBg: "#0e0f11",
      headerBg: "#ffffff",
      headerHeight: 64,
      headerPadding: "0 24px",
      bodyBg: "#faf8f4",
    },
    Menu: {
      darkItemBg: "#0e0f11",
      darkSubMenuItemBg: "#0e0f11",
      darkPopupBg: "#16181c",
      darkItemColor: "#b9bec6",
      darkItemHoverColor: "#ffffff",
      darkItemSelectedBg: "#c9a24a",
      darkItemSelectedColor: "#16181c",
      darkGroupTitleColor: "#6c737e",
      itemBorderRadius: 4,
      itemMarginInline: 10,
    },
    Button: {
      primaryShadow: "none",
      defaultShadow: "none",
      fontWeight: 600,
    },
    Card: {
      headerFontSize: 15,
    },
    Table: {
      headerBg: "#f5f2ec",
      headerColor: "#5c636e",
      rowHoverBg: "#faf7f1",
      headerSplitColor: "transparent",
    },
    Tag: {
      defaultBg: "#f2eee6",
    },
    Segmented: {
      itemSelectedBg: "#16181c",
      itemSelectedColor: "#ffffff",
    },
  },
};
