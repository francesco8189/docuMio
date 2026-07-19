export interface ReplacementPanelState {
  visible: boolean;
  term: string;
  count: number;
  labelsEnabled: boolean;
}

export class ReplacementPanel extends HTMLElement {
  private termInput!: HTMLInputElement;
  private replacementInput!: HTMLInputElement;
  private replaceButton!: HTMLButtonElement;
  private labelToggle!: HTMLInputElement;

  connectedCallback(): void {
    this.render();

    this.termInput.addEventListener("input", () => this.emitTerm());
    this.replaceButton.addEventListener("click", () => this.emitReplace());
    this.replacementInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") this.emitReplace();
    });
    this.labelToggle.addEventListener("change", () => {
      this.dispatchEvent(new CustomEvent("labels-toggle-changed", {
        detail: { enabled: this.labelToggle.checked },
        bubbles: true,
      }));
    });
  }

  setState(state: ReplacementPanelState): void {
    this.hidden = !state.visible;
    this.termInput.value = state.term;
    this.labelToggle.checked = state.labelsEnabled;
    const count = this.querySelector("[data-count]");
    if (count) count.textContent = String(state.count);
    this.replaceButton.disabled = !state.term || !state.count || !this.replacementInput.value.trim();
  }

  private emitTerm(): void {
    this.dispatchEvent(new CustomEvent("replacement-term-changed", {
      detail: { term: this.termInput.value },
      bubbles: true,
    }));
  }

  private emitReplace(): void {
    const to = this.replacementInput.value.trim();
    if (!to) return;
    this.dispatchEvent(new CustomEvent("replacement-requested", {
      detail: { to },
      bubbles: true,
    }));
    this.replacementInput.value = "";
  }

  private render(): void {
    this.innerHTML = `
      <section class="card">
        <h2 class="title"><span class="dot"></span>Elaborazione</h2>
        <div class="field-row">
          <input data-term class="field" placeholder="Parola selezionata" />
          <span class="counter" data-count>0</span>
        </div>
        <input data-replacement class="field" placeholder="Sostituisci con" />
        <div class="panel-actions">
          <label class="toggle"><input data-labels type="checkbox" /> Etichette</label>
          <button data-replace class="primary" type="button">Sostituisci</button>
        </div>
      </section>`;

    this.termInput = this.querySelector("[data-term]") as HTMLInputElement;
    this.replacementInput = this.querySelector("[data-replacement]") as HTMLInputElement;
    this.replaceButton = this.querySelector("[data-replace]") as HTMLButtonElement;
    this.labelToggle = this.querySelector("[data-labels]") as HTMLInputElement;
    this.replacementInput.addEventListener("input", () => {
      this.replaceButton.disabled = !this.termInput.value.trim() || !this.replacementInput.value.trim();
    });
  }
}

customElements.define("replacement-panel", ReplacementPanel);
