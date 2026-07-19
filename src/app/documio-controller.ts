// @ts-nocheck

export function initializeDocumio(): void {
  const $ = (id) => document.getElementById(id);
      const els = Object.fromEntries(["editor","editorShell","fileInput","fileDropPanel","resizeHandle","selectedWord","occurrenceCount","replaceInput","replaceBtn","restoreBtn","footerAnalyzeBtn","historyFooter","historyList","clearHighlightsBtn","clearEditorBtn","showColors","replaceTooltip","finalCopyBtn","sideTitleText","analysisOverlay","analyzeGate","analyzeBtn","manualReviewBtn","labelTooltip"].map((id) => [id,$(id)]));
      const app = document.querySelector(".app");
      const state = { term:"", count:0, changes:[], originalHtml:null, tooltipTimer:null, resizing:false, used:new Set(), singleMark:null, footerMode:"copy", aiMode:false, finalMode:false, autoAnalyzing:false, analysisDone:false, colorOffset:0, reviewMode:null };
      const baseColors = [
        {key:"green",label:"Verde",bg:"#bbf7d0",text:"#14532d"},
        {key:"mint",label:"Menta",bg:"#99f6e4",text:"#134e4a"},
        {key:"lime",label:"Lime",bg:"#d9f99d",text:"#365314"},
        {key:"yellow",label:"Giallo",bg:"#fde68a",text:"#78350f"},
        {key:"amber",label:"Ambra",bg:"#fcd34d",text:"#78350f"},
        {key:"orange",label:"Arancio",bg:"#fed7aa",text:"#7c2d12"},
        {key:"red",label:"Rosso",bg:"#fecaca",text:"#7f1d1d"},
        {key:"rose",label:"Rosa scuro",bg:"#fecdd3",text:"#881337"},
        {key:"pink",label:"Rosa",bg:"#fbcfe8",text:"#831843"},
        {key:"purple",label:"Viola",bg:"#ddd6fe",text:"#4c1d95"},
        {key:"lavender",label:"Lavanda",bg:"#e9d5ff",text:"#581c87"},
        {key:"blue",label:"Azzurro",bg:"#bfdbfe",text:"#1e3a8a"},
        {key:"cyan",label:"Ciano",bg:"#a5f3fc",text:"#164e63"},
        {key:"teal",label:"Petrolio",bg:"#a7f3d0",text:"#064e3b"},
        {key:"gray",label:"Grigio",bg:"#d1d5db",text:"#1f2937"}
      ];
      const generatedColorCache = new Map();
      const registeredColorKeys = new Set();
      const dynamicColorStyle = document.createElement("style");
      dynamicColorStyle.id = "dynamic-label-colors";
      document.head.appendChild(dynamicColorStyle);
      const sensitiveRules = [
        // Modalità conservativa: solo pattern con formato forte e/o checksum.
        // Non rileva nomi, indirizzi, telefoni, date o parole comuni: riduce molto i falsi positivi.
        {type:"email", label:"email", priority:120, regex:/\b[A-Z0-9.!#$%&'*+\/?^_`{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, validate:validateEmail},
        {type:"codfisc", label:"cod fisc", priority:118, regex:/(^|[^A-Z0-9])[A-Z]{6}[0-9LMNPQRSTUV]{2}[A-EHLMPRST][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z](?![A-Z0-9])/gi, group:0, clean:cleanFiscalCodeMatch, validate:validateItalianFiscalCode},
        {type:"iban", label:"iban", priority:116, regex:/(^|[^A-Z0-9])((?:IT\s?\d{2}\s?[A-Z](?:[\s-]?\d){10}(?:[\s-]?[A-Z0-9]){12})|(?:[A-Z]{2}\d{2}[A-Z0-9]{11,30}))(?![A-Z0-9])/gi, group:2, clean:cleanIbanMatch, validate:validateIban},
        {type:"piva", label:"p iva", priority:114, regex:/(?:\bp\.?\s*iva\b|partita\s+iva|\bvat\b)\s*[:=]?\s*(?:IT\s*)?(\d{11})/gi, group:1, validate:validateItalianVat},
        {type:"piva", label:"p iva", priority:113, regex:/\bIT\s?\d{11}\b/gi, validate:validateItalianVat},
        {type:"carta", label:"carta", priority:112, regex:/\b(?:\d[ -]*?){13,19}\b/g, validate:validatePaymentCard},
        {type:"ip", label:"ip", priority:108, regex:/\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g},
        {type:"mac", label:"mac", priority:106, regex:/\b(?:[0-9A-F]{2}[:-]){5}[0-9A-F]{2}\b/gi},
        {type:"url", label:"url", priority:104, regex:/\b(?:https?:\/\/|www\.)[^\s<>"']+/gi, clean:cleanTrailingPunctuation, validate:validateUrl}
      ];
      const blockTags = new Set("ADDRESS ARTICLE ASIDE BLOCKQUOTE BR DD DIV DL DT FIELDSET FIGCAPTION FIGURE FOOTER FORM H1 H2 H3 H4 H5 H6 HEADER HR LI MAIN NAV OL P PRE SECTION TABLE TBODY TD TFOOT TH THEAD TR UL".split(" "));
      const normalizeText = (text) => text.replace(/\u00A0/g," ").replace(/\s+/g," ").trim();
      const normalizeKey = (text) => normalizeText(text).toLocaleLowerCase("it-IT");
      const isSingleWord = (text) => /^[\p{L}\p{N}_-]+$/u.test(text);
      const isWordChar = (char) => !!char && /^[\p{L}\p{N}_-]$/u.test(char);
      const clamp = (value,min,max) => Math.min(Math.max(value,min),max);
      const isSkippableMark = (node, includeReplacements=false, includeSelections=false) => {
        if (node.nodeType !== 1) return false;
        if (!includeSelections && node.matches?.("mark.selection")) return true;
        return !includeReplacements && node.matches?.("mark.replaced");
      };
      const wait = (ms=0) => new Promise((resolve) => setTimeout(resolve, ms));
      const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve));

      function cleanTrailingPunctuation(value){
        return value.replace(/[\s.,;:!?\)\]\}]+$/g, "").trim();
      }
      function cleanFiscalCodeMatch(value){
        return String(value || "")
          .toUpperCase()
          .replace(/^[^A-Z0-9]+|[^A-Z0-9]+$/g, "")
          .trim();
      }
      function cleanIbanMatch(value){
        return String(value || "")
          .toUpperCase()
          .replace(/^[^A-Z0-9]+|[^A-Z0-9]+$/g, "")
          .replace(/[\s.,;:!?\)\]\}]+$/g, "")
          .trim();
      }
      function luhnCheck(value){
        const digits = value.replace(/\D/g, "");
        if (digits.length < 13) return false;
        let sum = 0, doubleDigit = false;
        for (let i = digits.length - 1; i >= 0; i--) {
          let n = Number(digits[i]);
          if (doubleDigit) { n *= 2; if (n > 9) n -= 9; }
          sum += n;
          doubleDigit = !doubleDigit;
        }
        return sum % 10 === 0;
      }
      function validateEmail(value){
        const email = cleanTrailingPunctuation(String(value || "")).toLowerCase();
        if (email.length > 254 || !/^[^@\s]{1,64}@[^@\s]{1,253}$/.test(email)) return false;
        const [local, domain] = email.split("@");
        if (!local || !domain || domain.includes("..")) return false;
        return domain.split(".").every((part) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part)) && /[a-z]{2,}$/.test(domain);
      }
      function validateItalianFiscalCode(value){
        // Controllo conservativo sul formato del codice fiscale.
        // Non blocchiamo il match se il carattere di controllo è sbagliato:
        // in anonimizzazione conta che il testo abbia la forma di un CF.
        const code = String(value || "").toUpperCase().replace(/[\s-]/g, "");
        return /^[A-Z]{6}[0-9LMNPQRSTUV]{2}[A-EHLMPRST][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]$/.test(code);
      }
      function validateIban(value){
        // Controllo formale IBAN: paese + 2 cifre di controllo + corpo alfanumerico.
        // Non applichiamo MOD97 perché anche un IBAN scritto male va anonimizzato
        // se rispetta la struttura apparente di un IBAN.
        const iban = String(value || "").replace(/[\s-]/g, "").toUpperCase();
        if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(iban) || iban.length < 15 || iban.length > 34) return false;
        if (/^IT/.test(iban)) return /^IT\d{2}[A-Z]\d{10}[A-Z0-9]{12}$/.test(iban);
        return true;
      }
      function validateItalianVat(value){
        const digits = String(value || "").replace(/\D/g, "");
        if (!/^\d{11}$/.test(digits) || /^0{11}$/.test(digits)) return false;
        let sum = 0;
        for (let i = 0; i < 10; i++) {
          let n = Number(digits[i]);
          if (i % 2 === 1) { n *= 2; if (n > 9) n -= 9; }
          sum += n;
        }
        return ((10 - (sum % 10)) % 10) === Number(digits[10]);
      }
      function validatePaymentCard(value){
        const digits = String(value || "").replace(/\D/g, "");
        return /^\d{13,19}$/.test(digits) && !/^(\d)\1+$/.test(digits) && luhnCheck(digits);
      }
      function validateUrl(value){
        let url = cleanTrailingPunctuation(String(value || ""));
        if (/^www\./i.test(url)) url = `https://${url}`;
        try {
          const parsed = new URL(url);
          return ["http:","https:"].includes(parsed.protocol) && /\.[a-z]{2,}$/i.test(parsed.hostname);
        } catch { return false; }
      }
      function safeColorKey(key){
        return String(key || "green").replace(/[^a-z0-9_-]/gi, "-") || "green";
      }
      function generatedColor(index){
        const n = Math.max(0, Number(index) || 0);
        if (generatedColorCache.has(n)) return generatedColorCache.get(n);
        const hue = Math.round((n * 137.508 + 24) % 360);
        const saturation = 76 + (n % 3) * 6;
        const lightness = 84 + (n % 4) * 2;
        const color = {
          key:`auto-${n + 1}`,
          label:`Gradazione ${n + 1}`,
          bg:`hsl(${hue} ${saturation}% ${lightness}%)`,
          text:`hsl(${hue} 70% 22%)`
        };
        generatedColorCache.set(n,color);
        return color;
      }
      function colorAt(index){
        return index < baseColors.length ? baseColors[index] : generatedColor(index - baseColors.length);
      }
      function colorByKey(key){
        const safe = safeColorKey(key);
        const fixed = baseColors.find((item) => item.key === safe);
        if (fixed) return fixed;
        const auto = /^auto-(\d+)$/i.exec(safe);
        if (auto) return generatedColor(Number(auto[1]) - 1);
        let hash = 0;
        for (const char of safe) hash = ((hash << 5) - hash + char.charCodeAt(0)) | 0;
        const generated = generatedColor(Math.abs(hash) % 360);
        return { ...generated, key:safe, label:safe };
      }
      function ensureColorClass(key){
        const color = colorByKey(key);
        const safe = safeColorKey(color.key);
        if (registeredColorKeys.has(safe)) return safe;
        registeredColorKeys.add(safe);
        dynamicColorStyle.textContent += `
  .color-${safe}{background:${color.bg}!important;color:${color.text}!important}`;
        return safe;
      }
      function colorClass(color="green"){
        return `color-${ensureColorClass(color)}`;
      }
      function removeColorClasses(element){
        [...element.classList].forEach((name) => name.startsWith("color-") && element.classList.remove(name));
      }
      function colorOptionsCount(){
        return Math.max(baseColors.length, Math.min(180, state.changes.length + 18));
      }
      function colorOptions(){
        return Array.from({length:colorOptionsCount()}, (_,index) => colorAt(index));
      }
      baseColors.forEach(({key}) => ensureColorClass(key));

      function manualPanelEnabled(){
        return state.analysisDone && !state.aiMode && !state.finalMode && !state.autoAnalyzing;
      }
      function enterManualReview(){
        if (state.aiMode || state.finalMode || state.autoAnalyzing) return;
        if (!editorPlainText()) return showTooltip("Incolla prima un testo da revisionare.");
        state.analysisDone = true;
        state.reviewMode = "manual";
        clearSingleMode();
        unwrapMarks("mark.selection");
        hideReplaceTooltip();
        hideLabelTooltip();
        setSelectionState("",0,{syncInput:false});
        renderHistory();
        updateCopyButton();
      }
      function showAnalysisOverlay(show){
        state.autoAnalyzing = show;
        els.analysisOverlay.classList.toggle("is-visible", show);
        els.analysisOverlay.setAttribute("aria-hidden", show ? "false" : "true");
        els.editor.classList.toggle("is-analyzing", show);
        updateCopyButton();
      }
      function escapeHtml(value){
        return value.replace(/[&<>"']/g, (char) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
      }
      function setEditorPlainText(text){
        const normalized = (text || "").replace(/\r\n?/g, "\n");
        els.editor.innerHTML = normalized
          .split("\n")
          .map((line) => escapeHtml(line) || "<br>")
          .join("<br>");
      }
      function getTextForDetection(){
        return (els.editor.innerText || els.editor.textContent || "").replace(/\u00A0/g, " ").trim();
      }
      function detectionValueFromMatch(match, rule){
        const full = match[0] || "";
        let value = rule.group ? (match[rule.group] || "") : full;
        if (!value) return null;
        const rawValue = value;
        if (rule.clean) value = rule.clean(value);
        else value = value.trim();
        if (!value) return null;

        let relativeStart = full.indexOf(rawValue);
        if (relativeStart < 0) relativeStart = full.toLowerCase().indexOf(rawValue.toLowerCase());
        if (relativeStart < 0) {
          const compactRaw = rawValue.replace(/[^A-Z0-9]/gi, "");
          const compactValue = value.replace(/[^A-Z0-9]/gi, "");
          const lead = rawValue.search(/[A-Z0-9]/i);
          relativeStart = compactRaw === compactValue && lead > 0 ? lead : 0;
        }

        const leadingTrim = (rawValue.match(/^[^A-Z0-9]+/i)?.[0].length || 0);
        if (relativeStart === 0 && leadingTrim && full.slice(0, leadingTrim) === rawValue.slice(0, leadingTrim)) relativeStart = leadingTrim;

        const start = match.index + relativeStart;
        return { value, start, end:start + value.length };
      }
      function collectDetections(text){
        const found = [];
        sensitiveRules.forEach((rule) => {
          rule.regex.lastIndex = 0;
          let match;
          while ((match = rule.regex.exec(text)) !== null) {
            const item = detectionValueFromMatch(match, rule);
            if (!item) continue;
            if (rule.validate && !rule.validate(item.value)) continue;
            found.push({ ...item, type:rule.type, label:rule.label, priority:rule.priority });
            if (match[0] === "") rule.regex.lastIndex++;
          }
        });

        const accepted = [];
        found.sort((a,b) => b.priority - a.priority || (b.end-b.start) - (a.end-a.start) || a.start - b.start);
        found.forEach((item) => {
          const overlaps = accepted.some((used) => item.start < used.end && item.end > used.start);
          if (!overlaps) accepted.push(item);
        });
        accepted.sort((a,b) => a.start - b.start || b.priority - a.priority);
        return accepted;
      }
      function pickAutoColor(index, randomize){
        if (!randomize) return "green";
        const offset = state.colorOffset || 0;
        return colorAt(index + offset).key;
      }
      function resetForAutomaticAnalysis(keepColorFlag){
        exitFinalMode();
        clearSingleMode();
        unwrapMarks("mark.selection,mark.replaced");
        state.term = "";
        state.count = 0;
        state.changes = [];
        state.used.clear();
        state.originalHtml = null;
        state.colorOffset = keepColorFlag ? Math.floor(Math.random() * baseColors.length) : 0;
        els.replaceInput.value = "";
        els.selectedWord.value = "";
        hideReplaceTooltip();
        hideLabelTooltip();
        els.showColors.checked = keepColorFlag;
        document.body.classList.toggle("show-colors", keepColorFlag);
        resizeInput();
        setSelectionState("",0,{syncInput:false});
        setFooterButton("copy");
      }
      function applyAutomaticDetections({randomizeColors=false}={}){
        const text = getTextForDetection();
        const detections = collectDetections(text);
        if (!detections.length) {
          renderHistory();
          updateCopyButton();
          return 0;
        }

        if (state.originalHtml === null) state.originalHtml = els.editor.innerHTML;
        const nextByType = new Map();
        const seen = new Set();
        const unique = [];

        state.changes.forEach(({to}) => {
          const match = /^(.+?)_(\d+)$/.exec(normalizeText(to || ""));
          if (!match) return;
          const label = match[1];
          const index = Number(match[2]) || 0;
          nextByType.set(label, Math.max(nextByType.get(label) || 0, index));
        });

        detections.forEach((item) => {
          const key = `${item.type}:${normalizeKey(item.value)}`;
          if (seen.has(key)) return;
          seen.add(key);
          let next = (nextByType.get(item.label) || 0) + 1;
          while (state.used.has(normalizeKey(`${item.label}_${next}`))) next++;
          nextByType.set(item.label, next);
          unique.push({ ...item, replacement:`${item.label}_${next}` });
        });

        unique
          .slice()
          .sort((a,b) => normalizeText(b.value).length - normalizeText(a.value).length || b.priority - a.priority)
          .forEach((item,index) => {
            const changeId = `change-${Date.now()}-${Math.random().toString(36).slice(2)}`;
            const color = pickAutoColor(index, randomizeColors);
            const count = replaceOccurrences(item.value, item.replacement, changeId, color);
            if (!count) return;
            state.changes.push({id:changeId, from:item.value, to:item.replacement, count, color});
            state.used.add(normalizeKey(item.replacement));
          });

        renderHistory({scrollToEnd:true});
        updateCopyButton();
        return state.changes.length;
      }
      async function runAutomaticAnalysis(options={}){
        const preserveManual = options?.preserveManual === true;
        if (state.aiMode || state.finalMode || state.autoAnalyzing) return;
        if (!getTextForDetection()) return showTooltip("Incolla prima un testo da analizzare.");
        const keepColorFlag = els.showColors.checked;
        state.reviewMode = "auto";
        if (preserveManual) {
          clearSingleMode();
          unwrapMarks("mark.selection");
          hideReplaceTooltip();
          hideLabelTooltip();
          setSelectionState("",0,{syncInput:false});
        } else {
          resetForAutomaticAnalysis(keepColorFlag);
          state.reviewMode = "auto";
        }
        updateCopyButton();
        showAnalysisOverlay(true);
        await nextFrame();
        await wait(180);
        const before = state.changes.length;
        const count = applyAutomaticDetections({randomizeColors:keepColorFlag});
        await wait(count > before ? 180 : 120);
        state.analysisDone = true;
        state.reviewMode = "auto";
        showAnalysisOverlay(false);
        if (count <= before) showTooltip("Nessun dato verificabile rilevato dalle regex conservative.");
      }

      function resizeTextarea(input, maxHeight=140){
        input.style.height = "auto";
        input.style.height = `${Math.min(input.scrollHeight, maxHeight)}px`;
      }
      function resizeInput(){
        resizeTextarea(els.replaceInput, 140);
      }
      function resizeSelectedWord(){
        resizeTextarea(els.selectedWord, 86);
      }
      function updateEditorCaret(){
        els.editor.classList.toggle("has-text", !!editorPlainText());
      }
      function setEditorEditable(isEditable){
        els.editor.setAttribute("contenteditable", isEditable ? "true" : "false");
        els.editor.classList.toggle("is-readonly", !isEditable);
      }
      function lockAiEditorIfNeeded(){
        if (!state.aiMode) return;
        setEditorEditable(!editorPlainText());
      }
      function blockAiTextEdit(event){
        if (!state.aiMode || !editorPlainText()) return false;
        event.preventDefault();
        showTooltip("In questa fase il testo AI non è modificabile.");
        return true;
      }
      function setSelectionState(term="", count=0, {syncInput=true}={}){
        state.term = term;
        state.count = count;
        if (syncInput) els.selectedWord.value = term;
        els.selectedWord.classList.toggle("empty", !term);
        resizeSelectedWord();
        els.occurrenceCount.textContent = count;
        updateReplaceButton();
      }
      function clearSingleMode(){
        els.editor.querySelectorAll("mark.replaced.is-active").forEach((mark) => mark.classList.remove("is-active"));
        state.singleMark = null;
      }
      function clearHighlights(){
        clearSingleMode();

        Array.from(els.editor.querySelectorAll("mark.selection")).forEach((mark) => {
          mark.replaceWith(document.createTextNode(mark.textContent || ""));
        });

        els.editor.normalize();

        const selection = window.getSelection();
        if (selection) selection.removeAllRanges();

        hideReplaceTooltip();
        hideLabelTooltip();
        els.selectedWord.value = "";
        setSelectionState("", 0, {syncInput:false});
      }
      function recomputeUsed(){
        state.used = new Set(state.changes.map(({to}) => normalizeKey(to)));
      }
      function scrollHistoryToEnd(){
        requestAnimationFrame(() => {
          els.historyList.scrollTop = els.historyList.scrollHeight;
        });
      }
      function textContainsNormalizedTerm(text,term){
        const haystack = normalizeText(text).toLocaleLowerCase("it-IT");
        const target = normalizeText(term).toLocaleLowerCase("it-IT");
        if (!haystack || !target) return false;
        const singleWord = isSingleWord(target);
        for (let index=0; index <= haystack.length;) {
          const found = haystack.indexOf(target, index);
          if (found === -1) return false;
          const end = found + target.length;
          if (!singleWord || (!isWordChar(haystack[found - 1]) && !isWordChar(haystack[end]))) return true;
          index = found + Math.max(target.length,1);
        }
        return false;
      }
      function replacementExistsInEditor(replacement){
        const value = normalizeText(replacement);
        if (!value) return false;
        const {text} = buildSearchMap({includeReplacements:true, includeSelections:true});
        return textContainsNormalizedTerm(text,value);
      }
      function replacementValidation(replacement=els.replaceInput.value.trim()){
        if (!replacement) return {ok:false, reason:"empty"};
        const key = normalizeKey(replacement);
        if (state.used.has(key)) {
          return {ok:false, reason:"used", message:"Etichetta già usata in una sostituzione precedente."};
        }
        if (replacementExistsInEditor(replacement)) {
          return {ok:false, reason:"text", message:"Parola già presente nel testo: scegli una sostituzione diversa."};
        }
        return {ok:true, reason:"ok"};
      }
      function updateReplaceButton(){
        const replacement = els.replaceInput.value.trim();
        const valid = !!state.term && !!state.count && replacementValidation(replacement).ok;
        els.replaceBtn.disabled = !valid;
      }
      function positionReplaceTooltip(){
        if (!els.replaceTooltip.classList.contains("is-visible")) return;
        const field = els.replaceInput.getBoundingClientRect();
        const tip = els.replaceTooltip.getBoundingClientRect();
        const gap = 12, pad = 14;
        const left = Math.max(pad, field.left - tip.width - gap);
        const top = clamp(field.top + field.height / 2 - tip.height / 2, pad, window.innerHeight - pad - tip.height);
        els.replaceTooltip.style.left = `${left}px`;
        els.replaceTooltip.style.top = `${top}px`;
      }
      function showTooltip(message="Etichetta già usata in una sostituzione precedente.", variant="default"){
        els.replaceTooltip.innerHTML = "";
        const title = document.createElement("span");
        title.className = "replace-tooltip-title";
        title.textContent = variant === "text" ? "Già presente" : "Etichetta duplicata";
        const value = document.createElement("span");
        value.className = "replace-tooltip-value";
        value.textContent = message;
        els.replaceTooltip.append(title,value);
        els.replaceTooltip.classList.add("is-visible");
        clearTimeout(state.tooltipTimer);
        requestAnimationFrame(positionReplaceTooltip);
      }
      function hideReplaceTooltip(){
        clearTimeout(state.tooltipTimer);
        els.replaceTooltip.classList.remove("is-visible");
      }
      function validateReplacementInput({show=false}={}){
        const replacement = els.replaceInput.value.trim();
        const validation = replacementValidation(replacement);
        if (show && replacement && state.term && state.count && !validation.ok && validation.reason !== "empty") {
          showTooltip(validation.message, validation.reason === "text" ? "text" : "default");
        } else if (validation.ok || !replacement) {
          hideReplaceTooltip();
        }
        updateReplaceButton();
        return validation;
      }
      function unwrapElement(element){
        const fragment = document.createDocumentFragment();
        while (element.firstChild) fragment.appendChild(element.firstChild);
        element.replaceWith(fragment);
      }
      function unwrapMarks(selector){
        els.editor.querySelectorAll(selector).forEach(unwrapElement);
        els.editor.normalize();
      }
      function getSelectionInEditor(){
        const selection = window.getSelection();
        return selection?.rangeCount && els.editor.contains(selection.getRangeAt(0).commonAncestorContainer) ? selection : null;
      }
      function protectedMarkFrom(node){
        if (!node) return null;
        const element = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement;
        return element?.closest?.("mark.replaced") || null;
      }
      function deepestLast(node){
        while (node?.lastChild) node = node.lastChild;
        return node;
      }
      function deepestFirst(node){
        while (node?.firstChild) node = node.firstChild;
        return node;
      }
      function previousNodeFromPosition(container, offset){
        if (container.nodeType === Node.TEXT_NODE && offset > 0) return null;
        let node;
        if (container.nodeType === Node.TEXT_NODE) node = container;
        else if (offset > 0) return deepestLast(container.childNodes[offset - 1]);
        else node = container;

        while (node && node !== els.editor) {
          if (node.previousSibling) return deepestLast(node.previousSibling);
          node = node.parentNode;
        }
        return null;
      }
      function nextNodeFromPosition(container, offset){
        if (container.nodeType === Node.TEXT_NODE && offset < (container.nodeValue || "").length) return null;
        let node;
        if (container.nodeType === Node.TEXT_NODE) node = container;
        else if (offset < container.childNodes.length) return deepestFirst(container.childNodes[offset]);
        else node = container;

        while (node && node !== els.editor) {
          if (node.nextSibling) return deepestFirst(node.nextSibling);
          node = node.parentNode;
        }
        return null;
      }
      function rangeIntersectsProtected(range){
        if (protectedMarkFrom(range.startContainer) || protectedMarkFrom(range.endContainer)) return true;
        return Array.from(els.editor.querySelectorAll("mark.replaced")).some((mark) => {
          try { return range.intersectsNode(mark); } catch { return false; }
        });
      }
      function adjacentProtectedMark(range, direction){
        const node = direction < 0
          ? previousNodeFromPosition(range.startContainer, range.startOffset)
          : nextNodeFromPosition(range.startContainer, range.startOffset);
        return protectedMarkFrom(node);
      }
      function editTouchesProtected(inputType=""){
        const selection = getSelectionInEditor();
        if (!selection) return false;
        const range = selection.getRangeAt(0);

        if (!range.collapsed) return rangeIntersectsProtected(range);
        if (protectedMarkFrom(range.startContainer)) return true;

        if (/delete|backspace/i.test(inputType)) {
          const direction = /backward|backspace/i.test(inputType) ? -1 : /forward|delete/i.test(inputType) ? 1 : 0;
          return !!direction && !!adjacentProtectedMark(range, direction);
        }

        return false;
      }
      function preventProtectedEdit(event){
        const inputType = event.inputType || event.key || "";
        if (!editTouchesProtected(inputType)) return;
        event.preventDefault();
        showTooltip("Etichetta protetta: non modificabile direttamente.");
      }
      function pushSpace(chars,map,anchor){
        if (!chars.length || chars.at(-1) === " ") return;
        const offset = anchor?.nodeValue?.length || 0;
        chars.push(" ");
        map.push({node:anchor,start:offset,end:offset,virtual:true});
      }
      function buildSearchMap({includeReplacements=false, includeSelections=false}={}){
        const chars = [], map = [], nodes = [];
        let lastTextNode = null;
        const walk = (node) => {
          if (isSkippableMark(node, includeReplacements, includeSelections)) return;
          if (node.nodeType === Node.TEXT_NODE) {
            const value = node.nodeValue || "";
            if (!value.trim()) return;
            nodes.push(node);
            for (let offset=0; offset<value.length;) {
              const char = value[offset];
              const step = char.codePointAt(0) > 0xffff ? 2 : 1;
              if (/\s/.test(char)) pushSpace(chars,map,node);
              else {
                chars.push(value.slice(offset, offset + step));
                map.push({node,start:offset,end:offset + step});
              }
              offset += step;
            }
            lastTextNode = node;
            return;
          }
          if (node.nodeType !== Node.ELEMENT_NODE) return;
          const tag = node.tagName;
          const block = blockTags.has(tag);
          if (tag === "BR") return pushSpace(chars,map,lastTextNode);
          if (block) pushSpace(chars,map,lastTextNode);
          node.childNodes.forEach(walk);
          if (block) pushSpace(chars,map,lastTextNode);
        };
        els.editor.childNodes.forEach(walk);
        return { text:chars.join(""), map, nodes };
      }
      function findMatches(term, options={}){
        const needle = normalizeText(term);
        if (!needle) return {matches:[], nodes:[]};
        const {text,map,nodes} = buildSearchMap(options);
        const haystack = text.toLocaleLowerCase("it-IT");
        const target = needle.toLocaleLowerCase("it-IT");
        const matches = [];
        const singleWord = isSingleWord(needle);
        for (let index=0; index <= haystack.length;) {
          const found = haystack.indexOf(target, index);
          if (found === -1) break;
          const end = found + target.length;
          if ((!singleWord || (!isWordChar(text[found - 1]) && !isWordChar(text[end]))) && map[found] && map[end - 1]) {
            matches.push({start:map[found], end:map[end - 1]});
          }
          index = found + Math.max(target.length,1);
        }
        return {matches,nodes};
      }
      function wrapSegment(node,start,end,className){
        if (!node?.parentNode || start >= end) return;
        let target = node;
        if (end < target.nodeValue.length) target.splitText(end);
        if (start > 0) target = target.splitText(start);
        const mark = document.createElement("mark");
        mark.className = className;
        target.parentNode.insertBefore(mark,target);
        mark.appendChild(target);
      }
      function highlightOccurrences(term){
        unwrapMarks("mark.selection");
        const {matches,nodes} = findMatches(term);
        if (!matches.length) return 0;
        const nodeIndex = new Map(nodes.map((node,index) => [node,index]));
        matches.slice().reverse().forEach(({start,end}) => {
          const from = nodeIndex.get(start.node), to = nodeIndex.get(end.node);
          if (from === undefined || to === undefined) return;
          for (let index=to; index>=from; index--) {
            const node = nodes[index];
            wrapSegment(node, index === from ? start.start : 0, index === to ? end.end : node.nodeValue.length, "selection");
          }
        });
        return matches.length;
      }
      function resolve(point){
        if (!point.virtual) return point;
        const offset = point.node?.nodeValue?.length || 0;
        return {node:point.node,start:offset,end:offset};
      }
      function setupReplacementMark(mark,{changeId,color="green",original="",replacement=""}){
        removeColorClasses(mark);
        mark.className = `replaced ${colorClass(color)}`;
        mark.setAttribute("contenteditable", "false");
        mark.title = original ? `Originale: ${original}` : "";
        mark.setAttribute("aria-label", original ? `${replacement || mark.textContent}. Originale: ${original}` : `${replacement || mark.textContent}`);
        Object.assign(mark.dataset,{changeId,color:ensureColorClass(color),original,replacement});
        return mark;
      }

      function replaceOccurrences(term,replacement,changeId,color="green"){
        unwrapMarks("mark.selection");
        const {matches} = findMatches(term);
        matches.slice().reverse().forEach(({start,end}) => {
          const range = document.createRange();
          const a = resolve(start), b = resolve(end);
          range.setStart(a.node,a.start);
          range.setEnd(b.node,b.end);
          const mark = document.createElement("mark");
          setupReplacementMark(mark,{changeId,color,original:term,replacement});
          mark.textContent = replacement;
          range.extractContents();
          range.insertNode(mark);
          range.detach();
        });
        return matches.length;
      }
      function colorMenu(changeId){
        const menu = document.createElement("span");
        menu.className = "color-menu";
        colorOptions().forEach(({key,label}) => {
          const button = document.createElement("button");
          button.type = "button";
          button.className = `color-option ${colorClass(key)}`;
          button.dataset.changeId = changeId;
          button.dataset.colorChoice = ensureColorClass(key);
          button.title = label;
          button.setAttribute("aria-label", label);
          menu.appendChild(button);
        });
        return menu;
      }
      function editorPlainText(){
        return normalizeText(els.editor.innerText || els.editor.textContent || "");
      }
      function editorTextForCopy(){
        return (els.editor.innerText || els.editor.textContent || "").trim();
      }
      function editorHtmlForCopy(){
        const clone = els.editor.cloneNode(true);
        clone.querySelectorAll("mark").forEach((mark) => mark.replaceWith(document.createTextNode(mark.textContent || "")));
        return clone.innerHTML;
      }
      function fallbackCopyHtml(html, text){
        const helper = document.createElement("div");
        helper.contentEditable = "true";
        helper.innerHTML = html || text.replace(/\n/g,"<br>");
        helper.style.cssText = "position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;overflow:hidden;white-space:pre-wrap";
        document.body.appendChild(helper);
        const range = document.createRange();
        range.selectNodeContents(helper);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        const ok = document.execCommand("copy");
        selection.removeAllRanges();
        helper.remove();
        return ok || fallbackCopy(text);
      }
      async function copyEditorContent(){
        const text = editorTextForCopy();
        if (!text) return false;
        const html = editorHtmlForCopy();
        try {
          if (navigator.clipboard?.write && window.ClipboardItem) {
            await navigator.clipboard.write([new ClipboardItem({
              "text/html": new Blob([html], {type:"text/html"}),
              "text/plain": new Blob([text], {type:"text/plain"})
            })]);
            return true;
          }
        } catch {}

        if (fallbackCopyHtml(html, text)) return true;

        try {
          if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
          }
        } catch {}

        return fallbackCopy(text);
      }
      const footerViews = {
        copy: {
          text: "Copia",
          icon: `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="11" height="11" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v1"></path></svg>`
        },
        copied: {
          text: "Testo copiato",
          icon: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"></path></svg>`
        },
        restore: {
          text: "Sostituisci con valori iniziali",
          icon: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h9a4 4 0 0 1 0 8H8"></path><path d="M10 4 7 7l3 3"></path><path d="M17 20l3-3-3-3"></path><path d="M20 17H9a4 4 0 0 1-4-4"></path></svg>`
        },
        error: {
          text: "Copia non riuscita",
          icon: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 9v4"></path><path d="M12 17h.01"></path><path d="M10.3 4.3 2.8 17.3A2 2 0 0 0 4.5 20h15a2 2 0 0 0 1.7-2.7L13.7 4.3a2 2 0 0 0-3.4 0Z"></path></svg>`
        }
      };
      function setFooterButton(mode="copy"){
        state.footerMode = mode;
        const view = footerViews[mode] || footerViews.copy;
        els.restoreBtn.innerHTML = `${view.icon}<span>${view.text}</span>`;
        els.restoreBtn.classList.toggle("is-copied", mode === "copied");
        els.restoreBtn.classList.toggle("is-restore", mode === "restore");
        updateCopyButton();
      }
      function updateAnalyzeButton(){
        if (!els.analyzeBtn || !els.analyzeGate) return;
        const hasText = !!editorPlainText();
        const shouldHide = state.analysisDone || state.aiMode || state.finalMode;
        els.analyzeGate.classList.toggle("is-hidden", shouldHide);
        els.analyzeGate.classList.toggle("is-empty", !hasText && !shouldHide);
        els.analyzeGate.classList.toggle("is-loading", state.autoAnalyzing);
        els.analyzeGate.setAttribute("aria-hidden", shouldHide ? "true" : "false");
        const disabled = shouldHide || state.autoAnalyzing || !hasText;
        els.analyzeBtn.disabled = disabled;
        if (els.manualReviewBtn) els.manualReviewBtn.disabled = disabled;
      }
      function updateReviewUi(){
        const hasText = !!editorPlainText();
        const showFooterAnalyze = state.reviewMode === "manual" && state.analysisDone && !state.aiMode && !state.finalMode && hasText;
        els.historyFooter?.classList.toggle("has-footer-analyze", !!showFooterAnalyze);
        if (els.footerAnalyzeBtn) els.footerAnalyzeBtn.disabled = !showFooterAnalyze || state.autoAnalyzing;
        els.editorShell?.classList.toggle("file-empty", !hasText && !state.aiMode && !state.finalMode && !state.autoAnalyzing);
      }
      function updateCopyButton(){
        updateEditorCaret();
        const hasText = !!editorPlainText();
        updateAnalyzeButton();
        updateReviewUi();
        if (state.footerMode === "restore") {
          els.restoreBtn.disabled = !hasText || !state.changes.length;
          return;
        }
        els.restoreBtn.disabled = state.footerMode === "copied" ? false : !hasText;
      }
      function fallbackCopy(text){
        const helper = document.createElement("textarea");
        helper.value = text;
        helper.setAttribute("readonly", "");
        helper.style.cssText = "position:fixed;left:-9999px;top:-9999px";
        document.body.appendChild(helper);
        helper.select();
        const ok = document.execCommand("copy");
        helper.remove();
        return ok;
      }
      function enterAiMode(){
        state.aiMode = true;
        state.finalMode = false;
        clearSingleMode();
        unwrapMarks("mark.selection");
        document.body.classList.add("ai-mode");
        document.body.classList.remove("final-mode","show-colors");
        els.sideTitleText.textContent = "Riepilogo sostituzioni";
        lockAiEditorIfNeeded();
        els.showColors.checked = false;
        els.selectedWord.value = "";
        els.replaceInput.value = "";
        resizeInput();
        setSelectionState("",0,{syncInput:false});
        renderHistory();
      }
      function clearEditorAfterCopy(){
        els.editor.innerHTML = "";
        els.editor.dataset.placeholder = "Incolla elaborato dall'AI";
        enterAiMode();
        updateCopyButton();
      }
      async function copyText(){
        if (!editorPlainText()) return;
        const copied = await copyEditorContent();
        if (!copied) {
          setFooterButton("error");
          setTimeout(() => setFooterButton("copy"), 1600);
          return;
        }
        setFooterButton("copied");
        clearEditorAfterCopy();
        setTimeout(() => setFooterButton("restore"), 900);
      }
      function highlightAiLabels(){
        if (!state.aiMode || !editorPlainText()) return;
        unwrapMarks("mark.selection");
        const ordered = state.changes.slice().sort((a,b) => normalizeText(b.to).length - normalizeText(a.to).length);

        ordered.forEach((change) => {
          const {matches} = findMatches(change.to,{includeReplacements:false});
          matches.slice().reverse().forEach(({start,end}) => {
            const range = document.createRange();
            const a = resolve(start), b = resolve(end);
            range.setStart(a.node,a.start);
            range.setEnd(b.node,b.end);

            const mark = document.createElement("mark");
            setupReplacementMark(mark,{
              changeId: change.id,
              color: change.color || "green",
              original: change.from,
              replacement: change.to
            });

            mark.appendChild(range.extractContents());
            range.insertNode(mark);
            range.detach();
          });
        });
      }
      function replacePlainOccurrences(term,replacement){
        unwrapMarks("mark.selection");
        const {matches} = findMatches(term,{includeReplacements:true});
        matches.slice().reverse().forEach(({start,end}) => {
          const range = document.createRange();
          const a = resolve(start), b = resolve(end);
          const startMark = protectedMarkFrom(a.node);
          const endMark = protectedMarkFrom(b.node);

          if (startMark && startMark === endMark && normalizeKey(startMark.textContent || "") === normalizeKey(term)) {
            startMark.replaceWith(document.createTextNode(replacement));
            return;
          }

          range.setStart(a.node,a.start);
          range.setEnd(b.node,b.end);
          range.extractContents();
          range.insertNode(document.createTextNode(replacement));
          range.detach();
        });
        if (matches.length) els.editor.normalize();
        return matches.length;
      }
      function enterFinalMode(){
        state.finalMode = true;
        state.aiMode = false;
        clearSingleMode();
        unwrapMarks("mark.selection");
        document.body.classList.add("final-mode");
        document.body.classList.remove("ai-mode","show-colors");
        els.sideTitleText.textContent = "Riepilogo sostituzioni";
        setEditorEditable(true);
        els.showColors.checked = false;
        els.selectedWord.value = "";
        els.replaceInput.value = "";
        resizeInput();
        setSelectionState("",0,{syncInput:false});
        renderHistory();
      }
      function exitFinalMode(){
        state.finalMode = false;
        state.aiMode = false;
        document.body.classList.remove("final-mode","ai-mode","show-colors");
        els.sideTitleText.textContent = "Elaborazione";
        setEditorEditable(true);
        els.showColors.checked = false;
      }
      function restoreInitialValues(){
        if (!state.changes.length || !editorPlainText()) return;
        clearSingleMode();
        hideLabelTooltip();
        const ordered = state.changes.slice().sort((a,b) => normalizeText(b.to).length - normalizeText(a.to).length);
        let total = 0;
        ordered.forEach((change) => {
          total += replacePlainOccurrences(change.to, change.from);
        });
        if (!total) {
          showTooltip("Nessuna etichetta trovata nel testo.");
          return;
        }
        state.originalHtml = null;
        enterFinalMode();
      }
      function undoChange(changeId){
        const change = state.changes.find((item) => item.id === changeId);
        if (!change) return;
        clearSingleMode();
        hideLabelTooltip();
        unwrapMarks("mark.selection");
        els.editor.querySelectorAll(`mark.replaced[data-change-id="${CSS.escape(changeId)}"]`).forEach((mark) => {
          mark.replaceWith(document.createTextNode(mark.dataset.original || change.from || mark.textContent || ""));
        });
        els.editor.normalize();
        state.changes = state.changes.filter((item) => item.id !== changeId);
        recomputeUsed();
        setSelectionState();
        renderHistory();
        updateCopyButton();
      }
      function makeWordTag(text,className,color=""){
        const tag = document.createElement("span");
        tag.className = className;
        if (color) tag.classList.add(colorClass(color));
        tag.textContent = text;
        return tag;
      }
      function makeArrow(className=""){
        const arrow = document.createElement("div");
        arrow.className = `arrow${className ? " " + className : ""}`;
        return arrow;
      }
      function renderHistory({scrollToEnd=false}={}){
        els.historyList.textContent = "";
        updateCopyButton();
        if (!state.changes.length) {
          const empty = document.createElement("div");
          empty.className = "history-empty";
          empty.textContent = "Nessuna sostituzione effettuata.";
          els.historyList.appendChild(empty);
          return;
        }
        const frag = document.createDocumentFragment();
        state.changes.forEach(({id,from,to,count,color="green"}) => {
          const item = document.createElement("div");
          item.className = "history-item";

          if (state.finalMode || state.aiMode) {
            const summary = document.createElement("div");
            summary.className = `history-summary${state.aiMode ? " is-ai" : ""}`;
            const countEl = document.createElement("div");
            countEl.className = "history-count";
            countEl.textContent = count;

            const originalA = makeWordTag(from,"history-word history-original step-b");
            const modifiedA = makeWordTag(to,"history-word step-a",color);
            const arrowA = makeArrow("arrow-a");
            arrowA.setAttribute("aria-hidden","true");

            if (state.aiMode) {
              summary.append(modifiedA,arrowA,originalA,countEl);
            } else {
              const originalB = makeWordTag(from,"history-word history-original step-c");
              const modifiedB = makeWordTag(to,"history-word step-d",color);
              const arrowB = makeArrow("arrow-b");
              arrowB.setAttribute("aria-hidden","true");
              summary.append(modifiedA,arrowA,originalA,originalB,arrowB,modifiedB,countEl);
            }

            item.appendChild(summary);
            frag.appendChild(item);
            return;
          }

          const line = document.createElement("div");
          line.className = "history-line";
          const fromCell = document.createElement("div"), arrow = makeArrow(), toCell = document.createElement("div"), counter = document.createElement("div");
          fromCell.className = "history-cell";
          arrow.dataset.undoChangeId = id;
          arrow.dataset.tooltip = "Ripristina";
          arrow.setAttribute("role","button");
          arrow.setAttribute("tabindex","0");
          arrow.setAttribute("aria-label","Ripristina questa sostituzione");
          toCell.className = "history-cell history-replacement-cell";
          counter.className = "history-count";
          counter.textContent = count;
          const fromTag = makeWordTag(from,"history-word history-original"), toTag = makeWordTag(to,"history-word",color), picker = document.createElement("span"), trigger = document.createElement("button");
          picker.className = "color-picker";
          trigger.type = "button";
          trigger.className = `color-trigger ${colorClass(color)}`;
          trigger.title = "Cambia colore";
          trigger.setAttribute("aria-label","Cambia colore sostituzione");
          picker.append(trigger,colorMenu(id));
          fromCell.appendChild(fromTag);
          toCell.append(toTag,picker);
          line.append(fromCell,arrow,toCell,counter);
          item.appendChild(line);
          frag.appendChild(item);
        });
        els.historyList.appendChild(frag);
        if (scrollToEnd) scrollHistoryToEnd();
      }
      function applyColor(changeId,color){
        const change = state.changes.find((item) => item.id === changeId);
        if (!change) return;
        const safe = ensureColorClass(color);
        els.editor.querySelectorAll(`mark.replaced[data-change-id="${CSS.escape(changeId)}"]`).forEach((mark) => {
          removeColorClasses(mark);
          mark.classList.add(`color-${safe}`);
          mark.dataset.color = safe;
        });
        change.color = safe;
        renderHistory();
      }
      function labelTooltipText(mark){
        const original = mark?.dataset?.original || "";
        if (!original) return "";
        return original;
      }
      function positionLabelTooltip(event){
        if (!els.labelTooltip.classList.contains("is-visible")) return;
        const pad = 14;
        const rect = els.labelTooltip.getBoundingClientRect();
        let left = event.clientX;
        let top = event.clientY - 14;
        left = clamp(left, pad + rect.width / 2, window.innerWidth - pad - rect.width / 2);
        top = Math.max(pad + rect.height, top);
        els.labelTooltip.style.left = `${left}px`;
        els.labelTooltip.style.top = `${top}px`;
      }
      function showLabelTooltip(mark,event){
        const original = labelTooltipText(mark);
        if (!original) return hideLabelTooltip();
        els.labelTooltip.innerHTML = "";
        const title = document.createElement("span");
        title.className = "label-tooltip-title";
        title.textContent = "Valore originale";
        const value = document.createElement("span");
        value.className = "label-tooltip-value";
        value.textContent = original;
        els.labelTooltip.append(title,value);
        els.labelTooltip.setAttribute("aria-hidden", "false");
        els.labelTooltip.classList.add("is-visible");
        positionLabelTooltip(event);
      }
      function showSimpleTooltip(text,event){
        if (!text) return hideLabelTooltip();
        els.labelTooltip.innerHTML = "";
        const value = document.createElement("span");
        value.className = "label-tooltip-value";
        value.textContent = text;
        els.labelTooltip.append(value);
        els.labelTooltip.setAttribute("aria-hidden", "false");
        els.labelTooltip.classList.add("is-visible");
        positionLabelTooltip(event);
      }
      function hideLabelTooltip(){
        els.labelTooltip.classList.remove("is-visible");
        els.labelTooltip.setAttribute("aria-hidden", "true");
      }
      function handleLabelTooltipOver(event){
        const mark = event.target.closest?.("mark.replaced");
        if (!mark || !els.editor.contains(mark)) return;
        showLabelTooltip(mark,event);
      }
      function handleLabelTooltipMove(event){
        const mark = event.target.closest?.("mark.replaced");
        if (!mark || !els.editor.contains(mark)) return hideLabelTooltip();
        positionLabelTooltip(event);
      }
      function handleLabelTooltipOut(event){
        const mark = event.target.closest?.("mark.replaced");
        if (!mark || !els.editor.contains(mark)) return;
        if (event.relatedTarget && mark.contains(event.relatedTarget)) return;
        hideLabelTooltip();
      }
      function handleArrowTooltipOver(event){
        const arrow = event.target.closest?.("[data-undo-change-id]");
        if (!arrow || !els.historyList.contains(arrow)) return;
        showSimpleTooltip(arrow.dataset.tooltip || "Ripristina", event);
      }
      function handleArrowTooltipMove(event){
        const arrow = event.target.closest?.("[data-undo-change-id]");
        if (!arrow || !els.historyList.contains(arrow)) return hideLabelTooltip();
        positionLabelTooltip(event);
      }
      function handleArrowTooltipOut(event){
        const arrow = event.target.closest?.("[data-undo-change-id]");
        if (!arrow || !els.historyList.contains(arrow)) return;
        if (event.relatedTarget && arrow.contains(event.relatedTarget)) return;
        hideLabelTooltip();
      }

      function selectionTouchesReplaced(selection){
        if (!selection?.rangeCount) return false;
        const range = selection.getRangeAt(0);
        return rangeIntersectsProtected(range);
      }
      function blockReplacedSelection(event){
        const mark = event.target.closest?.("mark.replaced");
        if (!mark || !els.editor.contains(mark)) return;
        event.preventDefault();
        clearSingleMode();
        requestAnimationFrame(() => window.getSelection()?.removeAllRanges());
      }
      function handleSelection(){
        if (!manualPanelEnabled()) return;
        const selection = getSelectionInEditor();
        if (!selection) return;
        if (selectionTouchesReplaced(selection)) {
          selection.removeAllRanges();
          clearSingleMode();
          return;
        }
        const selectedText = normalizeText(selection.toString());
        if (!selectedText) return;
        clearSingleMode();
        const count = highlightOccurrences(selectedText);
        setSelectionState(selectedText,count);
        selection.removeAllRanges();
        if (count) setTimeout(() => els.replaceInput.focus(), 0);
      }
      function selectTypedTerm({focusReplacement=false}={}){
        if (!manualPanelEnabled()) return;
        clearSingleMode();
        resizeSelectedWord();
        const term = normalizeText(els.selectedWord.value);
        if (!term) {
          unwrapMarks("mark.selection");
          setSelectionState("",0,{syncInput:false});
          return;
        }
        const count = highlightOccurrences(term);
        setSelectionState(term,count,{syncInput:false});
        if (focusReplacement && count) els.replaceInput.focus();
      }
      function doReplace(){
        if (!manualPanelEnabled()) return;
        const replacement = els.replaceInput.value.trim();
        if (!state.term || !replacement) return;

        const validation = replacementValidation(replacement);
        if (!validation.ok) return showTooltip(validation.message, validation.reason === "text" ? "text" : "default");
        const key = normalizeKey(replacement);
        if (state.originalHtml === null) {
          unwrapMarks("mark.selection");
          state.originalHtml = els.editor.innerHTML;
        }
        const changeId = `change-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        const color = els.showColors.checked ? pickAutoColor(state.changes.length, true) : "green";
        const count = replaceOccurrences(state.term,replacement,changeId,color);
        if (!count) return;
        state.changes.push({id:changeId,from:state.term,to:replacement,count,color});
        state.used.add(key);
        els.replaceInput.value = "";
        resizeInput();
        setSelectionState();
        renderHistory({scrollToEnd:true});
        updateCopyButton();
      }
      function clearEditorInCurrentStep(){
        state.analysisDone = false;
        state.reviewMode = null;
        clearSingleMode();
        unwrapMarks("mark.selection");
        els.editor.innerHTML = "";
        setEditorEditable(true);
        hideReplaceTooltip();
        hideLabelTooltip();
        els.selectedWord.value = "";
        els.replaceInput.value = "";
        resizeInput();
        setSelectionState("",0,{syncInput:false});

        if (state.aiMode) {
          els.editor.dataset.placeholder = "Incolla elaborato dall'AI";
          setFooterButton("restore");
          renderHistory();
          updateCopyButton();
          return;
        }

        if (state.finalMode) {
          els.editor.dataset.placeholder = "Incolla elaborato dall'AI";
          renderHistory();
          updateCopyButton();
          return;
        }

        state.changes = [];
        state.used.clear();
        state.originalHtml = null;
        els.editor.dataset.placeholder = "Incolla testo da elaborare";
        renderHistory();
        setFooterButton("copy");
      }
      function resetAll({clearText=false, initialPlaceholder=false}={}){
        state.analysisDone = false;
        state.reviewMode = null;
        exitFinalMode();
        setEditorEditable(true);
        if (clearText) {
          els.editor.innerHTML = "";
          els.editor.dataset.placeholder = initialPlaceholder ? "Incolla testo da elaborare" : "Incolla elaborato dall'AI";
        }
        else if (state.originalHtml !== null) els.editor.innerHTML = state.originalHtml;
        clearSingleMode();
        state.term = "";
        state.count = 0;
        state.changes = [];
        state.used.clear();
        state.originalHtml = null;
        state.colorOffset = 0;
        hideLabelTooltip();
        els.replaceInput.value = "";
        resizeInput();
        setSelectionState();
        renderHistory();
        setFooterButton("copy");
      }
      function safeMaxLeftPercent(){
        const styles = getComputedStyle(app);
        const paddingX = parseFloat(styles.paddingLeft) + parseFloat(styles.paddingRight);
        const contentWidth = Math.max(app.getBoundingClientRect().width - paddingX, 1);
        const minSidebar = 290;
        const handleWidth = 18;
        const safetyGap = 18;
        return clamp(((contentWidth - minSidebar - handleWidth - safetyGap) / contentWidth) * 100, 50, 85);
      }
      function setLeftWidth(clientX){
        const rect = app.getBoundingClientRect();
        const styles = getComputedStyle(app);
        const leftPadding = parseFloat(styles.paddingLeft);
        const contentWidth = Math.max(rect.width - leftPadding - parseFloat(styles.paddingRight), 1);
        const percent = ((clientX - rect.left - leftPadding) / contentWidth) * 100;
        app.style.setProperty("--left-width", `${clamp(percent,50,safeMaxLeftPercent())}%`);
      }
      function resetLeftWidth(){
        app.style.setProperty("--left-width", "75%");
      }
      function resetToInputText(text){
        state.analysisDone = false;
        state.reviewMode = null;
        state.autoAnalyzing = false;
        state.finalMode = false;
        state.aiMode = false;
        document.body.classList.remove("final-mode","ai-mode","show-colors");
        els.sideTitleText.textContent = "Elaborazione";
        setEditorEditable(true);
        clearSingleMode();
        unwrapMarks("mark.selection,mark.replaced");
        state.term = "";
        state.count = 0;
        state.changes = [];
        state.used.clear();
        state.originalHtml = null;
        state.colorOffset = 0;
        els.showColors.checked = false;
        els.replaceInput.value = "";
        els.selectedWord.value = "";
        els.editor.dataset.placeholder = "Incolla testo da elaborare";
        setEditorPlainText(text || "");
        hideReplaceTooltip();
        hideLabelTooltip();
        resizeInput();
        setSelectionState("",0,{syncInput:false});
        renderHistory();
        setFooterButton("copy");
        updateCopyButton();
      }
      function isTextLikeFile(file){
        if (!file) return false;
        const name = (file.name || "").toLowerCase();
        const supported = [".txt",".md",".csv",".json",".html",".htm",".xml",".rtf",".log",".tsv",".yaml",".yml"];
        return (file.type || "").startsWith("text/") || ["application/json","application/xml","application/rtf"].includes(file.type || "") || supported.some((ext) => name.endsWith(ext));
      }
      function loadDroppedFile(file){
        if (!file) return;
        if (!isTextLikeFile(file)) {
          showTooltip("Per ora posso importare direttamente solo file testuali: TXT, CSV, JSON, HTML, XML, MD, LOG, RTF.");
          return;
        }
        const reader = new FileReader();
        reader.onload = () => resetToInputText(String(reader.result || ""));
        reader.onerror = () => showTooltip("Non riesco a leggere il file selezionato.");
        reader.readAsText(file);
      }
      function eventHasFiles(event){
        return Array.from(event.dataTransfer?.types || []).includes("Files");
      }

      els.resizeHandle.addEventListener("pointerdown", (event) => {
        state.resizing = true;
        els.resizeHandle.classList.add("is-dragging");
        els.resizeHandle.setPointerCapture(event.pointerId);
        document.body.style.cursor = "col-resize";
        document.body.style.userSelect = "none";
      });
      els.resizeHandle.addEventListener("pointermove", (event) => state.resizing && setLeftWidth(event.clientX));
      ["pointerup","pointercancel"].forEach((eventName) => els.resizeHandle.addEventListener(eventName, (event) => {
        if (!state.resizing) return;
        state.resizing = false;
        els.resizeHandle.classList.remove("is-dragging");
        document.body.style.cursor = "";
        document.body.style.userSelect = "";
        try { els.resizeHandle.releasePointerCapture(event.pointerId); } catch {}
      }));
      els.resizeHandle.addEventListener("dblclick", resetLeftWidth);
      els.fileDropPanel?.addEventListener("click", () => els.fileInput?.click());
      els.fileInput?.addEventListener("change", () => {
        loadDroppedFile(els.fileInput.files?.[0]);
        els.fileInput.value = "";
      });
      ["dragenter","dragover"].forEach((eventName) => els.editorShell?.addEventListener(eventName, (event) => {
        if (!eventHasFiles(event)) return;
        event.preventDefault();
        els.editorShell.classList.add("is-drag-over");
      }));
      ["dragleave","dragend"].forEach((eventName) => els.editorShell?.addEventListener(eventName, (event) => {
        if (event.relatedTarget && els.editorShell.contains(event.relatedTarget)) return;
        els.editorShell.classList.remove("is-drag-over");
      }));
      els.editorShell?.addEventListener("drop", (event) => {
        if (!eventHasFiles(event)) return;
        event.preventDefault();
        els.editorShell.classList.remove("is-drag-over");
        loadDroppedFile(event.dataTransfer?.files?.[0]);
      });
      els.editor.addEventListener("mouseover", handleLabelTooltipOver);
      els.editor.addEventListener("mousemove", handleLabelTooltipMove);
      els.editor.addEventListener("mouseout", handleLabelTooltipOut);
      els.historyList.addEventListener("mouseover", handleArrowTooltipOver);
      els.historyList.addEventListener("mousemove", handleArrowTooltipMove);
      els.historyList.addEventListener("mouseout", handleArrowTooltipOut);
      els.editor.addEventListener("mousedown", blockReplacedSelection);
      els.editor.addEventListener("click", blockReplacedSelection);
      els.editor.addEventListener("mouseup", () => manualPanelEnabled() && setTimeout(handleSelection,0));
      els.editor.addEventListener("keyup", (event) => manualPanelEnabled() && (event.key === "Shift" || event.key.startsWith("Arrow")) && setTimeout(handleSelection,0));
      els.editor.addEventListener("beforeinput", (event) => {
        if (blockAiTextEdit(event)) return;
        preventProtectedEdit(event);
      });
      els.editor.addEventListener("cut", (event) => {
        if (blockAiTextEdit(event)) return;
        if (editTouchesProtected("deleteByCut")) {
          event.preventDefault();
          showTooltip("Etichetta protetta: non modificabile direttamente.");
        }
      });
      els.editor.addEventListener("keydown", (event) => {
        const isEditKey = event.key === "Backspace" || event.key === "Delete" || event.key === "Enter" || event.key.length === 1;
        if (isEditKey && blockAiTextEdit(event)) return;
        if ((event.key === "Backspace" || event.key === "Delete") && editTouchesProtected(event.key)) {
          event.preventDefault();
          showTooltip("Etichetta protetta: non modificabile direttamente.");
        }
      });
      els.editor.addEventListener("paste", (event) => {
        if (blockAiTextEdit(event)) return;
        setTimeout(() => {
          if (state.aiMode) highlightAiLabels();
          setSelectionState();
          updateCopyButton();
          lockAiEditorIfNeeded();
        },0);
      });
      els.editor.addEventListener("input", () => {
        if (!editorPlainText()) { state.analysisDone = false; state.reviewMode = null; }
        if (state.aiMode && els.editor.isContentEditable && editorPlainText()) highlightAiLabels();
        updateReplaceButton();
        updateCopyButton();
        lockAiEditorIfNeeded();
      });
      els.selectedWord.addEventListener("input", () => manualPanelEnabled() && selectTypedTerm());
      els.selectedWord.addEventListener("keydown", (event) => {
        if (!manualPanelEnabled() || event.key !== "Enter") return;
        event.preventDefault();
        selectTypedTerm({focusReplacement:true});
      });
      els.replaceInput.addEventListener("input", () => { resizeInput(); if (manualPanelEnabled()) { validateReplacementInput({show:true}); positionReplaceTooltip(); } else hideReplaceTooltip(); });
      els.replaceInput.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" || event.shiftKey) return;
        event.preventDefault();
        doReplace();
      });
      els.replaceBtn.addEventListener("click", () => manualPanelEnabled() && doReplace());
      els.showColors.addEventListener("change", () => document.body.classList.toggle("show-colors", els.showColors.checked));
      els.analyzeBtn.addEventListener("click", runAutomaticAnalysis);
      els.manualReviewBtn?.addEventListener("click", enterManualReview);
      els.footerAnalyzeBtn?.addEventListener("click", () => runAutomaticAnalysis({preserveManual:true}));
      els.historyList.addEventListener("click", (event) => {
        if (!manualPanelEnabled()) return;
        const undo = event.target.closest("[data-undo-change-id]");
        if (undo) return undoChange(undo.dataset.undoChangeId);
        const option = event.target.closest("[data-color-choice]");
        if (option && els.showColors.checked) applyColor(option.dataset.changeId, option.dataset.colorChoice);
      });
      els.historyList.addEventListener("keydown", (event) => {
        if (!manualPanelEnabled() || (event.key !== "Enter" && event.key !== " ")) return;
        const undo = event.target.closest("[data-undo-change-id]");
        if (!undo) return;
        event.preventDefault();
        undoChange(undo.dataset.undoChangeId);
      });
      els.restoreBtn.addEventListener("click", () => {
        if (state.footerMode === "copy") return copyText();
        if (state.footerMode === "restore") return restoreInitialValues();
      });
      els.finalCopyBtn.addEventListener("click", async () => {
        if (!state.finalMode || !editorPlainText()) return;
        const copied = await copyEditorContent();
        if (copied) resetAll({clearText:true, initialPlaceholder:true});
      });
      els.clearHighlightsBtn.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        clearHighlights();
      });
      els.clearEditorBtn.addEventListener("click", clearEditorInCurrentStep);
      window.addEventListener("resize", positionReplaceTooltip);
      window.addEventListener("scroll", positionReplaceTooltip, true);
      resizeInput();
      resizeSelectedWord();
      renderHistory();
      setFooterButton("copy");
}
