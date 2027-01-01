import { useMemo } from "react";
import { create } from "zustand";
import {
  readChatEffort,
  readChatModel,
  saveChatEffort,
  saveChatModel,
} from "@/lib/chat-model-cookie";
import { persist } from "zustand/middleware";
import { randomAvatarColor } from "@/lib/avatar-colors";
import { DEFAULT_QUIZ_DIFFICULTY, type QuizDifficulty } from "@/types/quiz";
import {
  CHAT_EFFORTS,
  CHAT_MODELS,
  DEFAULT_EFFORT,
  DEFAULT_MODEL_ID,
  type ChatEffort,
  type ChatModelId,
} from "@/lib/chat-models";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useUser } from "@/stores/auth";

export const DEFAULT_CHAT_SIDEBAR_WIDTH = 256;

export type PdfZoomPreference = "auto" | "width" | "page" | "100";

interface SettingsState {
  pdfZoom: PdfZoomPreference;
  showExplainPopover: boolean;
  invertPdf: boolean;
  selectedModelId: ChatModelId;
  selectedEffort: ChatEffort;

  avatarColor: string;

  quizDifficulty: QuizDifficulty;

  chatSidebarOpen: boolean;

  chatSidebarWidth: number;
  setPdfZoom: (mode: PdfZoomPreference) => void;
  setShowExplainPopover: (value: boolean) => void;
  setInvertPdf: (value: boolean) => void;
  setSelectedModelId: (id: ChatModelId) => void;
  setSelectedEffort: (effort: ChatEffort) => void;
  setAvatarColor: (color: string) => void;
  setQuizDifficulty: (difficulty: QuizDifficulty) => void;
  setChatSidebarOpen: (value: boolean) => void;
  setChatSidebarWidth: (value: number) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist<SettingsState, [], [], Partial<SettingsState>>(
    (set) => ({
      pdfZoom: "auto",
      showExplainPopover: true,
      invertPdf: false,
      selectedModelId: readChatModel(),
      selectedEffort: readChatEffort(),
      avatarColor: randomAvatarColor(),
      quizDifficulty: DEFAULT_QUIZ_DIFFICULTY,
      chatSidebarOpen: true,
      chatSidebarWidth: DEFAULT_CHAT_SIDEBAR_WIDTH,
      setPdfZoom: (pdfZoom) => set({ pdfZoom }),
      setShowExplainPopover: (showExplainPopover) =>
        set({ showExplainPopover }),
      setInvertPdf: (invertPdf) => set({ invertPdf }),
      setSelectedModelId: (selectedModelId) => {
        saveChatModel(selectedModelId);
        set({ selectedModelId });
      },
      setSelectedEffort: (selectedEffort) => {
        saveChatEffort(selectedEffort);
        set({ selectedEffort });
      },
      setAvatarColor: (avatarColor) => set({ avatarColor }),
      setQuizDifficulty: (quizDifficulty) => set({ quizDifficulty }),
      setChatSidebarOpen: (chatSidebarOpen) => set({ chatSidebarOpen }),
      setChatSidebarWidth: (chatSidebarWidth) => set({ chatSidebarWidth }),
    }),
    {
      name: "liutentor-settings",
      version: 11,
      partialize: ({
        selectedModelId: _selectedModelId,
        selectedEffort: _selectedEffort,
        ...settings
      }) => settings,
      merge: (persistedState, currentState) => ({
        ...currentState,
        ...(persistedState as Partial<SettingsState>),
        selectedModelId: currentState.selectedModelId,
        selectedEffort: currentState.selectedEffort,
      }),
      migrate: (persistedState, version) => {
        const {
          layoutMode: _layoutMode,
          blurFacitUntilHover: _blurFacitUntilHover,
          responseFont: _responseFont,
          uiFont: _uiFont,
          setUiFont: _setUiFont,
          themePalette: _themePalette,
          ...settings
        } = persistedState as Partial<SettingsState> & {
          layoutMode?: unknown;
          blurFacitUntilHover?: unknown;
          responseFont?: unknown;
          uiFont?: unknown;
          setUiFont?: unknown;
          themePalette?: unknown;
        };
        if (version >= 9) return settings;
        return {
          ...settings,
          chatSidebarWidth:
            settings.chatSidebarWidth === 330
              ? DEFAULT_CHAT_SIDEBAR_WIDTH
              : (settings.chatSidebarWidth ?? DEFAULT_CHAT_SIDEBAR_WIDTH),
        };
      },
    },
  ),
);

export const MOBILE_QUERY = "(max-width: 639px)";

export function useSelectedModel() {
  const user = useUser();
  const storedModel = useSettingsStore((s) => s.selectedModelId);
  const storedEffort = useSettingsStore((s) => s.selectedEffort);
  const mobile = useMediaQuery(MOBILE_QUERY);

  const signedIn = !!user;
  const availableEfforts = useMemo(
    () => CHAT_EFFORTS.filter((e) => !e.requiresAuth || signedIn),
    [signedIn],
  );
  // The model picker is hidden on mobile, which always uses the defaults.
  const selectedModelId =
    !mobile && CHAT_MODELS.some((m) => m.id === storedModel)
      ? storedModel
      : DEFAULT_MODEL_ID;
  const selectedEffort =
    !mobile && availableEfforts.some((e) => e.id === storedEffort)
      ? storedEffort
      : DEFAULT_EFFORT;

  return {
    selectedModelId,
    selectedEffort,
    availableModels: CHAT_MODELS,
    availableEfforts,
  };
}
