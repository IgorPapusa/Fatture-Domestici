#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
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

from openpyxl import load_workbook

FILE = "/config/fatture/Fatture.xlsm"
TMP = "/config/fatture/Fatture.tmp.xlsm"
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
}
CAMPI_DATA = ("data_fattura", "scadenza", "data_pagamento")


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


def scrivi(ws, riga, dati, col):
    # come la macro del file: se è Pagato e non c'è la data, metti oggi
    if dati.get("stato") == "Pagato" and not dati.get("data_pagamento"):
        dati["data_pagamento"] = date.today().isoformat()
    for nome, campo in COLONNE.items():
        if nome not in col or campo not in dati:
            continue
        v = dati[campo]
        if campo in CAMPI_DATA:
            v = to_date(v)
        elif campo == "importo":
            v = float(v) if v not in (None, "") else None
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
            elif campo == "importo":
                rec[campo] = float(v) if isinstance(v, (int, float)) else None
            else:
                rec[campo] = str(v) if v is not None else ""
        fatture.append(rec)

    tmp = JSON_OUT + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump({"fatture": fatture}, f, ensure_ascii=False)
    os.replace(tmp, JSON_OUT)


def main():
    azione = sys.argv[1]
    dati = json.loads(base64.b64decode(sys.argv[2]).decode("utf-8"))

    if azione == "export":
        esporta_json()
        log("export")
        return

    wb = load_workbook(FILE, keep_vba=True)
    ws = wb[SHEET]
    col = mappa_colonne(ws)
    col_nr = col["Nr"]

    if azione == "add":
        nr = prossimo_nr(ws, col_nr)
        riga = ultima_riga(ws, col_nr) + 1
        dati["nr"] = nr
        scrivi(ws, riga, dati, col)
        # nuova riga: stessa formattazione della riga sopra (bordi, colori, font, allineamento)
        for c in range(1, ws.max_column + 1):
            ws.cell(row=riga, column=c)._style = copy(ws.cell(row=riga - 1, column=c)._style)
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
