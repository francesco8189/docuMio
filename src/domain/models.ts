export type AppPhase =
  | "empty"
  | "input-ready"
  | "manual-review"
  | "analyzing"
  | "review"
  | "waiting-ai-output"
  | "restored";

export interface Replacement {
  id: string;
  from: string;
  to: string;
  count: number;
  color: string;
}

export interface AppState {
  phase: AppPhase;
  sourceText: string;
  editorText: string;
  selectedTerm: string;
  occurrenceCount: number;
  replacements: Replacement[];
  labelsEnabled: boolean;
}
