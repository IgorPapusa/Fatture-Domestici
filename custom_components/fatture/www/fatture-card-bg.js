// Card Fatture (v1.0.16): legge /api/fatture/lista, filtra con persistenza localStorage + fallback memoria, e paga con /api/fatture/paga.
const CARD_VERSION = '1.0.16';
const MESI = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];
const FILTRI_KEY = 'fatture-card-filtri';

class FattureCardBg extends HTMLElement {
  setConfig(config) {
    this._config = config || {};
    if (!this._root) this._root = this.attachShadow({ mode: 'open' });
    this._root.innerHTML = `
      <style>
        ha-card {
          padding: 16px;
          background: var(--cbg, linear-gradient(160deg, #0f2a4a, #0a1e38));
          border-radius: 18px; box-shadow: none; color: var(--ctxt, #fff);
        }
        .top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
        .tbox { display: flex; flex-direction: column; }
        .title { font-size: 20px; font-weight: 800; letter-spacing: 1px; text-transform: uppercase; color: #fb923c; }
        .ver { font-size: 11px; color: rgba(255,255,255,.45); margin-top: 2px; letter-spacing: .5px; }
        .tot {
          font-size: 15px; font-weight: 700; color: #f87171;
          border: 1.5px solid rgba(248,113,113,.45); border-radius: 14px;
          padding: 10px 14px; background: rgba(248,113,113,.08);
          box-sizing: border-box;
        }
        .filters { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
        input, select {
          width: 100%; box-sizing: border-box; padding: 9px 10px; border-radius: 12px;
          border: 1.5px solid rgba(255,255,255,.15); background: rgba(0,0,0,.25);
          color: #fff; font-size: 14px; font-family: inherit;
        }
        select option { background: #0f2a4a; color: #fff; }
        .cerca-wrap {
          position: relative;
          width: 100%;
          display: flex;
          align-items: center;
        }
        .cerca-wrap .cerca {
          width: 100%;
          padding-right: 36px;
        }
        .cerca-wrap .cerca::-webkit-search-cancel-button {
          -webkit-appearance: none;
          appearance: none;
          display: none;
        }
        .cerca-x {
          position: absolute;
          right: 8px;
          top: 50%;
          transform: translateY(-50%);
          width: 24px;
          height: 24px;
          border: none;
          border-radius: 50%;
          padding: 0;
          display: none;
          align-items: center;
          justify-content: center;
          background: rgba(255,255,255,.14);
          color: #fff;
          font-size: 13px;
          font-weight: 700;
          line-height: 1;
          cursor: pointer;
        }
        .cerca-x:hover { background: rgba(248,113,113,.45); }
        .cerca-x.show { display: flex; }

        .f-cat { border-color: rgba(96,165,250,.75) !important; background: rgba(96,165,250,.16) !important; }
        .f-stato { border-color: rgba(251,191,36,.75) !important; background: rgba(251,191,36,.16) !important; }
        .f-mese { border-color: rgba(167,139,250,.75) !important; background: rgba(167,139,250,.16) !important; }
        .f-anno { border-color: rgba(45,212,191,.75) !important; background: rgba(45,212,191,.16) !important; }
        .row {
          display: flex; align-items: center; gap: 10px; height: 96px; box-sizing: border-box;
          border-radius: 14px; padding: 12px 14px; margin-bottom: 10px;
          border: 1.5px solid rgba(251,146,60,.45);
          background: linear-gradient(90deg, rgba(251,146,60,.12), rgba(251,146,60,.03));
          cursor: pointer;
        }
        .row.done {
          border-color: rgba(74,222,128,.35);
          background: linear-gradient(90deg, rgba(74,222,128,.10), rgba(74,222,128,.02));
          opacity: .85;
        }
        .dot { width: 10px; height: 10px; border-radius: 50%; background: #fbbf24; flex: none; }
        .row.done .dot { background: #4ade80; }
        .txt { flex: 1; min-width: 0; }
        .name { font-size: 15px; font-weight: 700; color: #fff; }
        .sub { font-size: 12px; color: rgba(255,255,255,.6); margin-top: 3px; }
        .txt .name, .txt .sub { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
        .side { display: flex; flex-direction: column; align-items: flex-end; justify-content: center; gap: 6px; flex: none; }
        .amt { font-size: 14px; font-weight: 800; color: #fbbf24; white-space: nowrap; }
        .row.done .amt { color: #4ade80; }
        button {
          border: none; border-radius: 12px; padding: 8px 12px; cursor: pointer;
          font-weight: 700; font-size: 13px; color: #fff; font-family: inherit;
        }
        button.pay { background: linear-gradient(135deg, #22c55e, #15803d); box-shadow: 0 4px 12px rgba(34,197,94,.3); }
        button.mark {
          background: linear-gradient(135deg, #fb923c, #ea580c);
          box-shadow: 0 4px 12px rgba(251,146,60,.3);
          white-space: nowrap; padding: 6px 10px; font-size: 12px; border-radius: 10px;
          min-width: 96px; text-align: center; box-sizing: border-box;
        }
        .badge-paid {
          background: linear-gradient(135deg, #22c55e, #15803d);
          box-shadow: 0 4px 12px rgba(34,197,94,.28);
          color: #fff; font-weight: 700; font-size: 12px;
          padding: 6px 10px; border-radius: 10px;
          min-width: 96px; text-align: center; box-sizing: border-box;
          white-space: nowrap; line-height: normal; user-select: none;
        }
        .badge-paid, button.mark { height: 28px; display: inline-flex; align-items: center; justify-content: center; line-height: 1; }
        .verrow { display: flex; align-items: center; gap: 8px; margin-top: 2px; }
        .gear { background: rgba(255,255,255,.12); border: none; border-radius: 10px; width: 26px; height: 26px; padding: 0; font-size: 14px; line-height: 26px; color: inherit; cursor: pointer; }
        .segt { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; margin: 6px 0 12px; }
        .segt button { background: rgba(255,255,255,.08); border: 1.5px solid rgba(255,255,255,.18); padding: 9px; color: inherit; }
        .segt button.sel { border-color: #60a5fa; background: rgba(96,165,250,.2); }
        .cfgrow { display: flex; justify-content: space-between; align-items: center; margin: 8px 0; font-size: 13px; color: inherit; }
        .cfgrow input[type=color] { width: 56px; height: 34px; padding: 0; border: none; background: none; cursor: pointer; }
        .pagbox textarea { width: 100%; box-sizing: border-box; min-height: 70px; padding: 9px 10px; border-radius: 12px; border: 1.5px solid rgba(255,255,255,.15); background: rgba(0,0,0,.25); color: #fff; font-family: inherit; font-size: 14px; }
        :host(.light) ha-card { background: var(--cbg, #f8fafc); color: var(--ctxt, #1e293b); }
        :host(.light) .title { color: #ea580c; }
        :host(.light) .ver { color: rgba(15,23,42,.55); }
        :host(.light) .gear { background: rgba(15,23,42,.08); color: #1e293b; }
        :host(.light) .tot { background: rgba(239,68,68,.08); color: #b91c1c; border-color: rgba(239,68,68,.4); }
        :host(.light) input, :host(.light) select { background: #ffffff; color: #0f172a; border-color: rgba(15,23,42,.18); }
        :host(.light) select option { background: #ffffff; color: #0f172a; }
        :host(.light) .row { background: #ffffff; border-color: rgba(15,23,42,.10); }
        :host(.light) .row:nth-child(even) { background: #eef2f7; }
        :host(.light) .row.done { background: #f0fdf4; border-color: rgba(22,163,74,.35); opacity: .85; }
        :host(.light) .sub { color: #64748b; }
        :host(.light) .amt { color: #b45309; }
        :host(.light) .row.done .amt { color: #15803d; }
        :host(.light) .ov .box { background: #ffffff; color: #0f172a; border-color: rgba(15,23,42,.18); }
        :host(.light) .ov .box h3 { color: #ea580c; }
        :host(.light) .ov .box label { color: #475569; }
        :host(.light) .ov .box input, :host(.light) .ov .box select, :host(.light) .ov .box textarea { background: #ffffff; color: #0f172a; }
        :host(.light) .segt button, :host(.light) .pagbox textarea { background: #ffffff; color: #0f172a; }
        :host(.light) .pagbox textarea { border-color: rgba(15,23,42,.18); }
        #cfg, #pag { display: none; position: fixed; inset: 0; background: rgba(0,0,0,.6); align-items: center; justify-content: center; z-index: 100; padding: 16px; box-sizing: border-box; }
        #cfg.open, #pag.open { display: flex; }
        #cfg .box, #pag .box { width: 100%; max-width: 420px; background: #0f2a4a; border-radius: 18px; padding: 16px; border: 1.5px solid rgba(251,146,60,.45); box-sizing: border-box; color: #fff; }
        button.ref { background: rgba(255,255,255,.12); }

        .head { display: flex; flex-direction: column; gap: 10px; margin-bottom: 12px; }
        .head .left { display: flex; flex-direction: column; gap: 8px; }
        .head .left .tot { width: 100%; }
        .head .left .cerca-wrap { width: 100%; margin: 0; }
        .head .left .pay { width: 100%; padding: 12px; }
        .head .filters { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .head .filters select { width: 100%; min-width: 0; }

        @media (min-width: 700px) {
          .head {
            display: grid;
            grid-template-columns: minmax(280px, 1.35fr) auto minmax(260px, 1.15fr);
            gap: 12px;
            align-items: start;
          }
          .head .left {
            display: flex;
            flex-direction: column;
            gap: 8px;
          }
          .head .left .tot,
          .head .left .cerca-wrap {
            width: 100%;
          }
          .head .pay {
            width: auto;
            white-space: nowrap;
            padding: 11px 16px;
            align-self: start;
          }
          .head .filters {
            grid-template-columns: 1fr 1fr;
            gap: 8px;
          }
        }

        ha-card.wide #list { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
        ha-card.wide .row { margin-bottom: 0; }
        #list .row:nth-child(even) { background: linear-gradient(90deg, rgba(96,165,250,.14), rgba(96,165,250,.05)); }
        #list .row:nth-child(odd) { background: linear-gradient(90deg, rgba(255,255,255,.04), rgba(255,255,255,.01)); }

        .wz-bar { display: flex; gap: 6px; margin-bottom: 14px; }
        .wz-bar div { flex: 1; height: 5px; border-radius: 3px; background: rgba(255,255,255,.15); }
        .wz-bar div.on { background: #60a5fa; }
        .wz-title { font-size: 13px; color: rgba(255,255,255,.6); margin-bottom: 4px; }
        .wz-q { font-size: 20px; font-weight: 800; color: #fff; margin-bottom: 14px; }
        .cats { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 8px; }
        .cats button { background: rgba(255,255,255,.07); border: 1.5px solid rgba(255,255,255,.15); padding: 12px 8px; }
        .cats button.sel { border-color: #60a5fa; background: rgba(96,165,250,.18); }
        .opz { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
        .opz button { background: rgba(255,255,255,.07); border: 1.5px solid rgba(255,255,255,.15); padding: 12px; }
        .opz button.sel { border-color: #4ade80; background: rgba(74,222,128,.15); }
        .wz-nav { display: flex; justify-content: space-between; gap: 8px; margin-top: 16px; }
        .ov { position: fixed; inset: 0; background: rgba(0,0,0,.6); display: none; align-items: center; justify-content: center; z-index: 99; padding: 16px; box-sizing: border-box; }
        .ov.open { display: flex; }
        .box { width: 100%; max-width: 420px; max-height: 90vh; overflow: auto; background: #0f2a4a; border-radius: 18px; padding: 16px; border: 1.5px solid rgba(251,146,60,.45); box-sizing: border-box; }
        .box h3 { margin: 0 0 12px; color: #fb923c; font-size: 16px; text-transform: uppercase; letter-spacing: 1px; }
        .box label { display: block; font-size: 12px; color: rgba(255,255,255,.7); margin: 8px 0 4px; }
        .box input, .box select, .box textarea { width: 100%; box-sizing: border-box; padding: 9px 10px; border-radius: 12px; border: 1.5px solid rgba(255,255,255,.15); background: rgba(0,0,0,.25); color: #fff; font-size: 14px; font-family: inherit; }
        .box textarea { min-height: 60px; resize: vertical; }
        .dw { position: relative; width: 100%; }
        .dw input[type=date] {
          width: 100%; min-width: 0; height: 42px; display: block; box-sizing: border-box;
          padding: 9px 44px 9px 12px; -webkit-appearance: none; appearance: none;
        }
        .dw input[type=date]::-webkit-calendar-picker-indicator {
          opacity: 0; position: absolute; right: 0; top: 0; width: 44px; height: 100%; cursor: pointer;
        }
        .dw .cal { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); font-size: 18px; pointer-events: none; line-height: 1; }
        .acts { display: flex; gap: 8px; align-items: center; margin-top: 14px; }
        .acts .sp { flex: 1; }
        button.sec { background: rgba(255,255,255,.12); }
        button.del { background: rgba(248,113,113,.18); color: #f87171; border: 1.5px solid rgba(248,113,113,.6); }
        button.del.armed { animation: blink .7s infinite; background: #dc2626; color: #fff; border-color: #fca5a5; }
        @keyframes blink { 0%, 100% { opacity: 1; } 50% { opacity: .3; } }
      </style>
      <ha-card>
        <div class="top"><div class="tbox"><div class="title">Fatture</div><div class="verrow"><div class="ver">v${CARD_VERSION}</div><button class="gear" id="gear" title="Impostazioni">⚙</button></div></div><button class="ref" id="ref">Aggiorna</button></div>
        <div class="head">
          <div class="left">
            <div class="tot" id="tot"></div>
            <div class="cerca-wrap">
              <input class="cerca" id="q" type="text" placeholder="Cerca fattura…" autocomplete="off">
              <button type="button" class="cerca-x" id="q_clear" title="Cancella ricerca" aria-label="Cancella ricerca">✕</button>
            </div>
          </div>
          <button class="pay" id="nuova">+ Nuova fattura</button>
          <div class="filters">
            <select id="fcat" class="f-cat"><option value="">Tutte le categorie</option></select>
            <select id="fstato" class="f-stato">
              <option value="">Tutte</option>
              <option value="da">Da pagare</option>
              <option value="pagate">Pagate</option>
            </select>
            <select id="fmese" class="f-mese"><option value="">Tutti i mesi</option></select>
            <select id="fanno" class="f-anno"><option value="">Tutti gli anni</option></select>
          </div>
        </div>
        <div id="list"><div class="sub">Caricamento…</div></div>
      </ha-card>
      <div class="ov" id="cfg" hidden>
        <div class="box">
          <h3>Impostazioni card</h3>
          <div class="segt">
            <button id="t_scuro">Scuro</button>
            <button id="t_chiaro">Chiaro</button>
          </div>
          <div class="cfgrow">Colore sfondo <input type="color" id="c_bg"></div>
          <div class="cfgrow">Colore testo <input type="color" id="c_txt"></div>
          <div class="nav"><button class="sec" id="c_reset">Ripristina</button><button class="pay" id="c_ok">Fatto</button></div>
        </div>
      </div>
      <div class="ov" id="pag" hidden>
        <div class="box pagbox">
          <h3>Conferma pagamento</h3>
          <div id="p_txt" class="sub" style="margin-bottom:10px"></div>
          <label>Nota (facoltativa)</label>
          <textarea id="p_note" placeholder="Es. pagata in posta, rimborso richiesto…"></textarea>
          <div class="nav"><button class="sec" id="p_no">Annulla</button><button class="pay" id="p_ok">Conferma</button></div>
        </div>
      </div>
      <div class="ov" id="ov">
        <div class="box">
          <h3 id="e_titolo">Modifica fattura</h3>
          <label>Categoria</label><input id="e_cat">
          <label>Periodo</label><input id="e_per">
          <label>Importo (€)</label><input id="e_imp" type="number" step="0.01">
          <label>Scadenza</label>
          <div class="dw"><input id="e_sca" type="date"><span class="cal">📅</span></div>
          <label>Stato</label>
          <select id="e_sta"><option value="Da Pagare">Da pagare</option><option value="Pagato">Pagato</option></select>
          <label>Data pagamento</label>
          <div class="dw"><input id="e_dp" type="date"><span class="cal">📅</span></div>
          <label>Note</label><textarea id="e_note"></textarea>
          <div class="acts">
            <button class="del" id="e_del">Elimina</button>
            <span class="sp"></span>
            <button class="sec" id="e_no">Annulla</button>
            <button class="pay" id="e_ok">Salva</button>
          </div>
        </div>
      </div>
      <div class="ov" id="wz">
        <div class="box">
          <div class="wz-bar" id="wz_bar"></div>
          <div class="wz-title" id="wz_t"></div>
          <div class="wz-q" id="wz_q"></div>
          <div id="wz_body"></div>
          <div class="wz-nav">
            <button class="sec" id="wz_back">Indietro</button>
            <button class="pay" id="wz_next">Avanti</button>
          </div>
          <div class="wz-nav"><button class="sec" id="wz_x" style="width:100%">Annulla</button></div>
        </div>
      </div>`;
    const r = this._root;
    this._applicaTema();
    r.getElementById('gear').onclick = () => this._apriCfg();
    r.getElementById('c_ok').onclick = () => this._chiudiCfg();
    r.getElementById('t_scuro').onclick = () => this._impostaTema({ mode: 'scuro' });
    r.getElementById('t_chiaro').onclick = () => this._impostaTema({ mode: 'chiaro' });
    r.getElementById('c_bg').oninput = (e) => this._impostaTema({ bg: e.target.value });
    r.getElementById('c_txt').oninput = (e) => this._impostaTema({ txt: e.target.value });
    r.getElementById('c_reset').onclick = () => this._impostaTema({ mode: 'scuro', bg: '', txt: '' }, true);
    r.getElementById('p_no').onclick = () => this._chiudiPag();
    r.getElementById('p_ok').onclick = () => this._confermaPag();
    r.getElementById('ref').onclick = () => this._load();
    r.querySelector('ha-card').classList.toggle('wide', this._config.layout === 'wide');
    r.getElementById('e_no').onclick = () => this._chiudi();
    r.getElementById('e_ok').onclick = () => this._salva();
    r.getElementById('e_del').onclick = () => this._eliminaClick();
    r.getElementById('nuova').onclick = () => this._nuova();
    r.getElementById('wz_back').onclick = () => this._wzIndietro();
    r.getElementById('wz_next').onclick = () => this._wzAvanti();
    r.getElementById('wz_x').onclick = () => this._wzChiudi();
    r.getElementById('q_clear').onclick = () => {
      const qEl = r.getElementById('q');
      qEl.value = '';
      this._aggiornaClearX();
      this._salvaFiltri();
      this._draw();
      qEl.focus();
    };
    ['q','fcat','fstato','fmese','fanno'].forEach((id) => {
      r.getElementById(id).addEventListener(id === 'q' ? 'input' : 'change', () => {
        if (id === 'q') this._aggiornaClearX();
        this._salvaFiltri();
        this._draw();
      });
    });
    this._loaded = false;
  }

  _tema() {
    let t = { mode: 'scuro', bg: '', txt: '' };
    try { t = Object.assign(t, JSON.parse(localStorage.getItem('fatture-card-tema') || '{}')); } catch (e) {}
    return t;
  }

  _impostaTema(parziale, reset) {
    const t = reset ? Object.assign({}, parziale) : Object.assign(this._tema(), parziale);
    try { localStorage.setItem('fatture-card-tema', JSON.stringify(t)); } catch (e) {}
    this._applicaTema();
    this._draw();
  }

  _applicaTema() {
    const t = this._tema();
    this.classList.toggle('light', t.mode === 'chiaro');
    if (t.bg) this.style.setProperty('--cbg', t.bg); else this.style.removeProperty('--cbg');
    if (t.txt) this.style.setProperty('--ctxt', t.txt); else this.style.removeProperty('--ctxt');
    const r = this._root;
    if (!r || !r.getElementById('t_scuro')) return;
    r.getElementById('t_scuro').classList.toggle('sel', t.mode !== 'chiaro');
    r.getElementById('t_chiaro').classList.toggle('sel', t.mode === 'chiaro');
    r.getElementById('c_bg').value = t.bg || (t.mode === 'chiaro' ? '#f8fafc' : '#0f2a4a');
    r.getElementById('c_txt').value = t.txt || (t.mode === 'chiaro' ? '#1e293b' : '#ffffff');
  }

  _apriCfg() { this._applicaTema(); this._root.getElementById('cfg').classList.add('open'); }

  _chiudiCfg() { this._root.getElementById('cfg').classList.remove('open'); }

  _coloreCategoria(cat) {
    const c0 = this._coloreBase(cat);
    if (!this.classList.contains('light')) return c0;
    const n = parseInt(c0.slice(1), 16);
    const sc = (v) => Math.round(v * 0.62).toString(16).padStart(2, '0');
    return '#' + sc((n >> 16) & 255) + sc((n >> 8) & 255) + sc(n & 255);
  }

  _coloreBase(cat) {
    const c = String(cat || '').trim().toLowerCase();
    if (c.includes('andrea')) return '#60a5fa';        // Scuola Andreas -> blu
    if (c.includes('alessio')) return '#fb923c';       // Scuola Alessio -> arancione
    if (c.includes('luce')) return '#c084fc';          // Luce -> viola
    if (c.includes('gas')) return '#4ade80';           // Gas -> verde
    if (c.includes('acqua')) return '#22d3ee';         // Acqua -> azzurro/ciano
    if (c.includes('tari')) return '#a3e635';          // Tari -> lime
    if (c.includes('assicuraz')) return '#f472b6';     // Assicurazioni Auto -> rosa
    if (c.includes('bollo')) return '#facc15';         // Bollo Auto -> giallo
    if (c.includes('revisione')) return '#2dd4bf';     // Revisione Auto -> teal
    if (c.includes('lavori auto')) return '#fb7185';   // Lavori Auto -> corallo
    const palette = ['#60a5fa', '#fb923c', '#c084fc', '#4ade80', '#22d3ee', '#f472b6', '#facc15', '#2dd4bf', '#a3e635', '#fb7185'];
    let h = 0;
    for (let i = 0; i < c.length; i++) h = (h * 31 + c.charCodeAt(i)) >>> 0;
    return palette[h % palette.length];
  }

  _aggiornaClearX() {
    const r = this._root;
    const qEl = r.getElementById('q');
    const btn = r.getElementById('q_clear');
    if (btn && qEl) btn.classList.toggle('show', Boolean(qEl.value && qEl.value.length > 0));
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
      this._ripristinaFiltri();
      this._draw();
      requestAnimationFrame(() => this._ripristinaFiltri());
    } catch (e) {
      this._root.getElementById('list').textContent = 'Errore: ' + this._dettaglio(e);
    }
  }

  _salvaFiltri() {
    const r = this._root;
    const f = {
      q: r.getElementById('q')?.value ?? '',
      fcat: r.getElementById('fcat')?.value ?? '',
      fstato: r.getElementById('fstato')?.value ?? '',
      fmese: r.getElementById('fmese')?.value ?? '',
      fanno: r.getElementById('fanno')?.value ?? '',
    };
    this._filtriSalvati = f;
    try { localStorage.setItem(FILTRI_KEY, JSON.stringify(f)); } catch (e) {}
  }

  _ripristinaFiltri() {
    const r = this._root;
    let f = this._filtriSalvati || null;
    try {
      const raw = localStorage.getItem(FILTRI_KEY);
      if (raw) f = JSON.parse(raw);
    } catch (e) {}
    if (!f) { this._aggiornaClearX(); return; }
    this._filtriSalvati = f;
    const qEl = r.getElementById('q');
    if (qEl) qEl.value = f.q || '';
    this._aggiornaClearX();
    ['fcat', 'fstato', 'fmese', 'fanno'].forEach((id) => {
      const sel = r.getElementById(id);
      if (!sel) return;
      const v = f[id] || '';
      const esiste = !v || Array.from(sel.options).some((o) => o.value === v);
      sel.value = esiste ? v : '';
    });
  }

  _riempiFiltri() {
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

  _dettaglio(e) {
    if (!e) return 'errore sconosciuto';
    if (typeof e === 'string') return e;
    if (e.message) return e.message;
    if (e.error && e.error.message) return e.error.message;
    if (e.status_code || e.status) return 'codice ' + (e.status_code || e.status) + ' dal server';
    try { return JSON.stringify(e); } catch (x) { return 'errore del server'; }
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
    // Quando c'è testo nella barra di ricerca, cerca su TUTTO lo storico ignorando i filtri
    if (q) {
      return (this._fatture || []).filter((f) => {
        const testo = `${f.categoria || ''} ${f.periodo || ''} ${f.scadenza || ''} ${f.data_pagamento || ''} ${f.stato || ''} ${f.importo ?? ''} ${f.note || ''} ${f.nr ?? ''}`.toLowerCase();
        return testo.includes(q);
      });
    }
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
      const col = this._coloreCategoria(f.categoria);
      const badge = pagata
        ? `<div class="badge-paid">Pagato</div>`
        : `<button class="mark" data-nr="${this._esc(f.nr)}" data-txt="${this._esc(f.categoria)} ${this._esc(f.periodo)}">Segna pagata</button>`;
      return `<div class="row ${pagata ? 'done' : ''}" data-nr="${this._esc(f.nr)}">
        <div class="dot" style="background:${pagata ? '#4ade80' : col}"></div>
        <div class="txt"><div class="name" style="color:${col}">${this._esc(f.categoria)} · ${this._esc(f.periodo)}</div><div class="sub">${sub}</div></div>
        <div class="side"><div class="amt">${this._euro(f.importo)}</div>${badge}</div>
      </div>`;
    }).join('') || '<div class="sub">Nessuna fattura con questi filtri</div>';
    r.getElementById('list').innerHTML = html;

    r.querySelectorAll('#list button.mark').forEach((b) => {
      b.onclick = (ev) => { ev.stopPropagation(); this._paga(b.dataset.nr, b.dataset.txt, b); };
    });
    r.querySelectorAll('.row[data-nr]').forEach((row) => {
      row.onclick = () => this._apri(row.dataset.nr);
    });
  }

  _nuova() {
    this._wzApri();
  }

  _wzCategorie() {
    const pred = ['Luce','Gas','Acqua','Tari','Scuola Alessio','Scuola Andreas','Bollo Auto','Revisione Auto','Assicurazioni Auto','Lavori Auto'];
    const dati = (this._fatture || []).map((f) => f.categoria).filter(Boolean);
    return [...new Set([...pred, ...dati])];
  }

  _wzApri() {
    this._wz = { step: 0, dati: { stato: 'Da Pagare' } };
    this._root.getElementById('wz').classList.add('open');
    this._wzRender();
  }

  _wzChiudi() {
    this._root.getElementById('wz').classList.remove('open');
    this._wz = null;
  }

  _wzIndietro() {
    if (this._wz.step > 0) { this._wzSalvaCampo(); this._wz.step--; this._wzRender(); }
  }

  _wzSalvaCampo() {
    const b = this._root.getElementById('wz_body');
    const el = b.querySelector('input,textarea');
    if (el && this._wz.step !== 0 && this._wz.step !== 4) this._wz.dati[this._wz.campo] = el.value.trim();
    if (this._wz.step === 2) this._wz.dati.importo = Number(String(this._wz.dati.importo || '0').replace(',', '.'));
  }

  async _wzAvanti() {
    const w = this._wz;
    const r = this._root;
    this._wzSalvaCampo();
    if (w.step === 0 && !w.dati.categoria) return alert('Scegli una categoria');
    if (w.step === 1 && !w.dati.periodo) return alert('Scrivi il periodo');
    if (w.step === 2 && !(w.dati.importo > 0)) return alert('Scrivi un importo');
    if (w.step === 3 && !w.dati.scadenza) return alert('Scegli la scadenza');
    if (w.step < 4) { w.step++; return this._wzRender(); }
    const btn = r.getElementById('wz_next');
    btn.disabled = true;
    try {
      const d = w.dati;
      const res = await this._hass.callApi('POST', 'fatture/aggiungi', {
        categoria: d.categoria, periodo: d.periodo, importo: Number(d.importo),
        scadenza: d.scadenza, stato: d.stato, data_pagamento: d.stato === 'Pagato' ? new Date().toISOString().slice(0,10) : null,
        note: (d.note || '').trim(),
      });
      if (res && res.ok) { this._wzChiudi(); this._load(); }
      else if (res && res.errore) alert('Errore nel file Excel: ' + res.errore);
      else alert('Il server non ha accettato la richiesta. Controlla che Home Assistant sia stato riavviato dopo l\'ultimo aggiornamento di __init__.py.');
    } catch (e) {
      alert('Errore di collegamento: ' + this._dettaglio(e) + '. Riavvia Home Assistant e riprova.');
    } finally {
      btn.disabled = false;
    }
  }

  _wzRender() {
    const r = this._root;
    const w = this._wz;
    const titoli = ['Categoria', 'Periodo', 'Importo', 'Scadenza', 'Stato e note'];
    const domande = ['Di che fattura si tratta?', 'Per quale periodo?', 'Quanto importo?', 'Quando scade?', 'Come la segno?'];
    r.getElementById('wz_bar').innerHTML = [0,1,2,3,4].map((i) => `<div class="${i <= w.step ? 'on' : ''}"></div>`).join('');
    r.getElementById('wz_t').textContent = `Nuova fattura · ${w.step + 1}/5 · ${titoli[w.step]}`;
    r.getElementById('wz_q').textContent = domande[w.step];
    r.getElementById('wz_back').style.visibility = w.step === 0 ? 'hidden' : 'visible';
    r.getElementById('wz_next').textContent = w.step === 4 ? 'Salva' : 'Avanti';
    const b = r.getElementById('wz_body');
    const esc = (x) => String(x ?? '').replace(/"/g, '&quot;');
    if (w.step === 0) {
      w.campo = 'categoria';
      b.innerHTML = `<div class="cats">${this._wzCategorie().map((c) =>
        `<button class="${w.dati.categoria === c ? 'sel' : ''}" data-c="${esc(c)}">${c}</button>`).join('')}</div>`;
      b.querySelectorAll('button[data-c]').forEach((btn) => btn.onclick = () => {
        w.dati.categoria = btn.dataset.c;
        b.querySelectorAll('button[data-c]').forEach((x) => x.classList.toggle('sel', x === btn));
      });
    } else if (w.step === 1) {
      w.campo = 'periodo';
      const tipi = ['Mensile','Bimestrale','Trimestrale','Semestrale','Annuale','Biennale'];
      b.innerHTML = `<div class="cats">${tipi.map((t) =>
        `<button data-t="${t}">${t}</button>`).join('')}</div>
        <label style="font-size:12px;opacity:.7;display:block;margin-top:10px">Periodo (puoi modificarlo)</label>
        <input id="wz_in" value="${esc(w.dati.periodo)}" placeholder="es. Nov 2026 oppure Dic 2026-Nov 2028">`;
      b.querySelectorAll('button[data-t]').forEach((btn) => btn.onclick = () => {
        const inp = r.getElementById('wz_in');
        if (!inp.value.trim()) inp.value = btn.dataset.t;
        else inp.value = btn.dataset.t + ' · ' + inp.value.trim();
        w.dati.periodo = inp.value;
        b.querySelectorAll('button[data-t]').forEach((x) => x.classList.toggle('sel', x === btn));
      });
    } else if (w.step === 2) {
      w.campo = 'importo';
      b.innerHTML = `<input id="wz_in" type="text" inputmode="decimal" value="${esc(w.dati.importo)}" placeholder="0,00">`;
    } else if (w.step === 3) {
      w.campo = 'scadenza';
      b.innerHTML = `<div class="dw"><input id="wz_in" type="date" value="${esc(w.dati.scadenza)}"><span class="cal">📅</span></div>`;
    } else {
      w.campo = 'note';
      const st = w.dati.stato || 'Da Pagare';
      b.innerHTML = `<div class="opz">
          <button data-s="Da Pagare" class="${st === 'Da Pagare' ? 'sel' : ''}">Da pagare</button>
          <button data-s="Pagato" class="${st === 'Pagato' ? 'sel' : ''}">Pagata</button>
        </div>
        <label style="font-size:12px;opacity:.7;display:block;margin-top:12px">Note (facoltativo)</label>
        <textarea id="wz_in" placeholder="Inserisci note">${esc(w.dati.note)}</textarea>`;
      b.querySelectorAll('button[data-s]').forEach((btn) => btn.onclick = () => {
        w.dati.stato = btn.dataset.s;
        b.querySelectorAll('button[data-s]').forEach((x) => x.classList.toggle('sel', x === btn));
      });
    }
    const inp = r.getElementById('wz_in');
    if (inp && w.campo) {
      const v = w.dati[w.campo];
      if (v !== undefined && v !== null) inp.value = v;
    }
  }

  _apri(nr) {
    const f = (this._fatture || []).find((x) => String(x.nr) === String(nr));
    if (!f) return;
    this._editNr = f.nr;
    this._disarm();
    const r = this._root;
    r.getElementById('e_titolo').textContent = 'Modifica fattura';
    r.getElementById('e_cat').value = f.categoria || '';
    r.getElementById('e_per').value = f.periodo || '';
    r.getElementById('e_imp').value = f.importo ?? '';
    r.getElementById('e_sca').value = String(f.scadenza || '').slice(0, 10);
    r.getElementById('e_sta').value = f.stato === 'Pagato' ? 'Pagato' : 'Da Pagare';
    r.getElementById('e_dp').value = String(f.data_pagamento || '').slice(0, 10);
    r.getElementById('e_note').value = f.note || '';
    r.getElementById('e_del').style.display = '';
    r.getElementById('ov').classList.add('open');
  }

  // Elimina in due passi: primo tocco fa lampeggiare il pulsante, il secondo entro 4 secondi elimina.
  _eliminaClick() {
    const b = this._root.getElementById('e_del');
    if (!this._delArmed) {
      this._delArmed = true;
      b.classList.add('armed');
      b.textContent = 'Conferma elimina';
      clearTimeout(this._delT);
      this._delT = setTimeout(() => this._disarm(), 4000);
      return;
    }
    this._disarm();
    this._elimina();
  }

  _disarm() {
    this._delArmed = false;
    clearTimeout(this._delT);
    const b = this._root && this._root.getElementById('e_del');
    if (b) { b.classList.remove('armed'); b.textContent = 'Elimina'; }
  }

  async _elimina() {
    const nr = this._editNr;
    if (nr === null || nr === undefined) return;
    try {
      const res = await this._hass.callApi('POST', 'fatture/elimina', { nr: Number(nr) });
      if (res && res.ok) {
        this._fatture = (this._fatture || []).filter((x) => String(x.nr) !== String(nr));
        this._chiudi();
        this._draw();
        this._load();
      }
      else if (res && res.errore) alert('Errore nel file Excel: ' + res.errore);
      else alert('Il server non ha accettato la richiesta. Riavvia Home Assistant e riprova.');
    } catch (e) {
      alert('Errore di collegamento: ' + this._dettaglio(e) + '. Riavvia Home Assistant e riprova.');
    }
  }

  _chiudi() {
    this._disarm();
    this._root.getElementById('ov').classList.remove('open');
    this._editNr = null;
  }

  async _salva() {
    const r = this._root;
    const nuova = this._editNr === null;
    const originale = nuova ? {} : (this._fatture || []).find((x) => x.nr === this._editNr);
    if (!nuova && !originale) return this._chiudi();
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
      const res = await this._hass.callApi('POST', nuova ? 'fatture/aggiungi' : 'fatture/modifica', record);
      if (res.ok) { this._chiudi(); this._load(); }
      else alert('Errore: ' + res.errore);
    } catch (e) {
      alert('Errore: ' + this._dettaglio(e));
    } finally {
      ok.disabled = false;
    }
  }

  _paga(nr, testo, btn) {
    if (this._inCorso) return;
    this._pagNr = nr;
    this._pagBtn = btn;
    const r = this._root;
    r.getElementById('p_txt').textContent = testo;
    r.getElementById('p_note').value = '';
    r.getElementById('pag').classList.add('open');
  }

  _chiudiPag() {
    this._root.getElementById('pag').classList.remove('open');
    this._pagNr = null;
  }

  async _confermaPag() {
    const r = this._root;
    const nota = r.getElementById('p_note').value.trim();
    const nr = this._pagNr;
    const btn = this._pagBtn;
    if (nr === null || nr === undefined) return this._chiudiPag();
    const ok = r.getElementById('p_ok');
    ok.disabled = true;
    this._inCorso = true;
    if (btn && btn.isConnected) { btn.disabled = true; btn.textContent = '…'; }
    try {
      const res = await this._hass.callApi('POST', 'fatture/paga', { nr: Number(nr), nota: nota });
      if (res.ok) { this._chiudiPag(); this._load(); }
      else alert('Errore: ' + res.errore);
    } catch (e) {
      alert('Errore: ' + this._dettaglio(e));
    } finally {
      ok.disabled = false;
      this._inCorso = false;
      if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = 'Segna pagata'; }
    }
  }

  getCardSize() { return 8; }
}

if (!customElements.get('fatture-card-bg')) customElements.define('fatture-card-bg', FattureCardBg);
