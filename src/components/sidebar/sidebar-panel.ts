export class DocumioSidebarPanel extends HTMLElement {
  connectedCallback(): void {
    if (this.dataset.ready === "true") return;
    this.dataset.ready = "true";
    this.innerHTML = `
<aside class="sidebar">
<div aria-hidden="false" class="analyze-gate" id="analyzeGate">
<div class="analyze-card">
<div class="gate-waiting">In attesa del testo da elaborare</div>
<button aria-label="Analizza testo con regex" class="analyze-btn" id="analyzeBtn" type="button"><svg aria-hidden="true" viewbox="0 0 24 24"><path d="M15 4l1.2 3.1L19 8.3l-2.8 1.2L15 12.5l-1.2-3-2.8-1.2 2.8-1.2L15 4Z"></path><path d="M6 14l.8 2.1L9 17l-2.2.9L6 20l-.8-2.1L3 17l2.2-.9L6 14Z"></path><path d="M19 14l.6 1.4L21 16l-1.4.6L19 18l-.6-1.4L17 16l1.4-.6L19 14Z"></path><path d="M4 20 20 4"></path></svg><span>Analizza con regex</span></button>
<button aria-label="Avvia revisione manuale" class="manual-review-btn" id="manualReviewBtn" type="button"><svg aria-hidden="true" viewbox="0 0 24 24"><path d="M12 20h9"></path><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"></path><path d="M14 6l4 4"></path></svg><span>Revisione manuale</span></button>
<div class="analyze-loading" role="status"><span aria-hidden="true" class="spinner"></span><span>Analisi testo in corso...</span></div>
<div class="analyze-hint">Scegli analisi regex oppure revisione manuale.</div>
</div>
</div>
<section class="card card-top">
<h2 class="title"><span class="dot"></span><span id="sideTitleText">Elaborazione</span></h2>
<div class="manual-controls">
<div class="metric"><textarea autocomplete="off" class="value selected-word empty" id="selectedWord" placeholder="Parola selezionata" rows="1"></textarea><div class="value"><span class="counter" id="occurrenceCount">0</span></div></div>
<div class="input-row"><textarea autocomplete="off" id="replaceInput" placeholder="Sostituisci con" rows="1"></textarea></div>
<div aria-live="polite" class="replace-message" id="replaceTooltip" role="status">Etichetta già usata in una sostituzione precedente.</div>
<div class="replace-row">
<label class="toggle"><input id="showColors" type="checkbox"/><span class="toggle-dot"></span><span>Etichette</span></label>
<div class="replace-action"><button class="btn-primary" disabled="" id="replaceBtn" type="button"><svg aria-hidden="true" viewbox="0 0 24 24"><path d="M7 7h10"></path><path d="M14 4l3 3-3 3"></path><path d="M17 17H7"></path><path d="M10 20l-3-3 3-3"></path></svg><span>Sostituisci</span></button></div>
</div>
</div>
</section>
<section class="card history-card">
<div class="history-scroll"><div class="history-list" id="historyList"></div></div>
<div class="history-footer" id="historyFooter">
<button aria-label="Analizza con regex" class="flow-copy-btn footer-analyze-btn" id="footerAnalyzeBtn" type="button"><svg aria-hidden="true" viewbox="0 0 24 24"><path d="M15 4l1.2 3.1L19 8.3l-2.8 1.2L15 12.5l-1.2-3-2.8-1.2 2.8-1.2L15 4Z"></path><path d="M6 14l.8 2.1L9 17l-2.2.9L6 20l-.8-2.1L3 17l2.2-.9L6 14Z"></path><path d="M4 20 20 4"></path></svg><span>Analizza con regex</span></button>
<button aria-label="Copia" class="flow-copy-btn" id="restoreBtn" type="button"><svg aria-hidden="true" viewbox="0 0 24 24"><rect height="11" rx="2" width="11" x="8" y="8"></rect><path d="M5 15H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1"></path></svg><span>Copia</span></button>
</div>
</section>
</aside>
    `;
  }
}

customElements.define("documio-sidebar-panel", DocumioSidebarPanel);
