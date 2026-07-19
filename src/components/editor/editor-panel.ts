export class DocumioEditorPanel extends HTMLElement {
  connectedCallback(): void {
    if (this.dataset.ready === "true") return;
    this.dataset.ready = "true";
    this.innerHTML = `
<section class="editor-shell" id="editorShell">
<div class="toolbar">
<div class="title"><span class="dot"></span><span>Area testo</span></div>
<div class="actions"><button class="btn-secondary" id="clearHighlightsBtn" type="button"><svg aria-hidden="true" viewbox="0 0 24 24"><path d="M5 5h4"></path><path d="M15 5h4"></path><path d="M5 19h4"></path><path d="M15 19h4"></path><path d="M5 9V5"></path><path d="M19 9V5"></path><path d="M5 15v4"></path><path d="M19 15v4"></path><path d="M9 9l6 6"></path><path d="M15 9l-6 6"></path></svg><span>Rimuovi selezione</span></button><button class="btn-secondary" id="clearEditorBtn" type="button"><svg aria-hidden="true" viewbox="0 0 24 24"><path d="M3 6h18"></path><path d="M8 6V4h8v2"></path><path d="M6 6l1 14h10l1-14"></path><path d="M10 11v5"></path><path d="M14 11v5"></path></svg><span>Svuota testo</span></button></div>
</div>
<article class="editor" contenteditable="true" data-placeholder="Incolla testo da elaborare" id="editor" spellcheck="false"></article>
<input accept=".txt,.md,.csv,.json,.html,.htm,.xml,.rtf,.log,text/*,application/json,application/xml" class="file-input" id="fileInput" type="file"/>
<button aria-label="Scegli un file di testo da elaborare" class="file-drop-panel" id="fileDropPanel" type="button">
<svg aria-hidden="true" viewbox="0 0 24 24"><path d="M14 2H7a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7Z"></path><path d="M14 2v5h5"></path><path d="M12 17V9"></path><path d="M9 12l3-3 3 3"></path></svg>
<span class="file-drop-title">Incolla, trascina o carica un testo</span>
<span class="file-drop-subtitle">Trascina qui un file testuale oppure clicca per cercarlo nel computer.</span>
</button>
<div aria-hidden="true" aria-live="polite" class="analysis-overlay" id="analysisOverlay"><div class="analysis-box"><span aria-hidden="true" class="spinner"></span><span>Analisi testo in corso...</span></div></div>
<button aria-label="Copia testo finale" class="final-copy-btn" id="finalCopyBtn" type="button"><svg aria-hidden="true" viewbox="0 0 24 24"><rect height="11" rx="2" width="11" x="8" y="8"></rect><path d="M5 15H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1"></path></svg><span>Copia testo finale</span></button>
</section>
    `;
  }
}

customElements.define("documio-editor-panel", DocumioEditorPanel);
