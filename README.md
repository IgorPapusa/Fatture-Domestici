# Fatture per Home Assistant

Integrazione con card per gestire le fatture da pagare.
Tutte le operazioni vengono scritte nel file Excel tramite lo script `fatture_scrivi.py`.

## Cosa contiene il repository
- `custom_components/fatture/`: integrazione (API e card).
- `fatture_scrivi.py`: script che scrive sull'Excel e genera `fatture.json`.

## Requisiti
La cartella `/config/fatture/` deve contenere:
- `Fatture.xlsm` (foglio "Fatture"): i tuoi dati, non vanno su GitHub.
- `fatture_scrivi.py`: copia questo file dal repository.
- `fatture.json`: generato dallo script.
- Python 3 con `openpyxl` disponibile per Home Assistant.

## Installazione
1. Copia `custom_components/fatture` in `/config/custom_components/`.
2. Copia `fatture_scrivi.py` in `/config/fatture/`.
3. In `configuration.yaml` aggiungi la riga `fatture:`.
4. Riavvia Home Assistant.
5. Impostazioni → Dashboard → Risorse → Aggiungi:
   - URL: `/fatture_card/fatture-card-bg.js?v=1`
   - Tipo: Modulo JavaScript
6. Nella dashboard aggiungi una card manuale:
   ```yaml
   type: custom:fatture-card-bg
   ```

## Uso
- Lista con totale da pagare e filtri: cerca, categoria, stato, mese, anno.
- **Pagata**: segna la fattura come pagata con la data di oggi (chiede conferma).
- **Tocca una fattura**: si apre la modifica, anche per le fatture pagate. Dalla modifica puoi eliminare la fattura.
- **+ Nuova fattura**: inserimento a passi (categoria, periodo, importo, scadenza, stato e note).
- **Aggiorna**: ricarica la lista.

## Aggiornamenti
- Quando cambia il file JS della card, cambia il numero in `?v=` nell'URL della risorsa.
- Quando cambia `__init__.py` o lo script, riavvia Home Assistant.
