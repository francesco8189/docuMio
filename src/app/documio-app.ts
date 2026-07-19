export class DocumioApp extends HTMLElement {
  connectedCallback(): void {
    if (this.dataset.ready === "true") return;
    this.dataset.ready = "true";
    this.innerHTML = `
      <main class="app">
        <documio-editor-panel></documio-editor-panel>
        <documio-panel-resizer></documio-panel-resizer>
        <documio-sidebar-panel></documio-sidebar-panel>
      </main>
      <div aria-hidden="true" class="label-tooltip" id="labelTooltip" role="tooltip"></div>
    `;
  }
}

customElements.define("documio-app", DocumioApp);
