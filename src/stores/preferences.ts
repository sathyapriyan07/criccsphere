import { create } from "zustand";
import { persist } from "zustand/middleware";

interface PreferencesState {
  theme: "light" | "dark";
  favouriteTeamIds: string[];
  favouritePlayerIds: string[];
  followedSeriesIds: string[];
  recentMatches: { id: string; label: string }[];
  toggleTheme: () => void;
  toggleFavouriteTeam: (id: string) => void;
  toggleFavouritePlayer: (id: string) => void;
  toggleFollowedSeries: (id: string) => void;
  recordRecentMatch: (id: string, label: string) => void;
}

export const usePreferences = create<PreferencesState>()(
  persist(
    (set) => ({
      theme: "light",
      favouriteTeamIds: [],
      favouritePlayerIds: [],
      followedSeriesIds: [],
      recentMatches: [],
      toggleTheme: () =>
        set((state) => {
          const next = state.theme === "light" ? "dark" : "light";
          if (typeof document !== "undefined") {
            document.documentElement.classList.toggle("dark", next === "dark");
          }
          return { theme: next };
        }),
      toggleFavouriteTeam: (id) =>
        set((state) => ({
          favouriteTeamIds: state.favouriteTeamIds.includes(id)
            ? state.favouriteTeamIds.filter((x) => x !== id)
            : [...state.favouriteTeamIds, id],
        })),
      toggleFavouritePlayer: (id) =>
        set((state) => ({
          favouritePlayerIds: state.favouritePlayerIds.includes(id)
            ? state.favouritePlayerIds.filter((x) => x !== id)
            : [...state.favouritePlayerIds, id],
        })),
      toggleFollowedSeries: (id) =>
        set((state) => ({
          followedSeriesIds: state.followedSeriesIds.includes(id)
            ? state.followedSeriesIds.filter((x) => x !== id)
            : [...state.followedSeriesIds, id],
        })),
      recordRecentMatch: (id, label) =>
        set((state) => ({
          recentMatches: [
            { id, label },
            ...state.recentMatches.filter((m) => m.id !== id),
          ].slice(0, 6),
        })),
    }),
    {
      name: "cricpulse-preferences-v1",
      onRehydrateStorage: () => (state) => {
        if (state && typeof document !== "undefined") {
          document.documentElement.classList.toggle("dark", state.theme === "dark");
        }
      },
    }
  )
);
