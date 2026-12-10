import type { Track } from "@/lib/data/types";

/** Cores das trilhas no site (mesma ordem da paleta dataviz do DS). */
const TRACK_COLORS = ["#7c4dff", "#eb6834", "#1baf7a", "#eda100", "#e87ba4", "#2e9b6a", "#2a78d6", "#e34948"];
export const trackColor = (t?: Track) => TRACK_COLORS[((t?.color ?? 1) - 1) % 8];
