import type { ThemeConfig } from 'antd';

export const medicalTheme: ThemeConfig = {
  token: {
    colorPrimary: '#0284c7', // Medical Sky Cyan
    colorSuccess: '#10b981', // Clean Emerald
    colorWarning: '#f59e0b', // Amber
    colorError: '#ef4444',   // Critical Red
    colorInfo: '#0ea5e9',
    borderRadius: 8,
    fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    fontSize: 14,
    colorBgBase: '#ffffff',
    colorBgLayout: '#f1f5f9',
    colorBorderSecondary: '#e2e8f0',
    boxShadowSecondary: '0 4px 6px -1px rgb(0 0 0 / 0.07), 0 2px 4px -2px rgb(0 0 0 / 0.05)',
  },
  components: {
    Layout: {
      headerBg: '#ffffff',
      headerHeight: 64,
      headerPadding: '0 24px',
      siderBg: '#0f172a', // Deep Slate for Sidebar
    },
    Menu: {
      darkItemBg: '#0f172a',
      darkItemSelectedBg: '#0284c7',
      darkItemColor: '#94a3b8',
      darkItemSelectedColor: '#ffffff',
      darkItemHoverColor: '#ffffff',
      darkSubMenuItemBg: '#0b1120',
      itemBorderRadius: 6,
    },
    Card: {
      headerFontSize: 16,
      headerHeight: 48,
    },
    Table: {
      headerBg: '#f1f5f9',
      headerColor: '#334155',
      rowHoverBg: '#f8fafc',
    },
    Button: {
      fontWeight: 500,
    },
  },
};
