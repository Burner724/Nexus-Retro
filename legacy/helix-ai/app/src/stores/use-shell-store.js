import { create } from "zustand";

export const useShellStore = create((set) => ({
  activePortal: "chat",
  setActivePortal: (activePortal) => set({ activePortal })
}));
