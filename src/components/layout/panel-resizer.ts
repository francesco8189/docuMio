export class DocumioPanelResizer extends HTMLElement {
  connectedCallback(): void {
    if (this.dataset.ready === "true") return;
    this.dataset.ready = "true";
    this.innerHTML = `
<div class="resize-handle" id="resizeHandle" title="Trascina per ridimensionare. Doppio click per ripristinare"><div class="resize-grip"></div></div>
    `;
  }
}

customElements.define("documio-panel-resizer", DocumioPanelResizer);
