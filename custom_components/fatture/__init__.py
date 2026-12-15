"""Integrazione Fatture: API per leggere e pagare le fatture, e servizio della card."""
import base64
import json
import logging
import subprocess
from datetime import date
from pathlib import Path

from homeassistant.components.http import HomeAssistantView, StaticPathConfig

BASE = Path("/config/fatture")
SCRIPT = BASE / "fatture_scrivi.py"
JSON_FILE = BASE / "fatture.json"
CARD_DIR = Path(__file__).parent / "www"
CARD_URL = "/fatture_card/fatture-card-bg.js"

_LOGGER = logging.getLogger(__name__)


def _leggi_json():
    return json.loads(JSON_FILE.read_text(encoding="utf-8"))


def _aggiorna_riga(record):
    payload = base64.b64encode(json.dumps(record).encode("utf-8")).decode()
    res = subprocess.run(
        ["python3", str(SCRIPT), "update", payload],
        capture_output=True, text=True, timeout=60,
    )
    return res.returncode, (res.stderr or res.stdout).strip()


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


async def async_setup(hass, config):
    """Avvio: registra le API e la card."""
    await hass.http.async_register_static_paths(
        [StaticPathConfig(CARD_URL, str(CARD_DIR / "fatture-card-bg.js"), False)]
    )
    hass.http.register_view(ListaView())
    hass.http.register_view(PagaView())
    hass.http.register_view(ModificaView())
    return True
