# DocuMio

Applicazione desktop Tauri 2 per individuare e anonimizzare dati sensibili interamente in locale.

## Motore di rilevamento

Il rilevamento automatico è implementato in `src/services/pii-detector.ts` e combina:

- regex contestuali e validazioni formali per email, PEC, telefoni, date, codice fiscale, IBAN, partita IVA, carte, documenti, targhe, IP, URL, credenziali e altri identificativi;
- riconoscimento prudente di nomi e cognomi tramite contesto e nomi propri comuni;
- elenco locale ISTAT dei comuni italiani, province, regioni e capoluoghi in `src/data/italian-places.ts`;
- regole contestuali per città estere e indirizzi;
- rilevamento IBAN con spazi, trattini o formato compatto, checksum MOD-97 e supporto esplicito al formato italiano.

Tutto avviene nel frontend locale: non sono presenti API, richieste di rete o servizi esterni.

## Etichette

Le sostituzioni automatiche sono progressive per categoria:

- `persona_1`, `persona_2`;
- `città_1`, `città_2`;
- `email_1`;
- `indirizzo_1`;
- `data_1`;
- e così via.

Nella lista a destra ogni sostituzione mostra la fonte:

- `regex` per il rilevamento automatico;
- `manuale` per una sostituzione inserita dall'utente.

La fonte è solo grafica e non viene inclusa nel testo copiato. Ogni categoria automatica usa un colore distinto e stabile. Facendo clic su una singola etichetta evidenziata nel testo viene ripristinata solo quell'occorrenza al valore originale.

Le categorie generiche `pratica` e `catasto` non vengono cercate. Anche valori associati a `foglio`, `particella`, `mappale`, `subalterno`, `protocollo`, `fascicolo` o `ticket` vengono ignorati.

## Avvio

```bash
npm install
npm run tauri dev
```

## Build installer

```bash
npm run tauri build
```

## Note sull'affidabilità

I dati con struttura verificabile usano anche controlli formali, ad esempio checksum per codice fiscale, IBAN, partita IVA e carte. Nomi, cognomi, città e indirizzi sono invece dati linguistici ambigui: il motore usa contesto, dizionari locali e filtri anti-falso-positivo, ma la revisione manuale resta disponibile per i casi non standard.
