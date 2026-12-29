"""Integrazione Fatture (v1.40): API per leggere e pagare le fatture, e servizio della card.
Categorie di base: quelle già usate nel file (installazioni esistenti); nuova installazione: nessuna."""
import base64
import json
import logging
import shutil
import subprocess
from datetime import date
from pathlib import Path

from aiohttp import web
from homeassistant.components.http import HomeAssistantView, StaticPathConfig

BASE = Path("/config/fatture")
SCRIPT = BASE / "fatture_scrivi.py"
SCRIPT_SRC = Path(__file__).parent / "fatture_scrivi.py"
JSON_FILE = BASE / "fatture.json"
FILE_EXCEL = BASE / "Fatture.xlsm"
CATEGORIE_FILE = BASE / "categorie.json"
COLORI_EXTRA = ["#f87171","#34d399","#818cf8","#a3e635","#fdba74","#67e8f9","#c4b5fd","#fb7185","#86efac","#fde047","#94a3b8","#d946ef"]
COLORI_BASE = ["#a78bfa","#4ade80","#38bdf8","#2dd4bf","#fb923c","#60a5fa","#cbd5e1","#f472b6","#e879f9","#facc15"]
CARD_DIR = Path(__file__).parent / "www"
CARD_URL = "/fatture_card/fatture-card-bg.js"

_LOGGER = logging.getLogger(__name__)


def _leggi_json():
    return json.loads(JSON_FILE.read_text(encoding="utf-8"))


def _aggiorna_riga(record, azione="update"):
    payload = base64.b64encode(json.dumps(record).encode("utf-8")).decode()
    res = subprocess.run(
        ["python3", str(SCRIPT), azione, payload],
        capture_output=True, text=True, timeout=60,
    )
    return res.returncode, (res.stderr or res.stdout).strip()


def _togli_dal_json(nr):
    """Toglie la fattura dal fatture.json, così la card la vede subito sparita."""
    dati = _leggi_json()
    dati["fatture"] = [f for f in dati.get("fatture", []) if int(f.get("nr", -1)) != int(nr)]
    tmp = JSON_FILE.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(dati, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(JSON_FILE)


def _versione():
    """Legge la versione dal manifest, così l'URL della card cambia a ogni aggiornamento."""
    try:
        dati = json.loads((Path(__file__).parent / "manifest.json").read_text(encoding="utf-8"))
        return dati.get("version", "0")
    except (OSError, ValueError):
        return "0"


async def _registra_risorsa(hass):
    """Registra la card in Lovelace con ?v=versione, come fanno le altre card: aggiornamento automatico."""
    url = f"{CARD_URL}?v={_versione()}"
    try:
        lovelace = hass.data.get("lovelace")
        risorse = getattr(lovelace, "resources", None)
        if risorse is None and isinstance(lovelace, dict):
            risorse = lovelace.get("resources")
        if risorse is None:
            _LOGGER.warning("Risorse Lovelace non disponibili: registra la card a mano")
            return
        if not risorse.loaded:
            await risorse.async_load()
        for voce in risorse.async_items():
            if voce["url"].split("?")[0] == CARD_URL:
                if voce["url"] != url:
                    await risorse.async_update_item(voce["id"], {"res_type": "module", "url": url})
                return
        await risorse.async_create_item({"res_type": "module", "url": url})
        _LOGGER.info("Card Fatture registrata: %s", url)
    except Exception:  # noqa: BLE001
        _LOGGER.exception("Impossibile registrare la card Fatture in Lovelace")


def _maiuscola(testo):
    """Prima lettera maiuscola, il resto invariato."""
    testo = str(testo).strip()
    return testo[:1].upper() + testo[1:] if testo else testo


def _categorie_base():
    """Categorie di base: quelle già usate nel file, letto dallo script. Nuova installazione: nessuna."""
    try:
        res = subprocess.run(
            ["python3", str(SCRIPT), "categorie", base64.b64encode(b"{}").decode()],
            capture_output=True, text=True, timeout=60,
        )
        return json.loads(res.stdout.strip() or "[]")
    except (OSError, ValueError, subprocess.SubprocessError):
        return []


def _leggi_categorie():
    try:
        extra = json.loads(CATEGORIE_FILE.read_text(encoding="utf-8")).get("extra", [])
    except (OSError, ValueError):
        return []
    return [dict(e, nome=_maiuscola(e.get("nome", ""))) for e in extra]


def _scrivi_categorie(extra):
    CATEGORIE_FILE.parent.mkdir(parents=True, exist_ok=True)
    tmp = CATEGORIE_FILE.with_suffix(".json.tmp")
    tmp.write_text(json.dumps({"extra": extra}, ensure_ascii=False), encoding="utf-8")
    tmp.replace(CATEGORIE_FILE)


def _colore_libero(extra):
    """Sceglie un colore non usato né dalle tipologie base né da quelle già aggiunte."""
    usati = set(COLORI_BASE) | {e.get("colore") for e in extra}
    for c in COLORI_EXTRA:
        if c not in usati:
            return c
    return "#" + "".join(f"{(hash(str(len(extra)))+i*37) % 256:02x}" for i in range(3))


class CategorieView(HomeAssistantView):
    """GET /api/fatture/categorie: tipologie aggiunte (condivise tra tutti i dispositivi)."""

    url = "/api/fatture/categorie"
    name = "api:fatture:categorie"
    requires_auth = True

    async def get(self, request):
        hass = request.app["hass"]
        extra = await hass.async_add_executor_job(_leggi_categorie)
        base = await hass.async_add_executor_job(_categorie_base)
        return self.json({"base": base, "extra": extra})


class CategorieAggiungiView(HomeAssistantView):
    """POST /api/fatture/categorie/aggiungi  body: {"nome": "..."}"""

    url = "/api/fatture/categorie/aggiungi"
    name = "api:fatture:categorie:aggiungi"
    requires_auth = True

    async def post(self, request):
        hass = request.app["hass"]
        body = await request.json()
        nome = _maiuscola(body.get("nome", ""))
        if not nome:
            return self.json({"ok": False, "errore": "Nome mancante"}, status_code=400)

        def _aggiungi():
            extra = _leggi_categorie()
            if not any(e.get("nome") == nome for e in extra) and nome not in _categorie_base():
                extra.append({"nome": nome, "colore": _colore_libero(extra)})
                _scrivi_categorie(extra)
            return extra

        extra = await hass.async_add_executor_job(_aggiungi)
        return self.json({"ok": True, "extra": extra})


class CategorieEliminaView(HomeAssistantView):
    """POST /api/fatture/categorie/elimina  body: {"nome": "..."}"""

    url = "/api/fatture/categorie/elimina"
    name = "api:fatture:categorie:elimina"
    requires_auth = True

    async def post(self, request):
        hass = request.app["hass"]
        body = await request.json()
        nome = str(body.get("nome", "")).strip()

        def _elimina():
            extra = [e for e in _leggi_categorie() if e.get("nome") != nome]
            _scrivi_categorie(extra)
            return extra

        extra = await hass.async_add_executor_job(_elimina)
        return self.json({"ok": True, "extra": extra})


class ListaView(HomeAssistantView):
    """GET /api/fatture/lista: restituisce tutte le fatture."""

    url = "/api/fatture/lista"
    name = "api:fatture:lista"
    requires_auth = True

    async def get(self, request):
        hass = request.app["hass"]
        data = await hass.async_add_executor_job(_leggi_json)
        return self.json(data)


class PagaView(HomeAssistantView):
    """POST /api/fatture/paga  body: {"nr": 59}  -> segna pagata con data di oggi."""

    url = "/api/fatture/paga"
    name = "api:fatture:paga"
    requires_auth = True

    async def post(self, request):
        hass = request.app["hass"]
        body = await request.json()
        nr = int(body["nr"])
        nota = (body.get("nota") or "").strip()

        data = await hass.async_add_executor_job(_leggi_json)
        fattura = next(
            (f for f in data.get("fatture", []) if int(f.get("nr", -1)) == nr),
            None,
        )
        if fattura is None:
            return self.json({"ok": False, "errore": "Fattura non trovata"}, status_code=404)

        oggi = date.today().isoformat()
        record = dict(fattura)
        record["stato"] = "Pagato"
        record["data_pagamento"] = oggi
        if nota:
            precedente = (record.get("note") or "").strip()
            record["note"] = f"{precedente} · {nota}" if precedente else nota

        codice, messaggio = await hass.async_add_executor_job(_aggiorna_riga, record)
        if codice != 0:
            _LOGGER.error("Errore aggiornamento fattura %s: %s", nr, messaggio)
            return self.json({"ok": False, "errore": messaggio}, status_code=500)

        return self.json({"ok": True, "data_pagamento": oggi})


class ModificaView(HomeAssistantView):
    """POST /api/fatture/modifica  body: record completo della fattura (con nr)."""

    url = "/api/fatture/modifica"
    name = "api:fatture:modifica"
    requires_auth = True

    async def post(self, request):
        hass = request.app["hass"]
        record = await request.json()
        nr = int(record["nr"])

        data = await hass.async_add_executor_job(_leggi_json)
        esiste = any(int(f.get("nr", -1)) == nr for f in data.get("fatture", []))
        if not esiste:
            return self.json({"ok": False, "errore": "Fattura non trovata"}, status_code=404)

        codice, messaggio = await hass.async_add_executor_job(_aggiorna_riga, record)
        if codice != 0:
            _LOGGER.error("Errore modifica fattura %s: %s", nr, messaggio)
            return self.json({"ok": False, "errore": messaggio}, status_code=500)
        return self.json({"ok": True})


class AggiungiView(HomeAssistantView):
    """POST /api/fatture/aggiungi  body: campi della nuova fattura (senza nr)."""

    url = "/api/fatture/aggiungi"
    name = "api:fatture:aggiungi"
    requires_auth = True

    async def post(self, request):
        hass = request.app["hass"]
        record = await request.json()
        record.pop("nr", None)
        codice, messaggio = await hass.async_add_executor_job(_aggiorna_riga, record, "add")
        if codice != 0:
            _LOGGER.error("Errore inserimento fattura: %s", messaggio)
            return self.json({"ok": False, "errore": messaggio}, status_code=500)
        return self.json({"ok": True})


class EliminaView(HomeAssistantView):
    """POST /api/fatture/elimina  body: {"nr": 59}  -> svuota la riga della fattura."""

    url = "/api/fatture/elimina"
    name = "api:fatture:elimina"
    requires_auth = True

    async def post(self, request):
        hass = request.app["hass"]
        body = await request.json()
        nr = int(body["nr"])
        codice, messaggio = await hass.async_add_executor_job(_aggiorna_riga, {"nr": nr}, "delete")
        if codice != 0:
            _LOGGER.error("Errore eliminazione fattura %s: %s", nr, messaggio)
            return self.json({"ok": False, "errore": messaggio}, status_code=500)
        await hass.async_add_executor_job(_togli_dal_json, nr)
        return self.json({"ok": True})


class ScaricaView(HomeAssistantView):
    """GET /api/fatture/scarica: restituisce il file Fatture.xlsm (richiede token)."""

    url = "/api/fatture/scarica"
    name = "api:fatture:scarica"
    requires_auth = True

    async def get(self, request):
        hass = request.app["hass"]
        if not FILE_EXCEL.exists():
            return self.json({"ok": False, "errore": "File Excel non trovato"}, status_code=404)
        contenuto = await hass.async_add_executor_job(FILE_EXCEL.read_bytes)
        return web.Response(
            body=contenuto,
            content_type="application/vnd.ms-excel.sheet.macroEnabled.12",
            headers={"Content-Disposition": 'attachment; filename="Fatture.xlsm"'},
        )


def _installa_script():
    """Copia lo script in /config/fatture solo se è cambiato. Non tocca i dati (fatture.json, Excel, categorie)."""
    BASE.mkdir(parents=True, exist_ok=True)
    if SCRIPT_SRC.exists():
        nuovo = SCRIPT_SRC.read_bytes()
        if not SCRIPT.exists() or SCRIPT.read_bytes() != nuovo:
            shutil.copyfile(SCRIPT_SRC, SCRIPT)
            _LOGGER.info("Script Fatture aggiornato in %s", SCRIPT)


async def async_setup(hass, config):
    """Avvio: installa lo script, registra le API e la card."""
    await hass.async_add_executor_job(_installa_script)
    await hass.http.async_register_static_paths(
        [StaticPathConfig(CARD_URL, str(CARD_DIR / "fatture-card-bg.js"), cache_headers=False)]
    )
    hass.http.register_view(ListaView())
    hass.http.register_view(PagaView())
    hass.http.register_view(ModificaView())
    hass.http.register_view(AggiungiView())
    hass.http.register_view(EliminaView())
    hass.http.register_view(ScaricaView())
    hass.http.register_view(CategorieView())
    hass.http.register_view(CategorieAggiungiView())
    hass.http.register_view(CategorieEliminaView())
    hass.async_create_task(_registra_risorsa(hass))
    return True
