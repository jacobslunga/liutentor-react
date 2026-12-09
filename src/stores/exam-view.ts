import { create } from "zustand";

interface ExamViewState {
  isHeaderMounted: boolean;

  isFacitVisible: boolean;

  isFacitManual: boolean;

  solutionBlurred: boolean;

  chatHasBeenOpened: boolean;

  setHeaderMounted: (value: boolean) => void;
  setFacitVisible: (visible: boolean, manual?: boolean) => void;
  setSolutionBlurred: (value: boolean) => void;
  markChatOpened: () => void;
  reset: (blurSolution: boolean) => void;
}

export const useExamViewStore = create<ExamViewState>((set) => ({
  isHeaderMounted: true,
  isFacitVisible: false,
  isFacitManual: false,
  solutionBlurred: true,
  chatHasBeenOpened: false,

  setHeaderMounted: (isHeaderMounted) => set({ isHeaderMounted }),
  setFacitVisible: (isFacitVisible, manual) =>
    set((s) => ({
      isFacitVisible,
      isFacitManual: manual === undefined ? s.isFacitManual : manual,
    })),
  setSolutionBlurred: (solutionBlurred) => set({ solutionBlurred }),
  markChatOpened: () => set({ chatHasBeenOpened: true }),
  reset: (blurSolution) =>
    set({
      isHeaderMounted: true,
      isFacitVisible: false,
      isFacitManual: false,
      solutionBlurred: blurSolution,
      chatHasBeenOpened: false,
    }),
}));
