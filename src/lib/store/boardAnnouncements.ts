import { create } from "zustand";

export const useBoardAnnouncements = create<{ message: string; sequence: number }>(() => ({
  message: "",
  sequence: 0,
}));

export function announceBoardAction(message: string): void {
  useBoardAnnouncements.setState((state) => ({ message, sequence: state.sequence + 1 }));
}
