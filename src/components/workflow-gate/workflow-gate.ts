import type { AppPhase } from "../../domain/models";

export class WorkflowGate extends HTMLElement {
  connectedCallback(): void {
    this.addEventListener("click", (event) => {
      const target = event.target as HTMLElement;
      const action = target.closest<HTMLButtonElement>("[data-action]")?.dataset.action;
      if (!action) return;
      this.dispatchEvent(new CustomEvent(`workflow-${action}`, { bubbles: true }));
    });
  }

  setState(phase: AppPhase): void {
    if (phase === "empty") {
      this.innerHTML = `<div class="gate waiting">In attesa del testo da elaborare</div>`;
      return;
    }

    if (phase === "input-ready") {
      this.innerHTML = `
        <div class="gate actions-gate">
          <button class="primary" data-action="analyze" type="button">Analizza con IA</button>
          <button class="secondary" data-action="manual" type="button">Revisione manuale</button>
        </div>`;
      return;
    }

    if (phase === "analyzing") {
      this.innerHTML = `<div class="gate loading"><span class="spinner"></span>Analisi testo in corso...</div>`;
      return;
    }

    this.innerHTML = "";
  }
}

customElements.define("workflow-gate", WorkflowGate);
