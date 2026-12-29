#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Versione 1.40: colonna "M3 Consumati" (solo gas e acqua) in colonna L.
Versione 1.38: azione "categorie" per le categorie già usate.
Versione 1.37 per la distribuzione: crea il file Excel vuoto se manca; accetta .xlsm o .xlsx.
Data pagamento vuota finché la fattura non è pagata; categoria con prima maiuscola.
Gestisce le fatture nel foglio "Fatture" di /config/fatture/Fatture.xlsm.
Uso: fatture_scrivi.py <add|update|delete|export> <payload_base64_json>
Dopo ogni modifica esporta /config/fatture/fatture.json, letto dal sensore
sensor.fatture_dati (NON pubblico: non sta in /config/www).
"""
import base64
from copy import copy
import json
import os
import sys
from datetime import date, datetime

from openpyxl import Workbook, load_workbook

BASE_DIR = "/config/fatture"
FILE = None  # impostato da percorso_file()
TMP = None
SHEET = "Fatture"
JSON_OUT = "/config/fatture/fatture.json"
LOG = "/config/fatture/log_fatture.txt"

RIGA_INTESTAZIONI = 2   # riga 1: titolo; riga 2: intestazioni
PRIMA_RIGA_DATI = 3

# nome colonna nel file -> campo del payload
COLONNE = {
    "Nr": "nr",
    "Categoria": "categoria",
    "Periodo Fattura": "periodo",
    "Data Fattura": "data_fattura",
    "Scadenza": "scadenza",
    "Importo": "importo",
    "Data Pagamento": "data_pagamento",
    "Stato": "stato",
    "Situazione": "situazione",
    "Stato Rimborso": "stato_rimborso",
    "Note": "note",
    "M3 Consumati": "m3",
}
CAMPI_DATA = ("data_fattura", "scadenza", "data_pagamento")


def crea_file_vuoto(percorso):
    """Crea il foglio Fatture vuoto, con le intestazioni che lo script si aspetta."""
    wb = Workbook()
    ws = wb.active
    ws.title = SHEET
    ws.cell(row=1, column=1, value="Fatture")
    for nome, colonna in zip(COLONNE, range(1, len(COLONNE) + 1)):
        ws.cell(row=RIGA_INTESTAZIONI, column=colonna, value=nome)
    os.makedirs(os.path.dirname(percorso), exist_ok=True)
    wb.save(percorso)
    wb.close()
    return percorso


def percorso_file():
    """Usa Fatture.xlsm se esiste, altrimenti Fatture.xlsx; se manca entrambi lo crea vuoto."""
    for nome in ("Fatture.xlsm", "Fatture.xlsx"):
        p = os.path.join(BASE_DIR, nome)
        if os.path.exists(p):
            return p
    return crea_file_vuoto(os.path.join(BASE_DIR, "Fatture.xlsx"))


def log(msg):
    with open(LOG, "a", encoding="utf-8") as f:
        f.write(f"{datetime.now().isoformat(timespec='seconds')} {msg}\n")


def to_date(v):
    if v in (None, ""):
        return None
    if isinstance(v, datetime):
        return v.date()
    if isinstance(v, date):
        return v
    try:
        return date.fromisoformat(str(v)[:10])
    except ValueError:
        return None


def numero(v):
    try:
        return int(float(v))
    except (TypeError, ValueError):
        return None


def mappa_colonne(ws):
    return {str(c.value).strip(): c.column for c in ws[RIGA_INTESTAZIONI] if c.value}


def trova_riga(ws, col_nr, nr):
    for r in range(PRIMA_RIGA_DATI, ws.max_row + 1):
        if numero(ws.cell(row=r, column=col_nr).value) == numero(nr):
            return r
    return None


def ultima_riga(ws, col_nr):
    ultima = PRIMA_RIGA_DATI - 1
    for r in range(PRIMA_RIGA_DATI, ws.max_row + 1):
        if numero(ws.cell(row=r, column=col_nr).value) is not None:
            ultima = r
    return ultima


def prossimo_nr(ws, col_nr):
    nums = [numero(ws.cell(row=r, column=col_nr).value)
            for r in range(PRIMA_RIGA_DATI, ws.max_row + 1)]
    nums = [n for n in nums if n is not None]
    return max(nums) + 1 if nums else 1


def assicura_colonna_m3(ws, col):
    """Se il file non ha la colonna M3 Consumati, la mette in L (vuota nei file esistenti)."""
    if "M3 Consumati" in col:
        return col
    if ws.cell(row=RIGA_INTESTAZIONI, column=12).value in (None, ""):
        ws.cell(row=RIGA_INTESTAZIONI, column=12, value="M3 Consumati")
        col["M3 Consumati"] = 12
    return col


def scrivi(ws, riga, dati, col):
    # come la macro del file: se è Pagato e non c'è la data, metti oggi
    if dati.get("stato") == "Pagato" and not dati.get("data_pagamento"):
        dati["data_pagamento"] = date.today().isoformat()
    # finché non è pagata, la data di pagamento resta vuota
    if dati.get("stato") != "Pagato":
        dati["data_pagamento"] = None
    for nome, campo in COLONNE.items():
        if nome not in col or campo not in dati:
            continue
        v = dati[campo]
        if campo == "categoria" and v:
            v = str(v).strip()
            v = v[:1].upper() + v[1:]
        if campo in CAMPI_DATA:
            v = to_date(v)
        elif campo in ("importo", "m3"):
            v = float(str(v).replace(",", ".")) if v not in (None, "") else None
        elif campo == "nr":
            v = numero(v)
        ws.cell(row=riga, column=col[nome], value=v)


def svuota(ws, riga, col):
    # openpyxl non svuota la cella con cell(value=None): va impostato .value = None
    for nome in COLONNE:
        if nome in col:
            ws.cell(row=riga, column=col[nome]).value = None


def esporta_json():
    wb = load_workbook(FILE, read_only=True, data_only=True)
    ws = wb[SHEET]
    righe = list(ws.iter_rows(min_row=RIGA_INTESTAZIONI, values_only=True))
    wb.close()

    intest = {str(v).strip(): i for i, v in enumerate(righe[0]) if v}
    fatture = []
    for r in righe[1:]:
        if "Nr" not in intest:
            break
        nr = numero(r[intest["Nr"]])
        if nr is None:
            continue
        rec = {}
        for nome, campo in COLONNE.items():
            if nome not in intest:
                continue
            v = r[intest[nome]]
            if campo == "nr":
                rec[campo] = nr
            elif campo in CAMPI_DATA:
                d = to_date(v)
                rec[campo] = d.isoformat() if d else None
            elif campo in ("importo", "m3"):
                rec[campo] = float(v) if isinstance(v, (int, float)) else None
            else:
                rec[campo] = str(v) if v is not None else ""
        fatture.append(rec)

    tmp = JSON_OUT + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump({"fatture": fatture}, f, ensure_ascii=False, indent=2)
    os.replace(tmp, JSON_OUT)


def categorie_usate():
    """Categorie già presenti nel file, in ordine di comparsa. Solo per installazioni con Fatture.xlsm."""
    p = os.path.join(BASE_DIR, "Fatture.xlsm")
    if not os.path.exists(p):
        return []
    wb = load_workbook(p, read_only=True, data_only=True)
    try:
        ws = wb[SHEET]
        righe = ws.iter_rows(min_row=RIGA_INTESTAZIONI, values_only=True)
        intest_riga = next(righe, None)
        if not intest_riga:
            return []
        idx = next((i for i, v in enumerate(intest_riga) if v and str(v).strip() == "Categoria"), None)
        if idx is None:
            return []
        viste = []
        for r in righe:
            v = r[idx] if idx < len(r) else None
            if v and str(v).strip() and str(v).strip() not in viste:
                viste.append(str(v).strip())
        return viste
    finally:
        wb.close()


def main():
    global FILE, TMP
    azione = sys.argv[1]
    if azione == "categorie":
        print(json.dumps(categorie_usate(), ensure_ascii=False))
        return
    FILE = percorso_file()
    root, ext = os.path.splitext(FILE)
    TMP = f"{root}.tmp{ext}"
    dati = json.loads(base64.b64decode(sys.argv[2]).decode("utf-8"))

    if azione == "export":
        esporta_json()
        log("export")
        return

    wb = load_workbook(FILE, keep_vba=True)
    ws = wb[SHEET]
    col = mappa_colonne(ws)
    col_nr = col["Nr"]
    col = assicura_colonna_m3(ws, col)

    if azione == "add":
        nr = prossimo_nr(ws, col_nr)
        riga = ultima_riga(ws, col_nr) + 1
        dati["nr"] = nr
        scrivi(ws, riga, dati, col)
        log(f"add Nr {nr} {dati.get('categoria')} riga {riga}")

    elif azione in ("update", "delete"):
        riga = trova_riga(ws, col_nr, dati.get("nr"))
        if riga is None:
            log(f"{azione}: Nr {dati.get('nr')} non trovato")
            sys.exit(1)
        if azione == "update":
            scrivi(ws, riga, dati, col)
            log(f"update Nr {dati.get('nr')} riga {riga}")
        else:
            svuota(ws, riga, col)
            log(f"delete Nr {dati.get('nr')} riga {riga} svuotata")

    else:
        log(f"azione sconosciuta: {azione}")
        sys.exit(1)

    wb.save(TMP)
    wb.close()
    os.replace(TMP, FILE)
    esporta_json()


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        log(f"ERRORE: {exc}")
        raise
