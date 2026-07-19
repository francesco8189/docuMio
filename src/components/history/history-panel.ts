import type { Replacement } from "../../domain/models";

export interface HistoryState {
  replacements: Replacement[];
  canCopy: boolean;
  restoreMode: boolean;
}

export class HistoryPanel extends HTMLElement {
  connectedCallback(): void {
    this.addEventListener("click", (event) => {
      const target = event.target as HTMLElement;
      const undoId = target.closest<HTMLButtonElement>("[data-undo]")?.dataset.undo;
      if (undoId) {
        this.dispatchEvent(new CustomEvent("history-undo-requested", {
          detail: { id: undoId },
          bubbles: true,
        }));
        return;
      }
      const action = target.closest<HTMLButtonElement>("[data-footer-action]")?.dataset.footerAction;
      if (action) this.dispatchEvent(new CustomEvent(`history-${action}-requested`, { bubbles: true }));
    });
  }

  setState(state: HistoryState): void {
    const items = state.replacements.length
      ? state.replacements.map(item => `
          <div class="history-item">
            <span class="original">${this.escape(item.from)}</span>
            <span class="arrow">→</span>
            <span class="replacement">${this.escape(item.to)}</span>
            <span class="counter">${item.count}</span>
            <button class="icon-button" data-undo="${item.id}" title="Ripristina">↶</button>
          </div>`).join("")
      : `<div class="history-empty">Nessuna sostituzione effettuata.</div>`;

    this.innerHTML = `
      <section class="card history-card">
        <h2 class="title"><span class="dot"></span>Riepilogo sostituzioni</h2>
        <div class="history-list">${items}</div>
        <footer class="history-footer">
          <button class="secondary" data-footer-action="${state.restoreMode ? "restore" : "copy"}" ${state.canCopy ? "" : "disabled"}>
            ${state.restoreMode ? "Ripristina valori iniziali" : "Copia"}
          </button>
        </footer>
      </section>`;
  }

  private escape(value: string): string {
    return value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char] ?? char));
  }
}

customElements.define("history-panel", HistoryPanel);
