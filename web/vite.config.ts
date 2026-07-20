import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import semi from "@douyinfe/semi-vite-plugin";

// Apple 设计 token → Semi CSS 变量覆写（单一 Action Blue、SF Pro、明暗交替、无阴影）
const appleTheme = {
  "--semi-color-primary": "#0066cc",
  "--semi-color-primary-hover": "#0071e3",
  "--semi-color-primary-active": "#0066cc",
  "--semi-color-primary-disabled": "#a0c4eb",
  "--semi-color-focus": "#0071e3",
  "--semi-border-radius-full": "9999px",
  "--semi-border-radius-large": "18px",
  "--semi-border-radius-medium": "8px",
  "--semi-border-radius-small": "8px",
  "--semi-color-bg-0": "#f5f5f7",
  "--semi-color-bg-1": "#ffffff",
  "--semi-color-bg-2": "#f5f5f7",
  "--semi-color-text-0": "#1d1d1f",
  "--semi-color-text-1": "#1d1d1f",
  "--semi-color-text-2": "#333333",
  "--semi-color-text-3": "#7a7a7a",
  "--semi-color-border": "#e0e0e0",
  "--semi-color-fill-0": "#f5f5f7",
  "--semi-color-fill-1": "#f0f0f0",
};

export default defineConfig({
  plugins: [
    react(),
    semi({
      theme: appleTheme,
    }),
  ],
  server: {
    port: 5310,
    proxy: {
      "/api": "http://localhost:3310",
    },
  },
  // 让 semi 主题变量改动生效
  css: {
    preprocessorOptions: {
      scss: {},
    },
  },
});
