// Card Fatture (v1.40): lista fatture, filtri, ricerca su tutte, calendario scuro, inserimento a passi, conferma pagamento con nota.
const CARD_VERSION = '1.40';
const MESI = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];
const GIORNI = ['lu','ma','me','gi','ve','sa','do'];
const FILTRI_KEY = 'fatture-card-filtri';
const TEMA_KEY = 'fatture-card-tema';
const CAT_COLOR = {
  'Luce': '#a78bfa', 'Gas': '#4ade80', 'Acqua': '#38bdf8', 'Tari': '#2dd4bf',
  'Scuola Alessio': '#fb923c', 'Scuola Andreas': '#60a5fa', 'Bollo Auto': '#cbd5e1',
  'Revisione Auto': '#f472b6', 'Assicurazioni Auto': '#e879f9', 'Lavori Auto': '#facc15',
};
const PALETTE = ['#f87171','#fbbf24','#34d399','#22d3ee','#818cf8','#f472b6','#a3e635','#fb7185'];

class FattureCardBg extends HTMLElement {
  setConfig(config) {
    this._config = config || {};
    this._fatture = this._fatture || null;
    this._cal = this._cal || {};
    this._calCont = this._calCont || {};
    this._calSempre = this._calSempre || {};
    this._calAperto = this._calAperto || null;
    this._extra = this._extra || [];
    this._base = this._base || [];
    if (!this._root) {
      this._root = this.attachShadow({ mode: 'open' });
      this._root.innerHTML = this._html();
      this._bind();
    }
    this._applicaTema();
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._loaded) { this._loaded = true; this._load(); }
  }

  getCardSize() { return 8; }

  _html() {
    return `
<style>${this._css()}</style>
<ha-card>
  <div class="top">
    <div class="tbox">
      <div class="title">Fatture</div>
      <div class="verrow"><div class="ver">v${CARD_VERSION}</div><button class="gear" id="gear" title="Impostazioni">⚙</button></div>
    </div>
    <button class="ref" id="ref">Aggiorna</button>
  </div>
  <div class="head">
    <button class="pay" id="nuova">+ Nuova fattura</button>
    <div class="left">
      <div class="tot" id="tot"></div>
      <div class="sbox" id="sbox"><input class="cerca" id="q" type="search" placeholder="Cerca in tutte le fatture…"><button type="button" class="xclr" id="qx" title="Cancella">×</button></div>
    </div>
    <div class="filters">
      <select id="fcat" class="f-cat"></select>
      <select id="fstato" class="f-stato">
        <option value="">Tutte</option><option value="da">Da pagare</option><option value="pagate">Pagate</option>
      </select>
      <select id="fmese" class="f-mese"></select>
      <select id="fanno" class="f-anno"></select>
    </div>
    <div class="ordbox"><span class="ordicon" title="Ordina per" aria-label="Ordina per"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4"/></svg></span><select id="ordine" aria-label="Ordina per"><option value="default">Da pagare: prossime scadenze · Pagate: più recenti</option><option value="nr">Numero (dal più recente)</option><option value="imp">Importo (dal più alto)</option><option value="cat">Categoria (A-Z)</option></select></div>
  </div>
  <div id="list"><div class="sub">Caricamento…</div></div>
</ha-card>

<div class="ov" id="cfg">
  <div class="box">
    <h3>Impostazioni card</h3>
    <div class="segt"><button id="t_scuro">Scuro</button><button id="t_chiaro">Chiaro</button></div>
    <div class="cfgrow">Colore sfondo <input type="color" id="c_bg"></div>
    <div class="cfgrow">Colore testo <input type="color" id="c_txt"></div>
    <div class="cfgsec"><b>Tipologie aggiunte</b><div class="extras" id="cfg_extras"></div></div>
    <div class="nav"><button class="sec" id="c_reset">Ripristina</button><button class="pay" id="c_ok">Fatto</button></div>
  </div>
</div>

<div class="ov" id="pag">
  <div class="box">
    <h3>Conferma pagamento</h3>
    <div id="p_txt" class="sub"></div>
    <label>Nota (facoltativa)</label>
    <textarea id="p_note" placeholder="Es. pagata in posta, rimborso richiesto…"></textarea>
    <div class="nav"><button class="sec" id="p_no">Annulla</button><button class="pay" id="p_ok">Conferma</button></div>
  </div>
</div>

<div class="ov" id="wz">
  <div class="box wbox">
    <div class="wz-bar" id="wz_bar"></div>
    <div class="wz-t" id="wz_t"></div>
    <div class="wz-q" id="wz_q"></div>
    <div id="wz_body"></div>
    <div class="wz-extra" id="wz_extra"></div>
    <div class="err" id="wz_err"></div>
    <div class="nav wznav">
      <button class="sec" id="wz_back">Indietro</button>
      <button class="sec" id="wz_x">Annulla</button>
      <button class="nx" id="wz_next">Avanti</button>
    </div>
  </div>
</div>

<div class="ov" id="ed">
  <div class="box edbox">
    <h3>Modifica fattura</h3>
    <div class="edgrid">
      <div class="ef"><label>Categoria</label><input id="e_cat" type="hidden"><button type="button" class="catb" id="e_catbtn" style="width:100%"><span id="e_catlbl"></span></button></div>
      <div class="ef"><label>Periodo</label><input id="e_per"></div>
      <div class="ef"><label>Importo (€)</label><input id="e_imp" type="text" inputmode="decimal"></div>
      <div class="ef" id="e_m3_box"><label>Consumo (m³)</label><input id="e_m3" type="text" inputmode="decimal"></div>
      <div class="ef"><label>Stato</label><select id="e_sta"><option value="Da Pagare">Da pagare</option><option value="Pagato">Pagato</option></select></div>
      <div class="ef full"><label>Scadenza</label><div id="cal_e_sca"></div></div>
      <div class="ef full"><label>Data pagamento</label><div id="cal_e_dp"></div></div>
      <div class="ef full"><label>Note</label><textarea id="e_note"></textarea></div>
    </div>
    <div class="acts">
      <button class="del" id="e_del">Elimina</button>
      <span class="sp"></span>
      <button class="sec" id="e_no">Annulla</button>
      <button class="nx" id="e_ok">Salva</button>
    </div>
  </div>
</div>

<div class="ov" id="catpop">
  <div class="box">
    <h3>Scegli tipologia</h3>
    <div class="cats" id="cp_list"></div>
    <div class="addcat"><input id="cp_new" placeholder="Nuova tipologia…"><button type="button" class="addbtn" id="cp_add">+ Aggiungi</button></div>
    <div class="nav"><button class="sec" id="cp_no">Chiudi</button></div>
  </div>
</div>

<div class="ov" id="esito">
  <div class="box esbox">
    <div class="check" id="es_icon">✓</div>
    <div class="es-t" id="es_t"></div>
    <div class="es-d" id="es_d"></div>
    <button class="nx" id="es_ok">OK</button>
  </div>
</div>`;
  }

  _css() {
    return `
:host{display:block}
ha-card{padding:16px;background:var(--cbg,linear-gradient(160deg,#0f2a4a,#0a1e38));border-radius:18px;box-shadow:none;color:var(--ctxt,#fff);font-family:-apple-system,system-ui,sans-serif}
.top{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:12px}
.title{font-size:20px;font-weight:800;letter-spacing:1px;text-transform:uppercase;color:#fb923c}
.verrow{display:flex;align-items:center;gap:8px;margin-top:2px}
.ver{font-size:11px;color:rgba(255,255,255,.45)}
.gear{background:rgba(255,255,255,.12);border:none;border-radius:10px;width:26px;height:26px;padding:0;font-size:14px;color:inherit;cursor:pointer}
.calfield{width:100%;display:flex;justify-content:space-between;align-items:center;background:rgba(0,0,0,.25);border:1.5px solid rgba(255,255,255,.15);border-radius:12px;padding:10px 12px;color:#fff;font-size:15px;cursor:pointer;font-family:inherit}
.extras{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}
.chip{display:inline-flex;align-items:center;gap:6px;background:rgba(255,255,255,.1);border-radius:999px;padding:4px 6px 4px 10px;font-size:12px;color:#fff}
.chip button{background:rgba(248,113,113,.25);border:none;border-radius:50%;width:20px;height:20px;color:#fff;font-weight:800;cursor:pointer;line-height:1;padding:0}
.edgrid{display:block}
.ef{margin-bottom:4px}
.ef.full{grid-column:1/-1}
.cfgsec{margin-top:14px;padding-top:12px;border-top:1px solid rgba(255,255,255,.12)}
.cfgsec b{font-size:13px;color:rgba(255,255,255,.8)}
@media (min-width:700px){
  .edbox{max-width:920px}
  .edgrid{display:grid;grid-template-columns:1fr 1fr;gap:0 18px}
}

.filters select option,.box select option{background:#0f2a4a;color:#fff}
.chip{border-radius:999px}

.catfield{width:100%;display:flex;justify-content:space-between;align-items:center;background:rgba(0,0,0,.25);border:1.5px solid rgba(255,255,255,.15);border-radius:12px;padding:10px 12px;color:#fff;font-size:15px;cursor:pointer;font-family:inherit}
.ed-edit{font-size:12px;color:#93c5fd;font-weight:700}
.acts button{cursor:pointer;font-weight:700;border-radius:12px;padding:10px 14px;font-family:inherit;font-size:14px}
.acts .sec{background:rgba(148,163,184,.15);border:1.5px solid rgba(148,163,184,.6);color:#e2e8f0}
.acts .nx{background:rgba(34,197,94,.18);border:1.5px solid rgba(34,197,94,.7);color:#86efac;box-shadow:none}
.acts .del{background:rgba(248,113,113,.18);border:1.5px solid rgba(248,113,113,.6);color:#f87171}

.ref{background:rgba(255,255,255,.12);border:none;border-radius:12px;padding:8px 12px;color:#fff;font-weight:700;cursor:pointer}
.head{display:flex;flex-direction:column;gap:8px;margin-bottom:12px}
.head .left{display:contents}
.head #nuova{order:0;width:100%;margin:0}
.head .tot{order:1}
.head .sbox{order:2}
.head .filters{order:3}
.head .ordbox{order:4}
.left{display:grid;grid-template-columns:1fr;gap:8px;align-items:stretch;margin-bottom:6px}
.left .pay{grid-column:1/-1;order:-1}
.left .tot{grid-column:1;border:1.5px solid rgba(248,113,113,.45);border-radius:12px;padding:10px 14px;font-size:15px;font-weight:700;color:#f87171;background:rgba(248,113,113,.08)}
.sbox{position:relative;grid-column:1/-1}
.xclr{position:absolute;right:8px;top:0;bottom:0;margin:auto 0;width:26px;height:26px;border-radius:50%;border:none;background:rgba(255,255,255,.22);color:#fff;font-size:16px;line-height:1;cursor:pointer;padding:0;display:none}
.sbox.on .xclr{display:block}
.cerca::-webkit-search-cancel-button,.cerca::-webkit-search-decoration,.cerca::-webkit-search-results-button{-webkit-appearance:none;appearance:none;display:none}
.left .cerca{grid-column:1/-1;width:100%;box-sizing:border-box;padding-right:40px;padding:9px 10px;border-radius:12px;border:1.5px solid rgba(255,255,255,.15);background:rgba(0,0,0,.25);color:#fff;font-size:14px}
.filters{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:6px}
.filters select{width:100%;min-width:0;box-sizing:border-box;padding:9px 10px;border-radius:12px;border:1.5px solid rgba(255,255,255,.15);background:rgba(0,0,0,.25);color:#fff;font-size:14px}
.f-cat{border-color:rgba(96,165,250,.75)!important;background:rgba(96,165,250,.16)!important}
.f-stato{border-color:rgba(251,191,36,.75)!important;background:rgba(251,191,36,.16)!important}
.f-mese{border-color:rgba(167,139,250,.75)!important;background:rgba(167,139,250,.16)!important}
.f-anno{border-color:rgba(45,212,191,.75)!important;background:rgba(45,212,191,.16)!important}
.pay{background:linear-gradient(135deg,#22c55e,#15803d);border:none;border-radius:12px;padding:12px;color:#fff;font-weight:700;cursor:pointer;box-shadow:0 4px 12px rgba(34,197,94,.3)}
.mark{background:linear-gradient(135deg,#fb923c,#ea580c);border:none;border-radius:10px;width:110px;height:28px;color:#fff;font-size:12px;font-weight:700;cursor:pointer;box-shadow:0 4px 12px rgba(251,146,60,.3)}
.paidtag{display:inline-flex;align-items:center;justify-content:center;width:110px;height:28px;box-sizing:border-box;border-radius:10px;background:linear-gradient(135deg,#22c55e,#15803d);color:#fff;font-size:12px;font-weight:700}
.row{position:relative;display:flex;align-items:center;justify-content:space-between;gap:10px;height:96px;box-sizing:border-box;border-radius:14px;padding:12px 14px;margin-bottom:10px;border:1.5px solid rgba(251,146,60,.45);background:linear-gradient(90deg,rgba(251,146,60,.12),rgba(251,146,60,.03));cursor:pointer}
#list .row:nth-child(even){background:linear-gradient(90deg,rgba(96,165,250,.14),rgba(96,165,250,.05))}
#list .row:nth-child(odd){background:linear-gradient(90deg,rgba(255,255,255,.04),rgba(255,255,255,.01))}
.row.done{opacity:.75;border-color:rgba(74,222,128,.35)}
.dot{width:10px;height:10px;border-radius:50%;background:#fbbf24;flex:none}
.ordbox{display:flex;justify-content:flex-end;align-items:center;gap:8px;margin:4px 0 10px;font-size:12px;color:rgba(255,255,255,.65)}
.ordbox select{padding:6px 10px;border-radius:10px;border:1.5px solid rgba(255,255,255,.15);background:#0a1e38;color:#fff;font-size:13px;color-scheme:dark}
.ordbox select option{background:#0f2a4a;color:#fff}
.ordicon{display:inline-flex;align-items:center;color:rgba(255,255,255,.75);flex:none}
.numf{position:absolute;top:9px;left:13px;font-size:15px;font-weight:800;color:#fb923c}
.row.done .numf{color:#4ade80}
.row.urgent{animation:bordoPulse 1.2s ease-in-out infinite}
@keyframes bordoPulse{0%,100%{border-color:rgba(251,146,60,.45);box-shadow:0 0 0 0 rgba(251,146,60,0)}50%{border-color:#fb923c;box-shadow:0 0 12px 2px rgba(251,146,60,.7)}}
.txt{flex:1;min-width:0}
.name,.sub{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.name{font-size:15px;font-weight:700}
.sub{font-size:12px;color:rgba(255,255,255,.6);margin-top:3px}
.side{display:flex;flex-direction:column;align-items:flex-end;justify-content:center;gap:6px;flex:none}
.amt{font-size:14px;font-weight:800;color:#fbbf24}
.row.done .amt{color:#4ade80}
.empty{text-align:center;color:rgba(255,255,255,.6);padding:20px}
.ov{position:fixed;inset:0;background:rgba(0,0,0,.6);display:none;align-items:center;justify-content:center;z-index:99;padding:16px;box-sizing:border-box}
.ov.open{display:flex}
.box{width:100%;max-width:420px;max-height:92vh;overflow:auto;background:#0f2a4a;border-radius:20px;padding:18px;border:1.5px solid rgba(251,146,60,.45);box-sizing:border-box;color:#fff}
.box h3{margin:0 0 12px;color:#fb923c;font-size:16px;text-transform:uppercase;letter-spacing:1px}
.box label{display:block;font-size:12px;color:rgba(255,255,255,.7);margin:10px 0 4px}
.box input,.box select,.box textarea{width:100%;box-sizing:border-box;padding:10px;border-radius:12px;border:1.5px solid rgba(255,255,255,.15);background:rgba(0,0,0,.25);color:#fff;font-size:15px;font-family:inherit}
.box textarea{min-height:64px;resize:vertical}
.nav{display:flex;gap:10px;margin-top:14px}
.nav button{flex:1;border:none;border-radius:13px;padding:13px;font-size:15px;font-weight:700;color:#fff;cursor:pointer}
.sec{background:rgba(255,255,255,.12)}
.nx{background:linear-gradient(135deg,#22c55e,#15803d);box-shadow:0 6px 16px rgba(34,197,94,.35)}
.err{color:#f87171;font-size:13px;min-height:16px;margin-top:6px}
.acts{display:flex;gap:8px;align-items:center;margin-top:14px}
.acts .sp{flex:1}
.del{background:rgba(248,113,113,.18);color:#f87171;border:1.5px solid rgba(248,113,113,.6);border-radius:12px;padding:10px 12px;font-weight:700;cursor:pointer}
.del.armed{animation:blink .7s infinite;background:#dc2626;color:#fff;border-color:#fca5a5}
@keyframes blink{0%,100%{opacity:1}50%{opacity:.3}}
.segt{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:6px 0 12px}
.segt button{background:rgba(255,255,255,.08);border:1.5px solid rgba(255,255,255,.18);padding:9px;color:inherit;border-radius:12px;cursor:pointer}
.segt button.sel{border-color:#60a5fa;background:rgba(96,165,250,.2)}
.cfgrow{display:flex;justify-content:space-between;align-items:center;margin:8px 0;font-size:13px}
.cfgrow input[type=color]{width:56px;height:34px;padding:0;border:none;background:none;cursor:pointer}
/* calendario scuro in stile Ordini */
.calbox{background:#0a1e38;border:1.5px solid rgba(255,255,255,.12);border-radius:16px;padding:10px}
#ed .box{max-width:620px}
#wz .box{max-width:640px}
.ef.full{position:relative}
.ef.full .calbox{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:min(340px,92vw);margin:0;z-index:60;box-shadow:0 16px 40px rgba(0,0,0,.6)}
.calhead{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
.calhead b{font-size:15px;color:#fff}
.calnav{background:rgba(255,255,255,.1);border:none;border-radius:10px;width:34px;height:34px;color:#fff;font-size:18px;cursor:pointer}
.calgrid{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center}
.calwd{font-size:11px;color:#8b93a7;padding:4px 0;font-weight:700}
.calday{background:none;border:none;color:#e5e7eb;padding:9px 0;border-radius:10px;font-size:14px;cursor:pointer}
.calday.out{color:rgba(255,255,255,.25)}
.calday.today{outline:1.5px solid #38bdf8}
.calday.sel{background:#38bdf8;color:#04121f;font-weight:800}
.calfoot{display:flex;justify-content:space-between;margin-top:8px}
.calfoot button{background:none;border:none;color:#38bdf8;font-weight:700;cursor:pointer;font-size:13px}
.calval{font-size:15px;font-weight:700;margin-bottom:8px;color:#fff}
/* inserimento a passi */
.wbox{max-width:440px}
.wz-bar{display:flex;gap:6px;margin-bottom:14px}
.wz-bar div{flex:1;height:5px;border-radius:3px;background:rgba(255,255,255,.15)}
.wz-bar div.on{background:#38bdf8}
.wz-t{font-size:12px;color:#8b93a7;letter-spacing:.5px;text-transform:uppercase}
.wz-q{font-size:20px;font-weight:800;margin:4px 0 14px}
.cats{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.catb{border-radius:14px;padding:14px 8px;font-size:14px;font-weight:800;cursor:pointer;background:rgba(255,255,255,.04);border:2px solid var(--c);color:var(--c)}
.catb.sel{background:var(--c);color:#0a1e38;box-shadow:0 0 0 3px rgba(255,255,255,.25)}
.addcat{display:flex;gap:6px;align-items:center;margin-top:12px}
.addcat input{flex:1}
.addbtn{background:rgba(255,255,255,.12);border:none;border-radius:12px;padding:10px 12px;color:#fff;font-weight:700;cursor:pointer;white-space:nowrap}
.opz{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.opz button{border-radius:14px;padding:14px;background:rgba(255,255,255,.07);border:1.5px solid rgba(255,255,255,.15);color:#fff;font-weight:700;cursor:pointer}
.opz button.sel{border-color:#4ade80;background:rgba(74,222,128,.18)}
.wznav{margin-top:16px}
.wzx{width:100%;margin-top:10px;border:none;border-radius:13px;padding:12px;color:#fff;font-weight:700;cursor:pointer}
/* esito */
.esbox{text-align:center;max-width:340px}
.check{width:72px;height:72px;border-radius:50%;margin:8px auto 14px;display:flex;align-items:center;justify-content:center;font-size:40px;color:#fff;background:linear-gradient(135deg,#22c55e,#15803d);box-shadow:0 8px 24px rgba(34,197,94,.4)}
.es-t{font-size:18px;font-weight:800;margin-bottom:8px}
.es-d{font-size:14px;color:rgba(255,255,255,.75);margin-bottom:14px;line-height:1.5}
/* tema chiaro */
:host(.light) ha-card{color:#1e293b}
:host(.light) .ver{color:rgba(15,23,42,.55)}
:host(.light) .gear{background:rgba(15,23,42,.08);color:#1e293b}
:host(.light) .row{background:#fff!important;border-color:rgba(15,23,42,.1)}
:host(.light) .row.done{background:#f0fdf4!important}
:host(.light) .sub{color:#64748b}
:host(.light) .left .cerca,:host(.light) .filters select,:host(.light) .box input,:host(.light) .box select,:host(.light) .box textarea{background:#fff;color:#0f172a}
:host(.light) .box{background:#fff;color:#0f172a}
:host(.light) .box label{color:#475569}
:host(.light) .calbox{background:#f1f5f9}
:host(.light) .calday{color:#0f172a}
.head .cerca,.head .cerca:focus,.head .cerca:not(:placeholder-shown){background:#06152a!important;color:#fff!important;color-scheme:dark}
.head .cerca:-webkit-autofill{-webkit-box-shadow:0 0 0 1000px #06152a inset!important;-webkit-text-fill-color:#fff!important}
@container (min-width:1000px){
  .head{display:grid;grid-template-columns:minmax(160px,760px) minmax(170px,200px) minmax(0,1fr) minmax(220px,420px) minmax(150px,200px) minmax(150px,200px);justify-content:start;column-gap:12px;row-gap:10px;align-items:center}
  .head .left{display:contents}
  .head .tot{grid-column:1;grid-row:1;order:0;height:36px;box-sizing:border-box;padding:0 12px;display:flex;align-items:center}
  .head .sbox{grid-column:1;grid-row:2;order:0;display:flex;align-items:center}
  .head .cerca{flex:1;min-width:0;height:36px;box-sizing:border-box;padding:0 12px}
  .head #nuova{grid-column:2;grid-row:2;order:0;width:100%;max-width:200px;justify-self:center;height:36px;box-sizing:border-box;margin:0;padding:0 10px;font-size:14px}
  .head .ordbox{grid-column:4;grid-row:2;order:0;margin:0;justify-content:flex-start;width:100%;gap:8px}
  .head .ordbox select{flex:1;min-width:0;height:36px;box-sizing:border-box;max-width:none;font-size:13px}
  .head .filters{display:contents;order:0;margin-top:0}
  .head #fcat{grid-column:5;grid-row:1}
  .head #fstato{grid-column:6;grid-row:1}
  .head #fmese{grid-column:5;grid-row:2}
  .head #fanno{grid-column:6;grid-row:2}
  .head #fcat,.head #fstato,.head #fmese,.head #fanno{height:36px;box-sizing:border-box;padding:0 10px;width:100%;max-width:200px;justify-self:end}
}
/* ordinamento: icona dentro la casella, stessa altezza dei filtri */
ha-card{min-height:calc(100vh - 110px);box-sizing:border-box}
:host{display:block;container-type:inline-size}
.ordbox{position:relative;display:block;margin:0 0 8px}
.ordbox .ordicon{position:absolute;left:10px;top:50%;transform:translateY(-50%);pointer-events:none;color:rgba(255,255,255,.8);z-index:1}
.ordbox select{width:100%;height:36px;box-sizing:border-box;padding:0 10px 0 34px;border-radius:10px;font-size:13px}

`;
  }

  _bind() {
    const r = this._root;
    const g = (id) => r.getElementById(id);
    g('ref').onclick = () => this._load();
    g('gear').onclick = () => this._apri('cfg');
    g('nuova').onclick = () => this._wzApri();
    const aggiornaX = () => g('sbox').classList.toggle('on', g('q').value.length > 0);
    g('q').addEventListener('input', () => { aggiornaX(); this._salvaFiltri(); this._draw(); });
    g('qx').onclick = () => { g('q').value = ''; aggiornaX(); this._salvaFiltri(); this._draw(); g('q').focus(); };
    ['fcat','fstato','fmese','fanno'].forEach((id) => g(id).addEventListener('change', () => { this._salvaFiltri(); this._draw(); }));
    g('ordine').addEventListener('change', () => { this._salvaFiltri(); this._draw(); });
    g('list').addEventListener('click', (e) => {
      const mk = e.target.closest('button.mark');
      if (mk) { e.stopPropagation(); this._paga(mk.dataset.nr, mk.dataset.txt); return; }
      const row = e.target.closest('.row[data-nr]');
      if (row) this._apriModifica(row.dataset.nr);
    });
    // chiudi cliccando fuori dal popup
    ['cfg','pag','ed','esito','catpop'].forEach((id) => g(id).addEventListener('click', (e) => { if (e.target.id === id) this._chiudi(id); }));
    g('t_scuro').onclick = () => this._tema({ mode: 'scuro' });
    g('t_chiaro').onclick = () => this._tema({ mode: 'chiaro' });
    g('c_bg').oninput = (e) => this._tema({ bg: e.target.value });
    g('c_txt').oninput = (e) => this._tema({ txt: e.target.value });
    g('c_reset').onclick = () => this._tema({ mode: 'scuro', bg: '', txt: '' }, true);
    g('c_ok').onclick = () => this._chiudi('cfg');
    g('p_no').onclick = () => this._chiudi('pag');
    g('p_ok').onclick = () => this._confermaPag();
    g('wz_x').onclick = () => this._chiudi('wz');
    g('wz_back').onclick = () => this._wzIndietro();
    g('wz_next').onclick = () => this._wzAvanti();
    g('e_no').onclick = () => this._chiudi('ed');
    g('e_ok').onclick = () => this._salvaModifica();
    g('e_del').onclick = () => this._eliminaClick();
    g('e_catbtn').onclick = () => this._apriCatPop();
    g('cp_no').onclick = () => this._chiudi('catpop');
    g('cp_add').onclick = () => this._aggiungiCatPop();
    g('e_sta').onchange = (e) => {
      if (e.target.value === 'Pagato') this._calSet('e_dp', this._oggiIso());
      else this._calSet('e_dp', '');
    };
    g('es_ok').onclick = () => this._chiudi('esito');
    // calendari: navigazione e scelta del giorno
    r.addEventListener('click', (e) => {
      if (this._calAperto && !e.target.closest('.calbox') && !e.target.closest('[data-copen]')) {
        const chiuso = this._calAperto;
        this._calAperto = null;
        this._calRender(chiuso);
      }
      const op = e.target.closest('[data-copen]');
      if (op) { this._calToggle(op.dataset.copen); return; }
      const nav = e.target.closest('[data-cnav]');
      if (nav) { const id = nav.closest('[data-cal]').dataset.cal; this._calMese(id, +nav.dataset.cnav); return; }
      const dg = e.target.closest('[data-cday]');
      if (dg) { const id = dg.closest('[data-cal]').dataset.cal; this._calSet(id, dg.dataset.cday); return; }
      const cl = e.target.closest('[data-cclear]');
      if (cl) { const id = cl.closest('[data-cal]').dataset.cal; this._calSet(id, ''); }
    });
  }

  async _load() {
    try {
      const data = await this._hass.callApi('GET', 'fatture/lista');
      this._fatture = data.fatture || [];
      const cat = await this._hass.callApi('GET', 'fatture/categorie');
      this._extra = cat.extra || [];
      this._base = cat.base || [];
      this._riempiFiltri();
      this._ripristinaFiltri();
      this._draw();
    } catch (e) {
      this._root.getElementById('list').textContent = 'Errore: ' + this._dettaglio(e);
    }
  }

  _dettaglio(e) {
    if (!e) return 'errore sconosciuto';
    if (typeof e === 'string') return e;
    if (e.message) return e.message;
    return 'errore del server';
  }

  _euro(x) { return Number(x || 0).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'; }
  _esc(s) { return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c])); }

  _tutteCategorie() {
    const dai = (this._fatture || []).map((f) => f.categoria).filter(Boolean);
    return [...new Set([...this._base, ...this._extra.map((e) => e.nome), ...dai])];
  }

  _colore(cat) {
    if (CAT_COLOR[cat]) return CAT_COLOR[cat];
    const e = this._extra.find((x) => x.nome === cat);
    return e ? e.colore : '#94a3b8';
  }

  _leggiExtra() {
    try { return JSON.parse(localStorage.getItem('fatture-card-categorie') || '[]'); } catch (e) { return []; }
  }

  _riempiFiltri() {
    const r = this._root;
    const cats = [...new Set((this._fatture || []).map((f) => f.categoria).filter(Boolean))].sort();
    const anni = [...new Set((this._fatture || []).map((f) => String(f.scadenza || '').slice(0, 4)).filter((a) => /^\d{4}$/.test(a)))].sort();
    this._fill('fcat', cats.map((c) => [c, c]), 'Tutte le categorie');
    this._fill('fmese', MESI.map((m, i) => [String(i + 1).padStart(2, '0'), m]), 'Tutti i mesi');
    this._fill('fanno', anni.map((a) => [a, a]), 'Tutti gli anni');
  }

  _fill(id, opts, vuoto) {
    const sel = this._root.getElementById(id);
    const attuale = sel.value;
    sel.innerHTML = `<option value="">${vuoto}</option>` + opts.map(([v, t]) => `<option value="${this._esc(v)}">${this._esc(t)}</option>`).join('');
    sel.value = attuale;
  }

  _salvaFiltri() {
    const g = (id) => { const el = this._root.getElementById(id); return el ? el.value : ''; };
    try { localStorage.setItem(FILTRI_KEY, JSON.stringify({ q: g('q'), fcat: g('fcat'), fstato: g('fstato'), fmese: g('fmese'), fanno: g('fanno'), ordine: g('ordine') })); } catch (e) {}
  }

  _ripristinaFiltri() {
    let f = null;
    try { f = JSON.parse(localStorage.getItem(FILTRI_KEY) || 'null'); } catch (e) { return; }
    if (!f) return;
    const r = this._root;
    const imposta = (id, v) => {
      const el = r.getElementById(id);
      if (!el) return;
      if (el.tagName === 'SELECT') {
        const ok = Array.from(el.options).some((o) => o.value === (v || ''));
        el.value = ok ? (v || '') : (el.options[0] ? el.options[0].value : '');
      } else {
        el.value = v || '';
      }
    };
    imposta('q', f.q);
    const sb = r.getElementById('sbox');
    if (sb) sb.classList.toggle('on', !!f.q);
    ['fcat', 'fstato', 'fmese', 'fanno', 'ordine'].forEach((id) => imposta(id, f[id]));
  }

  _filtrate() {
    const r = this._root;
    const q = r.getElementById('q').value.trim().toLowerCase();
    if (q) {
      return (this._fatture || []).filter((f) => `${f.categoria} ${f.periodo} ${f.note || ''} ${f.nr}`.toLowerCase().includes(q));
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

  _ordina(arr) {
    const tipo = this._root.getElementById('ordine')?.value || 'default';
    const pagata = (f) => f.stato === 'Pagato';
    return arr.sort((a, b) => {
      if (tipo === 'nr') return Number(b.nr) - Number(a.nr);
      if (tipo === 'imp') return Number(b.importo || 0) - Number(a.importo || 0);
      if (tipo === 'cat') return String(a.categoria).localeCompare(String(b.categoria)) || String(a.scadenza).localeCompare(String(b.scadenza));
      // predefinito: da pagare per scadenza crescente (prima le più vicine), poi pagate dalla più recente
      if (pagata(a) !== pagata(b)) return pagata(a) - pagata(b);
      if (!pagata(a)) return String(a.scadenza).localeCompare(String(b.scadenza));
      return String(b.data_pagamento || '').localeCompare(String(a.data_pagamento || ''));
    });
  }

  _draw() {
    if (!this._fatture) return;
    const r = this._root;
    const daPagare = this._fatture.filter((f) => f.stato !== 'Pagato');
    const totale = daPagare.reduce((s, f) => s + Number(f.importo || 0), 0);
    r.getElementById('tot').textContent = 'Da pagare: ' + this._euro(totale) + ' · ' + daPagare.length + ' fatture';
    const lista = this._ordina(this._filtrate());
    const oggiMs = (() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); })();
    r.getElementById('list').innerHTML = lista.map((f) => {
      const pagata = f.stato === 'Pagato';
      const scMs = f.scadenza ? new Date(String(f.scadenza).slice(0, 10) + 'T00:00:00').getTime() : NaN;
      const urgente = !pagata && !isNaN(scMs) && (scMs - oggiMs) / 86400000 < 2;
      const col = this._colore(f.categoria);
      const sub = `scad. ${this._esc(f.scadenza)}` + (f.m3 != null ? ` · ${this._esc(String(f.m3).replace('.', ','))} m³` : '') + (pagata ? ` · pagata ${this._esc(f.data_pagamento)}` : '') + (f.note ? ` · ${this._esc(f.note)}` : '');
      const btn = pagata ? '<span class="paidtag">Pagato</span>' : `<button class="mark" data-nr="${this._esc(f.nr)}" data-txt="${this._esc(f.categoria)} ${this._esc(f.periodo)}">Segna pagata</button>`;
      return `<div class="row ${pagata ? 'done' : ''} ${urgente ? 'urgent' : ''}" data-nr="${this._esc(f.nr)}">
        <div class="numf">#${this._esc(f.nr)}</div>
        <div class="txt"><div class="name" style="color:${col}">${this._esc(f.categoria)} · ${this._esc(f.periodo)}</div><div class="sub">${sub}</div></div>
        <div class="side"><div class="amt">${this._euro(f.importo)}</div>${btn}</div>
      </div>`;
    }).join('') || '<div class="empty">Nessuna fattura con questi filtri</div>';
  }

  // ---- popup generici ----
  _apriCatPop() {
    const r = this._root;
    const attuale = r.getElementById('e_cat').value;
    const lista = r.getElementById('cp_list');
    lista.innerHTML = this._tutteCategorie().map((c) => `<button type="button" class="catb ${c === attuale ? 'sel' : ''}" style="--c:${this._colore(c)}" data-pc="${this._esc(c)}">${this._esc(c)}</button>`).join('');
    lista.querySelectorAll('[data-pc]').forEach((b) => b.onclick = () => this._scegliCat(b.dataset.pc));
    r.getElementById('cp_new').value = '';
    this._apri('catpop');
  }

  _scegliCat(nome) {
    const r = this._root;
    r.getElementById('e_cat').value = nome;
    const lbl = r.getElementById('e_catlbl');
    lbl.textContent = nome;
    r.getElementById('e_catbtn').style.setProperty('--c', this._colore(nome));
    this._chiudi('catpop');
  }

  async _aggiungiCatPop() {
    const v = this._root.getElementById('cp_new').value.trim();
    if (!v) return;
    try {
      const res = await this._hass.callApi('POST', 'fatture/categorie/aggiungi', { nome: v });
      this._extra = res.extra || [];
      this._riempiFiltri();
      this._scegliCat(v);
    } catch (e) { alert('Errore: ' + this._dettaglio(e)); }
  }

  _apri(id) {
    if (id === 'cfg') this._renderExtras();
    this._root.getElementById(id).classList.add('open');
  }

  _renderExtras() {
    const box = this._root.getElementById('cfg_extras');
    if (!box) return;
    if (!this._extra.length) { box.innerHTML = '<span class="sub">Nessuna tipologia aggiunta</span>'; return; }
    box.innerHTML = this._extra.map((e) => `<span class="chip" style="border:1.5px solid ${e.colore};color:${e.colore}">${this._esc(e.nome)} <button type="button" data-xcat="${this._esc(e.nome)}">×</button></span>`).join('');
    box.querySelectorAll('[data-xcat]').forEach((x) => x.onclick = () => this._eliminaCategoria(x.dataset.xcat));
  }

  async _eliminaCategoria(nome) {
    try {
      const res = await this._hass.callApi('POST', 'fatture/categorie/elimina', { nome });
      this._extra = res.extra || [];
      this._renderExtras();
      this._riempiFiltri();
    } catch (e) { alert('Errore: ' + this._dettaglio(e)); }
  }
  _chiudi(id) {
    this._root.getElementById(id).classList.remove('open');
    if (id === 'pag') this._pagNr = null;
    if (id === 'ed') { this._editNr = null; this._disarm(); }
  }

  _esito(titolo, dettagli) {
    const r = this._root;
    r.getElementById('es_t').textContent = titolo;
    r.getElementById('es_d').innerHTML = dettagli;
    this._apri('esito');
    clearTimeout(this._esitoT);
    this._esitoT = setTimeout(() => this._chiudi('esito'), 2000);
  }

  // ---- calendario scuro (uno alla volta) ----
  _calInit(id, iso, contId, sempre) {
    const d = iso ? new Date(iso + 'T00:00:00') : new Date();
    this._cal[id] = { sel: iso || '', y: d.getFullYear(), m: d.getMonth() };
    this._calCont[id] = contId;
    this._calSempre[id] = !!sempre;
    this._calRender(id);
  }

  _calRender(id) {
    const c = this._cal[id];
    const box = this._root.getElementById(this._calCont[id]);
    if (!c || !box) return;
    const aperto = this._calSempre[id] || this._calAperto === id;
    box.innerHTML = aperto
      ? `<div class="calbox" data-cal="${id}">${this._calHTML(id)}</div>`
      : `<button type="button" class="calfield" data-copen="${id}"><span>${c.sel ? this._fmt(c.sel) : 'Scegli data'}</span><span>📅</span></button>`;
  }

  _calToggle(id) {
    this._calAperto = this._calAperto === id ? null : id;
    Object.keys(this._cal).forEach((k) => this._calRender(k));
  }

  _calHTML(id) {
    const c = this._cal[id];
    const primo = (new Date(c.y, c.m, 1).getDay() + 6) % 7;
    const giorniMese = new Date(c.y, c.m + 1, 0).getDate();
    const oggi = new Date();
    const oggiIso = `${oggi.getFullYear()}-${String(oggi.getMonth()+1).padStart(2,'0')}-${String(oggi.getDate()).padStart(2,'0')}`;
    let celle = '';
    for (let i = 0; i < primo; i++) celle += '<span></span>';
    for (let d = 1; d <= giorniMese; d++) {
      const iso = `${c.y}-${String(c.m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
      const cls = ['calday', iso === c.sel ? 'sel' : '', iso === oggiIso ? 'today' : ''].join(' ');
      celle += `<button type="button" class="${cls}" data-cday="${iso}">${d}</button>`;
    }
    const sel = c.sel ? `<div class="calval">${this._fmt(c.sel)}</div>` : '<div class="calval">Nessuna data</div>';
    return `${sel}
      <div class="calhead"><button type="button" class="calnav" data-cnav="-1">‹</button><b>${MESI[c.m]} ${c.y}</b><button type="button" class="calnav" data-cnav="1">›</button></div>
      <div class="calgrid">${GIORNI.map((g) => `<div class="calwd">${g}</div>`).join('')}${celle}</div>
      <div class="calfoot"><button type="button" data-cclear="1">Cancella</button><button type="button" data-cday="${oggiIso}">Oggi</button></div>`;
  }

  _fmt(iso) { if (!iso) return ''; const [y, m, d] = iso.split('-'); return `${d}/${m}/${y}`; }

  _calMese(id, delta) {
    const c = this._cal[id];
    const d = new Date(c.y, c.m + delta, 1);
    c.y = d.getFullYear(); c.m = d.getMonth();
    this._calRender(id);
  }

  _calSet(id, iso) {
    const c = this._cal[id];
    c.sel = iso;
    if (iso) { const d = new Date(iso + 'T00:00:00'); c.y = d.getFullYear(); c.m = d.getMonth(); }
    if (!this._calSempre[id] && this._calAperto === id) this._calAperto = null;
    this._calRender(id);
  }

  _calGet(id) { return (this._cal[id] && this._cal[id].sel) || ''; }

  // ---- pagamento con nota ----
  _paga(nr, testo) {
    if (this._inCorso) return;
    this._pagNr = nr;
    this._root.getElementById('p_txt').textContent = testo;
    this._root.getElementById('p_note').value = '';
    this._apri('pag');
  }

  async _confermaPag() {
    const r = this._root;
    const nr = this._pagNr;
    if (nr === null || nr === undefined) return this._chiudi('pag');
    const nota = r.getElementById('p_note').value.trim();
    this._inCorso = true;
    try {
      const res = await this._hass.callApi('POST', 'fatture/paga', { nr: Number(nr), nota });
      if (res.ok) {
        this._chiudi('pag');
        this._esito('Fattura pagata', 'La fattura è stata segnata come pagata con la data di oggi.');
        this._load();
      } else alert('Errore: ' + res.errore);
    } catch (e) { alert('Errore: ' + this._dettaglio(e)); }
    finally { this._inCorso = false; }
  }

  // ---- modifica ----
  _apriModifica(nr) {
    const f = (this._fatture || []).find((x) => String(x.nr) === String(nr));
    if (!f) return;
    this._editNr = f.nr;
    this._disarm();
    const r = this._root;
    r.getElementById('e_cat').value = f.categoria || '';
    r.getElementById('e_catlbl').textContent = f.categoria || '';
    r.getElementById('e_catbtn').style.setProperty('--c', this._colore(f.categoria || ''));
    r.getElementById('e_per').value = f.periodo || '';
    r.getElementById('e_imp').value = f.importo ?? '';
    const cons = this._isConsumo(f.categoria);
    r.getElementById('e_m3_box').style.display = cons ? '' : 'none';
    r.getElementById('e_m3').value = f.m3 ?? '';
    r.getElementById('e_sta').value = f.stato === 'Pagato' ? 'Pagato' : 'Da Pagare';
    r.getElementById('e_note').value = f.note || '';
    this._calAperto = null;
    this._calInit('e_sca', String(f.scadenza || '').slice(0, 10), 'cal_e_sca', false);
    this._calInit('e_dp', String(f.data_pagamento || '').slice(0, 10), 'cal_e_dp', false);
    this._apri('ed');
  }

  async _salvaModifica() {
    const r = this._root;
    const orig = (this._fatture || []).find((x) => x.nr === this._editNr);
    if (!orig) return this._chiudi('ed');
    const record = {
      ...orig,
      categoria: r.getElementById('e_cat').value.trim(),
      periodo: r.getElementById('e_per').value.trim(),
      importo: Number(String(r.getElementById('e_imp').value || '0').replace(',', '.')),
      scadenza: this._calGet('e_sca'),
      m3: this._isConsumo(r.getElementById('e_cat').value) && r.getElementById('e_m3').value.trim() !== '' ? Number(r.getElementById('e_m3').value.trim().replace(',', '.')) : null,
      stato: r.getElementById('e_sta').value,
      data_pagamento: (r.getElementById('e_sta').value === 'Pagato' ? (this._calGet('e_dp') || this._oggiIso()) : null),
      note: r.getElementById('e_note').value.trim(),
    };
    try {
      const res = await this._hass.callApi('POST', 'fatture/modifica', record);
      if (res.ok) {
        this._chiudi('ed');
        this._esito('Fattura aggiornata con successo', `${this._esc(record.categoria)}<br>Scadenza ${this._fmt(record.scadenza)}`);
        this._load();
      } else alert('Errore: ' + res.errore);
    } catch (e) { alert('Errore: ' + this._dettaglio(e)); }
  }

  _disarm() {
    this._delArmed = false;
    clearTimeout(this._delT);
    const b = this._root.getElementById('e_del');
    b.classList.remove('armed');
    b.textContent = 'Elimina';
  }

  _eliminaClick() {
    const b = this._root.getElementById('e_del');
    if (!this._delArmed) {
      this._delArmed = true;
      b.classList.add('armed');
      b.textContent = 'Conferma elimina';
      this._delT = setTimeout(() => this._disarm(), 4000);
      return;
    }
    this._disarm();
    this._elimina();
  }

  async _elimina() {
    try {
      const res = await this._hass.callApi('POST', 'fatture/elimina', { nr: Number(this._editNr) });
      if (res.ok) { this._chiudi('ed'); this._load(); }
      else alert('Errore: ' + res.errore);
    } catch (e) { alert('Errore: ' + this._dettaglio(e)); }
  }

  // ---- consumi (m³) ----
  _isConsumo(cat) { const c = String(cat || '').trim().toLowerCase(); return c === 'gas' || c === 'acqua'; }

  // ---- inserimento a passi ----
  _wzApri() {
    this._wz = { step: 0, dati: { stato: 'Da Pagare', note: '', periodo: '' } };
    this._wzCalInit = false;
    this._apri('wz');
    this._wzRender();
  }

  _wzPasso() {
    const cat = this._wz ? this._wz.dati.categoria : '';
    const p = [
      { k: 'cat', t: 'Categoria', q: 'Di che fattura si tratta?' },
      { k: 'per', t: 'Periodo', q: 'Per quale periodo?' },
      { k: 'dfat', t: 'Data fattura', q: 'Quando è stata emessa?' },
      { k: 'scad', t: 'Scadenza', q: 'Quando scade?' },
      { k: 'imp', t: 'Importo', q: 'Quanto importo?' },
    ];
    if (this._isConsumo(cat)) p.push({ k: 'm3', t: 'Consumo', q: 'Quanti m³ hai consumato?' });
    p.push({ k: 'stato', t: 'Stato', q: 'Come la segno?' });
    return p;
  }

  _wzRender() {
    const r = this._root;
    const w = this._wz;
    const passi = this._wzPasso();
    const n = passi.length;
    const kk = passi[w.step].k;
    r.getElementById('wz_bar').innerHTML = passi.map((_, i) => `<div class="${i <= w.step ? 'on' : ''}"></div>`).join('');
    r.getElementById('wz_t').textContent = `Nuova fattura · ${w.step + 1}/${n} · ${passi[w.step].t}`;
    r.getElementById('wz_q').textContent = passi[w.step].q;
    r.getElementById('wz_err').textContent = '';
    r.getElementById('wz_back').style.visibility = w.step === 0 ? 'hidden' : 'visible';
    r.getElementById('wz_next').textContent = w.step === n - 1 ? 'Salva' : 'Avanti';
    const body = r.getElementById('wz_body');
    const extra = r.getElementById('wz_extra');
    extra.innerHTML = '';

    if (kk === 'cat') {
      body.innerHTML = `<div class="cats">${this._tutteCategorie().map((c) =>
        `<button type="button" class="catb ${w.dati.categoria === c ? 'sel' : ''}" style="--c:${this._colore(c)}" data-cat="${this._esc(c)}">${this._esc(c)}</button>`).join('')}</div>
        <div class="addcat"><input id="wz_newcat" placeholder="Nuova tipologia…"><button type="button" class="addbtn" id="wz_addcat">+ Aggiungi</button></div>`;
      body.querySelectorAll('[data-cat]').forEach((b) => b.onclick = () => { w.dati.categoria = b.dataset.cat; this._wzRender(); });

      r.getElementById('wz_addcat').onclick = () => {
        const v = r.getElementById('wz_newcat').value.trim();
        if (!v) return;
        w.dati.categoria = v;
        this._root.getElementById('wz_addcat').disabled = true;
        this._hass.callApi('POST', 'fatture/categorie/aggiungi', { nome: v }).then((res) => {
          this._extra = res.extra || [];
          this._wzRender();
        }).catch((e) => { alert('Errore: ' + this._dettaglio(e)); });
        return;
      };
    } else if (kk === 'per') {
      const tipi = ['Mensile','Bimestrale','Trimestrale','Semestrale','Annuale','Biennale'];
      body.innerHTML = `<div class="opz">${tipi.map((t) => `<button type="button" data-t="${t}">${t}</button>`).join('')}</div>
        <label>Periodo</label><input id="wz_in" value="${this._esc(w.dati.periodo)}" placeholder="es. Nov 2026 oppure Dic 2026-Nov 2028">`;
      body.querySelectorAll('[data-t]').forEach((b) => b.onclick = () => {
        const inp = r.getElementById('wz_in');
        inp.value = inp.value.trim() ? `${b.dataset.t} · ${inp.value.trim()}` : b.dataset.t;
        w.dati.periodo = inp.value;
      });
    } else if (kk === 'dfat') {
      body.innerHTML = '<div id="wz_cal"></div>';
      this._calInit('wz_fat', w.dati.data_fattura || this._oggiIso(), 'wz_cal', true);
    } else if (kk === 'scad') {
      body.innerHTML = '<div id="wz_cal"></div>';
      this._calInit('wz_sca', w.dati.scadenza || this._oggiIso(30), 'wz_cal', true);
    } else if (kk === 'imp') {
      body.innerHTML = `<label>Importo in euro</label><input id="wz_in" type="text" inputmode="decimal" placeholder="0,00" value="${this._esc(w.dati.importo ?? '')}">`;
    } else if (kk === 'm3') {
      body.innerHTML = `<label>Metri cubi consumati (m³)</label><input id="wz_in" type="text" inputmode="decimal" placeholder="0,00" value="${this._esc(w.dati.m3 ?? '')}">`;
    } else {
      body.innerHTML = `<div class="opz"><button type="button" data-s="Da Pagare" class="${w.dati.stato !== 'Pagato' ? 'sel' : ''}">Da pagare</button><button type="button" data-s="Pagato" class="${w.dati.stato === 'Pagato' ? 'sel' : ''}">Pagata oggi</button></div>`;
      body.querySelectorAll('[data-s]').forEach((b) => b.onclick = () => { w.dati.stato = b.dataset.s; this._wzRender(); });
      body.insertAdjacentHTML('beforeend', `<label>Note (facoltativa)</label><textarea id="wz_in" placeholder="Inserisci note">${this._esc(w.dati.note)}</textarea>`);
    }
  }

  _oggiIso(addGiorni) {
    const d = new Date(); if (addGiorni) d.setDate(d.getDate() + addGiorni);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }

  _wzSalva() {
    const w = this._wz, r = this._root, passi = this._wzPasso();
    const k = passi[w.step].k;
    const sel = (id) => { const e = r.getElementById(id); return e ? e.value.trim() : null; };
    if (k === 'per') { const v = sel('wz_in'); if (v !== null) w.dati.periodo = v; }
    if (k === 'dfat') w.dati.data_fattura = this._calGet('wz_fat');
    if (k === 'scad') w.dati.scadenza = this._calGet('wz_sca');
    if (k === 'imp') w.dati.importo = sel('wz_in');
    if (k === 'm3') { const v = sel('wz_in'); if (v !== null) w.dati.m3 = v; }
    if (k === 'stato') w.dati.note = sel('wz_in') || '';
    return passi;
  }

  _wzErr(msg) { this._root.getElementById('wz_err').textContent = msg; }

  async _wzAvanti() {
    const w = this._wz;
    this._wzSalva();
    const d = w.dati;
    const kk = this._wzPasso()[w.step].k;
    if (kk === 'cat' && !d.categoria) return this._wzErr('Scegli una tipologia');
    if (kk === 'per' && !d.periodo) return this._wzErr('Scrivi il periodo');
    if (kk === 'dfat' && !d.data_fattura) return this._wzErr('Scegli la data della fattura');
    if (kk === 'scad' && !d.scadenza) return this._wzErr('Scegli la scadenza');
    if (kk === 'imp' && !(Number(String(d.importo || '0').replace(',', '.')) > 0)) return this._wzErr('Scrivi un importo valido');
    if (kk === 'm3' && (d.m3 === undefined || d.m3 === null || d.m3 === '' || isNaN(Number(String(d.m3).replace(',', '.'))))) return this._wzErr('Scrivi i metri cubi consumati');
    if (w.step < this._wzPasso().length - 1) { w.step++; return this._wzRender(); }
    const importo = Number(String(d.importo).replace(',', '.'));
    const pagata = d.stato === 'Pagato';
    const record = {
      categoria: d.categoria, periodo: d.periodo, importo,
      m3: this._isConsumo(d.categoria) && d.m3 !== undefined && d.m3 !== '' ? Number(String(d.m3).replace(',', '.')) : null,
      data_fattura: d.data_fattura, scadenza: d.scadenza,
      stato: pagata ? 'Pagato' : 'Da Pagare',
      data_pagamento: pagata ? this._oggiIso() : null,
      note: d.note || '',
    };
    try {
      const res = await this._hass.callApi('POST', 'fatture/aggiungi', record);
      if (res.ok) {
        this._chiudi('wz');
        this._esito('Fattura inserita correttamente', `${this._esc(record.categoria)}<br>Scadenza ${this._fmt(record.scadenza)}`);
        this._load();
      } else this._wzErr(res.errore || 'Errore nel salvataggio');
    } catch (e) { this._wzErr('Errore: ' + this._dettaglio(e)); }
  }

  _wzIndietro() {
    if (this._wz.step > 0) { this._wzSalva(); this._wz.step--; this._wzRender(); }
  }

  // ---- tema e impostazioni ----
  _tema(parziale, reset) {
    let t = { mode: 'scuro', bg: '', txt: '' };
    try { t = Object.assign(t, JSON.parse(localStorage.getItem(TEMA_KEY) || '{}')); } catch (e) {}
    t = reset ? { ...parziale } : Object.assign(t, parziale);
    try { localStorage.setItem(TEMA_KEY, JSON.stringify(t)); } catch (e) {}
    this._applicaTema();
    this._draw();
  }

  _applicaTema() {
    let t = { mode: 'scuro', bg: '', txt: '' };
    try { t = Object.assign(t, JSON.parse(localStorage.getItem(TEMA_KEY) || '{}')); } catch (e) {}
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

  // ---- download ----
  _eliminaCheck() {}
}

if (!customElements.get('fatture-card-bg')) customElements.define('fatture-card-bg', FattureCardBg);
