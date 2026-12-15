# Fatture per Home Assistant

Integrazione con card per gestire le fatture da pagare.
Le modifiche vengono salvate nel file Excel tramite lo script `fatture_scrivi.py`.

## Requisiti
- Cartella `/config/fatture/` con:
  - `Fatture.xlsm` (foglio "Fatture")
  - `fatture_scrivi.py` (script che scrive sull'Excel e genera `fatture.json`)
  - `fatture.json` (generato dallo script)
- Python 3 con `openpyxl` disponibile per Home Assistant.

## Installazione
1. Copia la cartella `custom_components/fatture` in `/config/custom_components/`.
2. In `configuration.yaml` aggiungi la riga `fatture:`.
3. Riavvia Home Assistant.
4. Impostazioni → Dashboard → Risorse → Aggiungi:
   - URL: `/fatture_card/fatture-card-bg.js?v=1`
   - Tipo: Modulo JavaScript
5. Nella dashboard aggiungi una card manuale:
   ```yaml
   type: custom:fatture-card-bg
   ```

## Uso
- Lista con totale da pagare e filtri (cerca, categoria, stato, mese, anno).
- Pulsante **Pagata**: segna la fattura come pagata con la data di oggi (chiede conferma).
- Tocca una fattura per modificarla e salvarla nel file Excel.
- **Aggiorna** ricarica la lista.

## Note
- I percorsi dei file sono fissi in `custom_components/fatture/__init__.py` (`/config/fatture/`).
- Per aggiornare la card dopo una modifica del file JS, cambia il numero in `?v=` nell'URL della risorsa.
