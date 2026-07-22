# Modifiche regex

- Rilevamento IBAN riscritto per formati compatti, con spazi e con trattini.
- Checksum MOD-97 sugli IBAN autonomi; gli IBAN esplicitamente preceduti da `IBAN:` vengono riconosciuti anche quando sono dati di prova formalmente plausibili.
- Colore stabile e differente per ogni classe automatica (`persona`, `città`, `email`, `iban`, ecc.).
- Click su una singola etichetta evidenziata per ripristinare soltanto quell'occorrenza.
- Conteggi e cronologia aggiornati dopo il ripristino selettivo.
- Fonte `regex` o `manuale` mantenuta nella lista a destra.
- Rimosse le categorie `pratica` e `catasto`.
- Rimossi i rilevamenti associati a pratica, protocollo, fascicolo, ticket, foglio, particella, mappale e subalterno.
- Corretto il conflitto tra cognomi e comuni omonimi: `Elena Bianchi` viene rilevato come un'unica `persona`, mentre `Comune di Bianchi` resta una `città`.
- La cronologia a destra è ora raggruppata per categoria; all'interno di ogni categoria conserva l'ordine della prima comparsa nel testo.
- Aggiunto il riconoscimento degli importi in euro e dollari con simbolo prima o dopo la cifra (`€ 1.234,56`, `1,234.56 $`, `$1,299`, `250 €`).
- Gli importi usano la nuova etichetta progressiva `importo_1`, `importo_2`, ecc. e un colore di categoria dedicato.
