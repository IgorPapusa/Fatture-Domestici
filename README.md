# Fatture – card Home Assistant

Card per gestire le fatture da pagare: elenco, ricerca, filtri, inserimento guidato,
modifica, pagamento con data automatica e avvisi di scadenza.

## Installazione (nuova)

1. Copia la cartella `custom_components/fatture` in `/config/custom_components/`.
2. Aggiungi in `configuration.yaml`:

   ```yaml
   fatture:
   ```

3. Riavvia Home Assistant. Lo script viene installato da solo in `/config/fatture/`.
4. Aggiungi la card alla dashboard, con questo codice YAML:

   ```yaml
   type: custom:fatture-card-bg
   ```

5. Apri la dashboard con refresh forzato.

## Primo utilizzo

- Il pulsante **+ Nuova fattura** avvia la procedura guidata a passi.
- Non ci sono categorie di partenza: nel passo "Categoria" aggiungi quelle che ti servono.
  Le categorie nuove vengono salvate con la prima lettera maiuscola.
- Il file Excel viene creato da solo alla prima fattura.
- La data di pagamento resta vuota finché la fattura non è pagata. Con **Segna pagata** viene
  impostata a oggi.

## Aggiornamento di un'installazione esistente

Sostituisci la cartella `custom_components/fatture` e riavvia Home Assistant.
Lo script si aggiorna da solo. `fatture.json`, il file Excel e `categorie.json` in `/config/fatture/`
non vengono toccati.

## Dati

Tutti i dati restano sulla tua installazione in `/config/fatture/` e non vanno condivisi.
Il file `config_fatture/Fatture.xlsx` è un modello vuoto facoltativo.
