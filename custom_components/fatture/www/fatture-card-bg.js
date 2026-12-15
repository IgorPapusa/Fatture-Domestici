// Card Fatture: legge /api/fatture/lista, filtra, e pagina con /api/fatture/paga.
const MESI = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];

class FattureCardBg extends HTMLElement {
  setConfig(config) {
    this._config = config || {};
    if (!this._root) this._root = this.attachShadow({ mode: 'open' });
    this._root.innerHTML = `
      <style>
        ha-card {
          padding: 16px;
          background: linear-gradient(160deg, #0f2a4a, #0a1e38);
          border-radius: 18px; box-shadow: none; color: #fff;
        }
        .top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
        .title { font-size: 20px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; color: #fb923c; }
        .tot {
          font-size: 15px; font-weight: 700; color: #f87171;
          border: 1.5px solid rgba(248,113,113,.45); border-radius: 14px;
          padding: 10px 14px; margin-bottom: 12px; background: rgba(248,113,113,.08);
        }
        .filters { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 12px; }
        .filters .wide { grid-column: 1 / -1; }
        input, select {
          width: 100%; box-sizing: border-box; padding: 9px 10px; border-radius: 12px;
          border: 1.5px solid rgba(255,255,255,.15); background: rgba(0,0,0,.25);
          color: #fff; font-size: 14px; font-family: inherit;
        }
        select option { background: #0f2a4a; color: #fff; }
        .row {
          display: flex; align-items: center; gap: 10px;
          border-radius: 14px; padding: 12px 14px; margin-bottom: 10px;
          border: 1.5px solid rgba(251,146,60,.45);
          background: linear-gradient(90deg, rgba(251,146,60,.12), rgba(251,146,60,.03));
        }
        .row.done {
          border-color: rgba(74,222,128,.35);
          background: linear-gradient(90deg, rgba(74,222,128,.10), rgba(74,222,128,.02));
          opacity: .75;
        }
        .dot { width: 10px; height: 10px; border-radius: 50%; background: #fbbf24; flex: none; }
        .row.done .dot { background: #4ade80; }
        .txt { flex: 1; min-width: 0; }
        .name { font-size: 15px; font-weight: 700; color: #fff; }
        .sub { font-size: 12px; color: rgba(255,255,255,.6); margin-top: 3px; }
        .amt { font-size: 15px; font-weight: 800; color: #fbbf24; white-space: nowrap; }
        .row.done .amt { color: #4ade80; }
        button {
          border: none; border-radius: 12px; padding: 8px 12px; cursor: pointer;
          font-weight: 700; font-size: 13px; color: #fff; font-family: inherit;
        }
        button.pay { background: linear-gradient(135deg, #22c55e, #15803d); box-shadow: 0 4px 12px rgba(34,197,94,.3); }
        button.ref { background: rgba(255,255,255,.12); }
        .ov { position: fixed; inset: 0; background: rgba(0,0,0,.6); display: none; align-items: center; justify-content: center; z-index: 99; padding: 16px; box-sizing: border-box; }
        .ov.open { display: flex; }
        .box { width: 100%; max-width: 420px; max-height: 90vh; overflow: auto; background: #0f2a4a; border-radius: 18px; padding: 16px; border: 1.5px solid rgba(251,146,60,.45); box-sizing: border-box; }
        .box h3 { margin: 0 0 12px; color: #fb923c; font-size: 16px; text-transform: uppercase; letter-spacing: 1px; }
        .box label { display: block; font-size: 12px; color: rgba(255,255,255,.7); margin: 8px 0 4px; }
        .box input, .box select, .box textarea { width: 100%; box-sizing: border-box; padding: 9px 10px; border-radius: 12px; border: 1.5px solid rgba(255,255,255,.15); background: rgba(0,0,0,.25); color: #fff; font-size: 14px; font-family: inherit; }
        .box textarea { min-height: 60px; resize: vertical; }
        .acts { display: flex; gap: 8px; justify-content: flex-end; margin-top: 14px; }
        button.sec { background: rgba(255,255,255,.12); }
        .row { cursor: pointer; }
      </style>
      <ha-card>
        <div class="top"><div class="title">Fatture</div><button class="ref" id="ref">Aggiorna</button></div>
        <div class="tot" id="tot"></div>
        <div class="filters">
          <input class="wide" id="q" type="search" placeholder="Cerca fattura…">
          <select id="fcat"><option value="">Tutte le categorie</option></select>
          <select id="fstato">
            <option value="">Tutte</option>
            <option value="da">Da pagare</option>
            <option value="pagate">Pagate</option>
          </select>
          <select id="fmese"><option value="">Tutti i mesi</option></select>
          <select id="fanno"><option value="">Tutti gli anni</option></select>
        </div>
        <div id="list"><div class="sub">Caricamento…</div></div>
      </ha-card>
      <div class="ov" id="ov">
        <div class="box">
          <h3>Modifica fattura</h3>
          <label>Categoria</label><input id="e_cat">
          <label>Periodo</label><input id="e_per">
          <label>Importo (€)</label><input id="e_imp" type="number" step="0.01">
          <label>Scadenza</label><input id="e_sca" type="date">
          <label>Stato</label>
          <select id="e_sta"><option value="Da Pagare">Da pagare</option><option value="Pagato">Pagato</option></select>
          <label>Data pagamento</label><input id="e_dp" type="date">
          <label>Note</label><textarea id="e_note"></textarea>
          <div class="acts">
            <button class="sec" id="e_no">Annulla</button>
            <button class="pay" id="e_ok">Salva</button>
          </div>
        </div>
      </div>`;
    const r = this._root;
    r.getElementById('ref').onclick = () => this._load();
    r.getElementById('e_no').onclick = () => this._chiudi();
    r.getElementById('e_ok').onclick = () => this._salva();
    ['q','fcat','fstato','fmese','fanno'].forEach((id) => {
      r.getElementById(id).addEventListener(id === 'q' ? 'input' : 'change', () => this._draw());
    });
    this._loaded = false;
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._loaded) { this._loaded = true; this._load(); }
  }

  async _load() {
    try {
      const data = await this._hass.callApi('GET', 'fatture/lista');
      this._fatture = data.fatture || [];
      this._riempiFiltri();
      this._draw();
    } catch (e) {
      this._root.getElementById('list').textContent = 'Errore: ' + e.message;
    }
  }

  _riempiFiltri() {
    const r = this._root;
    const cats = [...new Set(this._fatture.map((f) => f.categoria).filter(Boolean))].sort();
    const anni = [...new Set(this._fatture.map((f) => String(f.scadenza || '').slice(0, 4)).filter((a) => /^\d{4}$/.test(a)))].sort();
    this._fill('fcat', cats.map((c) => [c, c]), 'Tutte le categorie');
    this._fill('fmese', MESI.map((m, i) => [String(i + 1).padStart(2, '0'), m]), 'Tutti i mesi');
    this._fill('fanno', anni.map((a) => [a, a]), 'Tutti gli anni');
  }

  _fill(id, options, vuoto) {
    const sel = this._root.getElementById(id);
    const attuale = sel.value;
    sel.innerHTML = `<option value="">${vuoto}</option>` + options.map(([v, t]) => `<option value="${v}">${t}</option>`).join('');
    sel.value = attuale;
  }

  _euro(x) {
    return Number(x || 0).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
  }

  _esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  _filtrate() {
    const r = this._root;
    const q = r.getElementById('q').value.trim().toLowerCase();
    const cat = r.getElementById('fcat').value;
    const stato = r.getElementById('fstato').value;
    const mese = r.getElementById('fmese').value;
    const anno = r.getElementById('fanno').value;
    return (this._fatture || []).filter((f) => {
      const pagata = f.stato === 'Pagato';
      if (stato === 'da' && pagata) return false;
      if (stato === 'pagate' && !pagata) return false;
      if (cat && f.categoria !== cat) return false;
      const sc = String(f.scadenza || '');
      if (anno && sc.slice(0, 4) !== anno) return false;
      if (mese && sc.slice(5, 7) !== mese) return false;
      if (q) {
        const testo = `${f.categoria} ${f.periodo} ${f.note || ''} ${f.nr}`.toLowerCase();
        if (!testo.includes(q)) return false;
      }
      return true;
    });
  }

  _draw() {
    if (!this._fatture) return;
    const r = this._root;
    const tutte = this._fatture;
    const daPagare = tutte.filter((f) => f.stato !== 'Pagato');
    const totale = daPagare.reduce((s, f) => s + Number(f.importo || 0), 0);
    r.getElementById('tot').textContent = 'Da pagare: ' + this._euro(totale) + ' · ' + daPagare.length + ' fatture';

    const lista = this._filtrate();
    const ordinate = [...lista].sort((a, b) => (a.stato === 'Pagato') - (b.stato === 'Pagato') || String(a.scadenza).localeCompare(String(b.scadenza)));
    const html = ordinate.map((f) => {
      const pagata = f.stato === 'Pagato';
      const sub = `scad. ${this._esc(f.scadenza)}` + (pagata ? ` · pagata ${this._esc(f.data_pagamento)}` : '') + (f.note ? ` · ${this._esc(f.note)}` : '');
      const btn = pagata ? '' : `<button class="pay" data-nr="${this._esc(f.nr)}" data-txt="${this._esc(f.categoria)} ${this._esc(f.periodo)}">Pagata</button>`;
      return `<div class="row ${pagata ? 'done' : ''}" data-nr="${this._esc(f.nr)}">
        <div class="dot"></div>
        <div class="txt"><div class="name">${this._esc(f.categoria)} · ${this._esc(f.periodo)}</div><div class="sub">${sub}</div></div>
        <div class="amt">${this._euro(f.importo)}</div>${btn}
      </div>`;
    }).join('') || '<div class="sub">Nessuna fattura con questi filtri</div>';
    r.getElementById('list').innerHTML = html;

    r.querySelectorAll('button.pay').forEach((b) => {
      b.onclick = (ev) => { ev.stopPropagation(); this._paga(b.dataset.nr, b.dataset.txt, b); };
    });
    r.querySelectorAll('.row[data-nr]').forEach((row) => {
      row.onclick = () => this._apri(row.dataset.nr);
    });
  }


  _apri(nr) {
    const f = (this._fatture || []).find((x) => String(x.nr) === String(nr));
    if (!f) return;
    this._editNr = f.nr;
    const r = this._root;
    r.getElementById('e_cat').value = f.categoria || '';
    r.getElementById('e_per').value = f.periodo || '';
    r.getElementById('e_imp').value = f.importo ?? '';
    r.getElementById('e_sca').value = String(f.scadenza || '').slice(0, 10);
    r.getElementById('e_sta').value = f.stato === 'Pagato' ? 'Pagato' : 'Da Pagare';
    r.getElementById('e_dp').value = String(f.data_pagamento || '').slice(0, 10);
    r.getElementById('e_note').value = f.note || '';
    r.getElementById('ov').classList.add('open');
  }

  _chiudi() {
    this._root.getElementById('ov').classList.remove('open');
    this._editNr = null;
  }

  async _salva() {
    const r = this._root;
    const originale = (this._fatture || []).find((x) => x.nr === this._editNr);
    if (!originale) return this._chiudi();
    const record = {
      ...originale,
      categoria: r.getElementById('e_cat').value.trim(),
      periodo: r.getElementById('e_per').value.trim(),
      importo: Number(r.getElementById('e_imp').value || 0),
      scadenza: r.getElementById('e_sca').value,
      stato: r.getElementById('e_sta').value,
      data_pagamento: r.getElementById('e_dp').value || null,
      note: r.getElementById('e_note').value.trim(),
    };
    const ok = r.getElementById('e_ok');
    ok.disabled = true;
    try {
      const res = await this._hass.callApi('POST', 'fatture/modifica', record);
      if (res.ok) { this._chiudi(); this._load(); }
      else alert('Errore: ' + res.errore);
    } catch (e) {
      alert('Errore: ' + e.message);
    } finally {
      ok.disabled = false;
    }
  }

  async _paga(nr, testo, btn) {
    if (this._inCorso) return;
    if (!confirm(`Segnare come pagata "${testo}" con la data di oggi?`)) return;
    this._inCorso = true;
    if (btn) { btn.disabled = true; btn.textContent = '…'; }
    try {
      const r = await this._hass.callApi('POST', 'fatture/paga', { nr: Number(nr) });
      if (r.ok) this._load();
      else alert('Errore: ' + r.errore);
    } catch (e) {
      alert('Errore: ' + e.message);
    } finally {
      this._inCorso = false;
      if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = 'Pagata'; }
    }
  }

  getCardSize() { return 8; }
}

if (!customElements.get('fatture-card-bg')) customElements.define('fatture-card-bg', FattureCardBg);
