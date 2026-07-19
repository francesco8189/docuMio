import type { AppState } from "../domain/models";

type Listener = (state: Readonly<AppState>) => void;

const initialState: AppState = {
  phase: "empty",
  sourceText: "",
  editorText: "",
  selectedTerm: "",
  occurrenceCount: 0,
  replacements: [],
  labelsEnabled: false,
};

class AppStore {
  private state: AppState = structuredClone(initialState);
  private listeners = new Set<Listener>();

  getSnapshot(): Readonly<AppState> {
    return this.state;
  }

  set(next: AppState): void {
    this.state = next;
    this.emit();
  }

  update(updater: (current: AppState) => AppState): void {
    this.state = updater(this.state);
    this.emit();
  }

  reset(): void {
    this.state = structuredClone(initialState);
    this.emit();
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    for (const listener of this.listeners) listener(this.state);
  }
}

export const appStore = new AppStore();
