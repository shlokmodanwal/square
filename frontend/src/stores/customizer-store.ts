"use client";

import { create } from "zustand";

import type { PrintMethod } from "@/types/common";
import type { CustomDesignAssetInput } from "@/types/custom";

export interface StudioSnapshot {
  side: "front" | "back";
  printMethod: PrintMethod;
  title: string;
  text: string;
  textSide: "front" | "back";
  textColorHex: string;
  textXPercent: number;
  textYPercent: number;
  textScale: number;
  artworkPreviewUrl: string | null;
  artworkSide: "front" | "back";
  artworkXPercent: number;
  artworkYPercent: number;
  artworkScale: number;
  uploadedAsset: CustomDesignAssetInput | null;
}

export const CURATED_INK_PRESETS = [
  { name: "Acid Lime", hex: "#C6F135" },
  { name: "Chalk White", hex: "#F8F7F4" },
  { name: "Obsidian Ink", hex: "#171717" },
  { name: "Signal Red", hex: "#E11D48" },
  { name: "Cobalt", hex: "#3B82F6" },
  { name: "Archive Gold", hex: "#D4A338" },
] as const;

const DEFAULT_SNAPSHOT: StudioSnapshot = {
  side: "front",
  printMethod: "DTG",
  title: "My SQUARE Custom Tee",
  text: "SQUARE LAB",
  textSide: "front",
  textColorHex: "#C6F135",
  textXPercent: 50,
  textYPercent: 52,
  textScale: 1,
  artworkPreviewUrl: null,
  artworkSide: "front",
  artworkXPercent: 50,
  artworkYPercent: 36,
  artworkScale: 1,
  uploadedAsset: null,
};

function pickSnapshot(state: StudioSnapshot): StudioSnapshot {
  return {
    side: state.side,
    printMethod: state.printMethod,
    title: state.title,
    text: state.text,
    textSide: state.textSide,
    textColorHex: state.textColorHex,
    textXPercent: state.textXPercent,
    textYPercent: state.textYPercent,
    textScale: state.textScale,
    artworkPreviewUrl: state.artworkPreviewUrl,
    artworkSide: state.artworkSide,
    artworkXPercent: state.artworkXPercent,
    artworkYPercent: state.artworkYPercent,
    artworkScale: state.artworkScale,
    uploadedAsset: state.uploadedAsset,
  };
}

function snapshotsEqual(a: StudioSnapshot, b: StudioSnapshot): boolean {
  return (
    a.side === b.side &&
    a.printMethod === b.printMethod &&
    a.title === b.title &&
    a.text === b.text &&
    a.textSide === b.textSide &&
    a.textColorHex === b.textColorHex &&
    a.textXPercent === b.textXPercent &&
    a.textYPercent === b.textYPercent &&
    a.textScale === b.textScale &&
    a.artworkPreviewUrl === b.artworkPreviewUrl &&
    a.artworkSide === b.artworkSide &&
    a.artworkXPercent === b.artworkXPercent &&
    a.artworkYPercent === b.artworkYPercent &&
    a.artworkScale === b.artworkScale &&
    a.uploadedAsset?.cloudinary_public_id === b.uploadedAsset?.cloudinary_public_id
  );
}

function pushHistoryStack(
  history: StudioSnapshot[],
  current: StudioSnapshot
): StudioSnapshot[] {
  const snap = pickSnapshot(current);
  const top = history[history.length - 1];
  if (top && snapshotsEqual(top, snap)) {
    return history;
  }
  const next = [...history, snap];
  return next.length > 25 ? next.slice(next.length - 25) : next;
}

interface CustomizerState extends StudioSnapshot {
  history: StudioSnapshot[];
  canUndo: boolean;
  checkpoint: () => void;
  undoStudio: () => void;
  setSide: (side: "front" | "back") => void;
  setPrintMethod: (method: PrintMethod) => void;
  setTitle: (title: string) => void;
  setText: (text: string) => void;
  setTextSide: (side: "front" | "back") => void;
  setTextColorHex: (hex: string) => void;
  setTextXPercent: (x: number) => void;
  setTextYPercent: (y: number) => void;
  setTextScale: (scale: number) => void;
  setArtwork: (
    previewUrl: string | null,
    uploadedAsset: CustomDesignAssetInput | null
  ) => void;
  setArtworkSide: (side: "front" | "back") => void;
  setArtworkXPercent: (x: number) => void;
  setArtworkYPercent: (y: number) => void;
  setArtworkScale: (scale: number) => void;
  resetStudio: () => void;
}

export const useCustomizerStore = create<CustomizerState>((set) => ({
  ...DEFAULT_SNAPSHOT,
  history: [],
  canUndo: false,
  checkpoint: () =>
    set((state) => {
      const history = pushHistoryStack(state.history, state);
      return { history, canUndo: history.length > 0 };
    }),
  undoStudio: () =>
    set((state) => {
      if (state.history.length === 0) return state;
      const previous = state.history[state.history.length - 1];
      const nextHistory = state.history.slice(0, -1);
      return {
        ...previous,
        history: nextHistory,
        canUndo: nextHistory.length > 0,
      };
    }),
  setSide: (side) => set({ side }),
  setPrintMethod: (printMethod) =>
    set((state) => {
      if (state.printMethod === printMethod) return state;
      const history = pushHistoryStack(state.history, state);
      return { printMethod, history, canUndo: history.length > 0 };
    }),
  setTitle: (title) => set({ title }),
  setText: (text) => set({ text }),
  setTextSide: (textSide) =>
    set((state) => {
      if (state.textSide === textSide) return state;
      const history = pushHistoryStack(state.history, state);
      return { textSide, history, canUndo: history.length > 0 };
    }),
  setTextColorHex: (textColorHex) =>
    set((state) => {
      if (state.textColorHex === textColorHex) return state;
      const history = pushHistoryStack(state.history, state);
      return { textColorHex, history, canUndo: history.length > 0 };
    }),
  setTextXPercent: (textXPercent) => set({ textXPercent }),
  setTextYPercent: (textYPercent) => set({ textYPercent }),
  setTextScale: (textScale) => set({ textScale }),
  setArtwork: (artworkPreviewUrl, uploadedAsset) =>
    set((state) => {
      const history = pushHistoryStack(state.history, state);
      return {
        artworkPreviewUrl,
        uploadedAsset,
        history,
        canUndo: history.length > 0,
      };
    }),
  setArtworkSide: (artworkSide) =>
    set((state) => {
      if (state.artworkSide === artworkSide) return state;
      const history = pushHistoryStack(state.history, state);
      return { artworkSide, history, canUndo: history.length > 0 };
    }),
  setArtworkXPercent: (artworkXPercent) => set({ artworkXPercent }),
  setArtworkYPercent: (artworkYPercent) => set({ artworkYPercent }),
  setArtworkScale: (artworkScale) => set({ artworkScale }),
  resetStudio: () =>
    set((state) => {
      const history = pushHistoryStack(state.history, state);
      return {
        ...DEFAULT_SNAPSHOT,
        history,
        canUndo: history.length > 0,
      };
    }),
}));
