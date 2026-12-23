/* Auditoria em Loja — app (PWA). Mesmo modelo do app Auditoria de Vendas:
   funciona sem internet, guarda os lançamentos numa fila e envia para a planilha quando há conexão. */
'use strict';

const CFG = window.APP_CONFIG || {};
const APP_VERSION = '1.8.0';
const MIN_SERVER = '1.8.0';

/* ============================ Utilidades ============================ */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const BRL = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const DEC = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const NUM = new Intl.NumberFormat('pt-BR');
const money = v => BRL.format(+v || 0);
const dec = v => DEC.format(+v || 0);
const int = v => NUM.format(Math.round(+v || 0));
const kShort = v => { v = +v || 0; return v >= 1e6 ? (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'mi' : v >= 1e4 ? Math.round(v / 1e3) + 'k' : v >= 1e3 ? (v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + 'k' : String(Math.round(v)); };
const pct = (a, b) => b ? (a / b * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%' : '—';
const pad = n => String(n).padStart(2, '0');
const ymdOf = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => ymdOf(new Date());
const nowHM = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const dBR = s => s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '';
const dtBR = s => s ? dBR(s.slice(0, 10)) + (s.length > 10 ? ' ' + s.slice(11, 16) : '') : '';
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DOW = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const mesNome = m => MESES[+m.slice(5, 7) - 1] + ' de ' + m.slice(0, 4);
const daysIn = m => new Date(+m.slice(0, 4), +m.slice(5, 7), 0).getDate();
const addMonth = (m, n) => { const d = new Date(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); };

const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(4))).map(b => b.toString(16).padStart(2, '0')).join('');
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const initials = s => String(s || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
const verLt = (a, b) => { const x = String(a || '0').split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) < (y[i] || 0); } return false; };
const isMaster = () => !!(S.user && S.user.perfil === 'Master');
const parseMoney = s => { const d = String(s || '').replace(/\D/g, ''); return d ? +d / 100 : null; };

const svg = (p, w = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICON = {
  back: svg('<path d="M19 12H5M12 19l-7-7 7-7"/>', 2.2),
  sync: svg('<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>', 2.2),
  cloudOff: svg('<path d="m2 2 20 20"/><path d="M5.8 5.8A6 6 0 0 0 6.5 17H17m3.6-1.2A4.5 4.5 0 0 0 17.5 9h-1A7 7 0 0 0 9.4 4.3"/>', 2.2),
  plus: svg('<path d="M12 5v14M5 12h14"/>', 2.5),
  cal: svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
  list: svg('<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>'),
  chart: svg('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'),
  user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  receipt: svg('<path d="M6 3h12v18l-2-1.6-2 1.6-2-1.6-2 1.6-2-1.6L6 21z"/><path d="M9.5 8.5h5M9.5 12.5h5"/>'),
  eye: svg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>'),
  lost: svg('<circle cx="12" cy="12" r="9"/><path d="m8.5 8.5 7 7M15.5 8.5l-7 7"/>'),
  note: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>'),
  left: svg('<path d="m15 18-6-6 6-6"/>', 2.5),
  right: svg('<path d="m9 18 6-6-6-6"/>', 2.5),
  check: svg('<path d="M20 6 9 17l-5-5"/>', 3),
  clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', 2.5),
  x: svg('<path d="M18 6 6 18M6 6l12 12"/>', 3),
  down: svg('<path d="M12 4v12M6 11l6 6 6-6M4 21h16"/>', 2.2)
};
const SELO = (c, s = 4) => `<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="${c}" stroke-linecap="round" stroke-linejoin="round"><path d="M25 13h50v74l-8.3-6.5-8.4 6.5-8.3-6.5-8.3 6.5-8.4-6.5-8.3 6.5z" stroke-width="${s}"/><g transform="translate(8 6) scale(.84)" stroke-width="${s * 1.15}"><path d="M32 55 Q39 47 46 46.5 Q50 46.3 51.5 43 Q54 37 55 29 Q56 23 58.5 23 Q61 23 61 29 Q61 45 63 54 Q63.7 57.2 64.3 59.1"/><path d="M29 67 Q47 56 71 60"/></g></g></svg>`;

/* ============================ Armazenamento local ============================ */
const KV = (() => {
  let dbp = null;
  const mem = {};
  function db() {
    if (!dbp) {
      dbp = new Promise((res, rej) => {
        try {
          const r = indexedDB.open('auditoria-loja', 1);
          r.onupgradeneeded = () => r.result.createObjectStore('kv');
          r.onsuccess = () => res(r.result);
          r.onerror = () => rej(r.error);
        } catch (e) { rej(e); }
      }).catch(() => null);
    }
    return dbp;
  }
  async function get(k) {
    const d = await db();
    if (!d) return mem[k];
    return new Promise(res => {
      try {
        const q = d.transaction('kv').objectStore('kv').get(k);
        q.onsuccess = () => res(q.result);
        q.onerror = () => res(mem[k]);
      } catch (e) { res(mem[k]); }
    });
  }
  async function set(k, v) {
    mem[k] = v;
    const d = await db();
    if (!d) return;
    return new Promise(res => {
      try {
        const tx = d.transaction('kv', 'readwrite');
        tx.objectStore('kv').put(v, k);
        tx.oncomplete = () => res();
        tx.onerror = () => res();
      } catch (e) { res(); }
    });
  }
  return { get, set };
})();

/* ============================ Estado ============================ */
const COLMAP = {
  Id: 'id', HoraRegistro: 'hora', Data: 'data', Auditor: 'auditor', IdLoja: 'idLoja', Loja: 'loja', Categoria: 'cat', Tipo: 'tipo',
  Numero: 'num', FormaPagamento: 'forma', Valor: 'valor', Genero: 'genero', FaixaEtaria: 'faixa', Motivo: 'motivo', Observacao: 'obs', Recebido: 'recebido', Origem: 'origem'
};
const COLETA = 'Coleta';   // venda informada pelo lojista, com o auditor fora da loja
const CATS = ['Venda', 'Visita', 'Venda perdida', 'Anotação'];
const CF = 'CF / NF', SD = 'Sem Documento';
const LISTAS_PADRAO = {
  formas: ['Cartão de crédito', 'Cartão de débito', 'Pix', 'Dinheiro', 'Retirada de mercadoria', 'Troco não devolvido', 'A prazo', 'Troca zerada', 'Online'],
  motivos: ['Preço', 'Cor', 'Tamanho', 'Falta de Produto', 'Atendimento'],
  faixas: ['18/29', '30/39', '40/49', '50/60+'],
  generos: ['Masculino', 'Feminino'],
  saidas: ['Intervalo', 'Banheiro', 'Coleta em outras lojas', 'Outro']
};
const FORMA_CURTA = { 'Cartão de crédito': 'Crédito', 'Cartão de débito': 'Débito', 'Retirada de mercadoria': 'Retirada', 'Troco não devolvido': 'Troco', 'Troca zerada': 'Troca' };
const FORMA_BOTAO = { 'Cartão de crédito': 'Crédito', 'Cartão de débito': 'Débito', 'Retirada de mercadoria': 'Retirada' };   // rótulos dos botões do formulário
const formaCurta = f => FORMA_CURTA[f] || f || '(sem forma)';
const ehOnline = f => /^online$/i.test(String(f || ''));

const S = {
  apiUrl: '',
  user: null,          // {id, nome, perfil, token}
  data: null,          // resposta do bootstrap
  lmap: new Map(),     // lançamentos conhecidos do servidor (id -> lançamento)
  queue: [],           // o que ainda não foi enviado
  mesFetched: new Set(),
  lastSync: 0,
  syncing: false,
  syncErr: '',
  ver: 0,
  stack: [{ v: 'inicio', p: {} }],
  ui: { mes: '', loja: '', dia: '', listaDia: '', listaHora: null, listaFiltro: 'todos', listaAba: 'lanc', busca: '', pAba: 'vendas', graf: 'dia', histAba: 'alt', am: 'dia', rv: 'int', ab: {}, resp: {} },
  rasc: null,               // respostas das perguntas da semana ainda não enviadas: { uid, semana, R: { pergunta: resposta } }
  respOld: {},              // respostas de meses antigos, carregadas sob demanda (mês -> lista)
  rel: {},                  // dados do app de Vendas para o relatório ('mês|loja' -> resposta)
  auds: null,               // resumo das auditorias já feitas
  installEvt: null,
  audList: null,
  auditoresLogin: [],
  loginExtras: [],          // usuários que só aparecem na tela de entrada dos aparelhos onde um master já entrou
  fotos: {}                 // 'id|carimbo' -> imagem
};

const rowsToLancs = (cols, rows) => { const keys = cols.map(c => COLMAP[c] || c); return rows.map(r => { const o = {}; keys.forEach((k, i) => { o[k] = r[i]; }); return o; }); };
const lista = k => (S.data && S.data.config && S.data.config[k] && S.data.config[k].length ? S.data.config[k] : LISTAS_PADRAO[k]);

async function persist() {
  await KV.set('queue', S.queue);
  await KV.set('state', { apiUrl: S.apiUrl, user: S.user, data: S.data, queue: S.queue, lastSync: S.lastSync });
}

/* ============================ Acesso ao servidor ============================ */
async function api(action, payload = {}, opts = {}) {
  const body = Object.assign({ action }, payload);
  // o aparelho guarda só a chave de acesso recebida no login (a senha não fica no celular)
  if (opts.auth !== false && S.user) body.auth = { id: S.user.id, token: S.user.token };
  if (!S.apiUrl) throw Object.assign(new Error('Endereço do servidor não configurado'), { config: true });
  let r, j;
  // sinal fraco: desiste depois de um tempo, para a fila não ficar presa (o reenvio não duplica nada)
  const ctl = typeof AbortController === 'function' ? new AbortController() : null;
  const limite = setTimeout(() => ctl && ctl.abort(), action === 'bootstrap' || action === 'lancamentos' ? 60000 : 30000);
  try {
    r = await fetch(S.apiUrl, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow', signal: ctl ? ctl.signal : undefined });
  } catch (e) {
    clearTimeout(limite);
    throw Object.assign(new Error('Sem conexão com o servidor'), { network: true });
  }
  clearTimeout(limite);
  try { j = await r.json(); } catch (e) {
    throw Object.assign(new Error('Resposta inválida do servidor. Confira se o App da Web foi publicado com acesso "Qualquer pessoa".'), { network: true });
  }
  if (!j.ok) {
    const e = new Error(String(j.error || 'Erro no servidor').replace(/^(AUTH|PERMISSAO|BLOQUEADO):\s*/, ''));
    e.server = true;
    if (/^(AUTH|BLOQUEADO)/.test(j.error)) e.auth = true;
    if (/^BLOQUEADO/.test(j.error)) e.bloq = true;
    throw e;
  }
  return j;
}
const online = () => navigator.onLine !== false;

function applyBootstrap(b) {
  const lancs = rowsToLancs(b.cols, b.lancs);
  // substitui os meses recentes; mantém os antigos que foram carregados sob demanda
  for (const [id, l] of S.lmap) if (l.data >= b.corte) S.lmap.delete(id);
  lancs.forEach(l => S.lmap.set(l.id, l));
  S.data = Object.assign({}, b, { lancs, solicitacoes: b.solicitacoes || [] });
  S.serverOld = verLt(b.version, MIN_SERVER);
  if (b.me && S.user && b.me.perfil !== S.user.perfil) S.user.perfil = b.me.perfil;
  if (isMaster() && b.auditores) { S.loginExtras = b.auditores.filter(a => a.perfil === 'Master').map(a => ({ id: a.id, nome: a.nome, foto: a.foto || '' })); KV.set('loginExtras', S.loginExtras); }
  S.ver++;
  loadFotos();
}

/* ---------- Fotos dos usuários ---------- */
const fotoSrc = a => (a && a.foto && S.fotos[a.id + '|' + a.foto]) || '';
function avatar(a, style = '') {
  const src = fotoSrc(a);
  return `<span class="avatar${src ? ' foto' : ''}" style="${style}">${src ? `<img src="${src}" alt="">` : esc(initials(a.nome || '?'))}</span>`;
}
/* Quem está logado, com o carimbo da foto atual */
function eu() {
  const a = S.user && ((S.data && S.data.auditores) || []).find(x => x.id === S.user.id);
  return S.user ? { id: S.user.id, nome: S.user.nome, foto: a ? a.foto || '' : '' } : { id: '', nome: '', foto: '' };
}
const listasComFoto = () => [S.auditoresLogin || [], S.loginExtras || [], (S.data && S.data.auditores) || [], S.audList || []];
let fotosBusy = false;
async function loadFotos() {
  if (fotosBusy || !S.apiUrl || !online()) return;
  const quer = new Map();
  listasComFoto().forEach(l => l.forEach(a => { if (a.foto && !((a.id + '|' + a.foto) in S.fotos)) quer.set(a.id, a.foto); }));
  if (!quer.size) return;
  fotosBusy = true;
  try {
    const r = await api('fotosAuditores', { ids: Array.from(quer.keys()) }, { auth: false });
    for (const [id, c] of quer) { const f = r.fotos && r.fotos[id]; S.fotos[id + '|' + c] = f ? f.imagem : ''; if (f) S.fotos[id + '|' + f.carimbo] = f.imagem; }
    // guarda só as fotos em uso
    const emUso = new Set(); listasComFoto().forEach(l => l.forEach(a => { if (a.foto) emUso.add(a.id + '|' + a.foto); }));
    Object.keys(S.fotos).forEach(k => { if (!emUso.has(k)) delete S.fotos[k]; });
    await KV.set('fotos', S.fotos);
    fotosBusy = false;
    if (cur().v === 'login') { const senha = $('#senha') ? $('#senha').value : ''; render(); if (senha && $('#senha')) $('#senha').value = senha; }
    else if (!(current && current.form)) render();
  } catch (e) { fotosBusy = false; }
}
/* Reduz a foto no aparelho: quadrada, 256 px, JPEG, pequena o bastante para caber numa célula da planilha */
function fotoReduzida(file) {
  return new Promise((ok, erro) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      try {
        const lado = Math.min(img.naturalWidth, img.naturalHeight), c = document.createElement('canvas');
        c.width = c.height = 256;
        const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
        g.drawImage(img, (img.naturalWidth - lado) / 2, (img.naturalHeight - lado) / 2, lado, lado, 0, 0, 256, 256);
        let q = 0.85, out = c.toDataURL('image/jpeg', q);
        while (out.length > 44000 && q > 0.3) { q -= 0.1; out = c.toDataURL('image/jpeg', q); }
        URL.revokeObjectURL(url);
        out.length > 44000 ? erro(new Error('Não foi possível reduzir essa imagem. Escolha outra.')) : ok(out);
      } catch (e) { URL.revokeObjectURL(url); erro(new Error('Não foi possível ler essa imagem.')); }
    };
    img.onerror = () => { URL.revokeObjectURL(url); erro(new Error('Esse arquivo não é uma imagem que o aparelho consiga abrir.')); };
    img.src = url;
  });
}
/* Bloco "foto + trocar/remover" (na Conta, para a própria pessoa; no cadastro, para o master) */
function fotoBloco(a) {
  const tem = !!a.foto;
  return `<div class="foto-box" data-fbox="${esc(a.id)}">${avatar(a, 'width:72px;height:72px;border-radius:50%;font-size:22px')}
    <div class="foto-acts"><label class="btn" style="position:relative;overflow:hidden">${tem ? 'Trocar foto' : 'Adicionar foto'}<input type="file" class="foto-in" data-id="${esc(a.id)}" accept="image/*" aria-label="Escolher uma foto" style="position:absolute;inset:0;opacity:0;width:100%"></label>
      ${tem ? `<button type="button" class="btn" data-act="fotoRemover" data-id="${esc(a.id)}">Remover foto</button>` : ''}</div></div>`;
}
async function salvarFoto(id, file) {
  if (!online()) return toast('Precisa de internet para mudar a foto.');
  try {
    const img = file ? await fotoReduzida(file) : '';
    toast(file ? 'Enviando a foto…' : 'Removendo a foto…');
    const r = await api('salvarFoto', { id, imagem: img });
    if (r.foto) { S.fotos[r.id + '|' + r.foto] = img; await KV.set('fotos', S.fotos); }
    listasComFoto().forEach(l => l.forEach(a => { if (a.id === r.id) a.foto = r.foto; }));
    S.ver++; await persist();
    toast(file ? 'Foto atualizada.' : 'Foto removida.');
    if (current && current.form) { const alvo = listasComFoto().reduce((x, l) => x || l.find(a => a.id === r.id), null) || { id: r.id, nome: '', foto: r.foto }; $$('[data-fbox]').forEach(b => { if (b.dataset.fbox === r.id) b.outerHTML = fotoBloco(alvo); }); }
    else render();
  } catch (e) { toast(e.message || 'Não foi possível mudar a foto.'); }
}
function rebuildFromData() {
  S.lmap = new Map();
  if (S.data && S.data.lancs) S.data.lancs.forEach(l => S.lmap.set(l.id, l));
  S.ver++;
}

/* ---------- Lojas ---------- */
const lojas = () => (S.data && S.data.lojas) || [];
const lojaById = id => lojas().find(l => l.IdLoja === id);
const lojaMesItem = m => ((S.data && S.data.lojaMes) || []).find(x => x.Mes === m) || null;
function lojaDoMes(m) { const x = lojaMesItem(m); return x ? (lojaById(x.IdLoja) || { IdLoja: x.IdLoja, NomeFantasia: x.Loja }) : null; }

/* ---------- Lançamentos = servidor + fila local (ainda não enviada) ---------- */
let mergedCache = { sig: '' };
function merged() {
  const sig = S.ver + ':' + S.queue.map(q => q.qid + (q.error || '')).join(',');
  if (mergedCache.sig === sig) return mergedCache;
  const byId = new Map(S.lmap);
  for (const q of S.queue) {
    if (q.type !== 'lanc') continue;
    const n = q.lanc, base = byId.get(n.Id);
    const loja = base ? null : lojaDoMes(n.HoraRegistro.slice(0, 7));
    byId.set(n.Id, Object.assign({}, base || { auditor: S.user && S.user.nome, idLoja: loja ? loja.IdLoja : '', loja: loja ? loja.NomeFantasia : '' }, {
      id: n.Id, hora: n.HoraRegistro, data: n.HoraRegistro.slice(0, 10), cat: n.Categoria, tipo: n.Tipo || '', num: n.Numero === '' || n.Numero == null ? '' : +n.Numero,
      forma: n.FormaPagamento || '', valor: n.Valor === '' || n.Valor == null ? '' : +n.Valor, genero: n.Genero || '', faixa: n.FaixaEtaria || '', motivo: n.Motivo || '', obs: n.Observacao || '', origem: n.Origem || '',
      _pending: true, _error: q.error || '', _qid: q.qid
    }));
  }
  const list = Array.from(byId.values()).sort((a, b) => (a.hora < b.hora ? 1 : a.hora > b.hora ? -1 : 0));
  mergedCache = { sig, list, byId };
  return mergedCache;
}
const doDia = (dia, idLoja) => merged().list.filter(l => l.data === dia && (!idLoja || l.idLoja === idLoja));
const doMes = (mes, idLoja) => merged().list.filter(l => l.data.startsWith(mes) && (!idLoja || l.idLoja === idLoja));

/* Aprovações em andamento: o master toca em Aprovar/Recusar, a tela fecha e o servidor grava em segundo plano, uma de cada vez */
const APROV = new Map();   // id -> { aprovar, resposta, estado: 'fila' | 'gravando' | 'erro', erro }
function solicAll() {
  const base = ((S.data && S.data.solicitacoes) || []).map(x => { const a = APROV.get(x.id_solicitacao); return a && x.Status === 'Pendente' ? Object.assign({}, x, { _aprov: a }) : x; });
  const pend = S.queue.filter(q => q.type === 'solic').map(q => Object.assign({ Atual: '', Proposto: '(aguardando envio)' }, q.solic, { Solicitante: S.user && S.user.nome, Status: 'Pendente', DataPedido: q.hora, _pending: true, _error: q.error || '', _qid: q.qid }));
  return base.concat(pend);
}
const solicPendente = id => solicAll().find(x => x.LancamentoId === id && x.Status === 'Pendente');

/* ---------- Venda informada pelo lojista (por dia) ---------- */
function declMap() {
  const m = new Map();
  ((S.data && S.data.declarados) || []).forEach(x => m.set(x.Data, { valor: +x.Valor, por: x.Por, idLoja: x.IdLoja }));
  S.queue.forEach(q => {
    if (q.type !== 'decl') return;
    const lj = lojaDoMes(q.decl.Data.slice(0, 7));
    if (q.decl.Valor === '' && !q.error) m.delete(q.decl.Data);
    else if (q.decl.Valor !== '') m.set(q.decl.Data, { valor: +q.decl.Valor, por: S.user && S.user.nome, idLoja: lj ? lj.IdLoja : '', _pending: true, _error: q.error || '' });
  });
  return m;
}
const declDia = (dia, idLoja) => { const x = declMap().get(dia); return x && (!idLoja || x.idLoja === idLoja) ? x : null; };

/* ---------- Ponto do auditor: entradas, saídas (quantas forem) e encerramento ----------
   Na planilha: Chegada = primeira entrada; Volta = entrada depois de uma saída.
   Encerrar com o auditor fora vale a hora da última saída, que fica sem volta. */
const JEV_NOME = { Chegada: 'Entrada', Saida: 'Saída', Volta: 'Entrada', Encerramento: 'Dia encerrado' };
/* Servidor ainda na versão anterior: sem perguntas, sem pedido de ponto e com motivo obrigatório na saída */
const servAntigo = () => !S.data || verLt(S.data.version, '1.8.0');
function jornAll() {
  const list = ((S.data && S.data.jornadas) || []).filter(x => x && !Array.isArray(x)).map(x => Object.assign({}, x, { Saidas: (x.Saidas || []).map(s => Object.assign({}, s)) }));
  S.queue.forEach(q => {
    if (q.type !== 'ponto' || !S.user || (q.uid && q.uid !== S.user.id)) return;
    const d = q.ponto.Hora.slice(0, 10), hm = q.ponto.Hora.slice(11, 16), ev = q.ponto.Evento;
    let o = list.find(x => x.Data === d && x.IdAuditor === S.user.id);
    if (!o) { const lj = lojaDoMes(d.slice(0, 7)); o = { Data: d, IdAuditor: S.user.id, Auditor: S.user.nome, IdLoja: lj ? lj.IdLoja : '', Loja: lj ? lj.NomeFantasia : '', Chegada: '', Encerramento: '', Saidas: [] }; list.push(o); }
    if (q.error) { o._error = q.error; return; }
    if (ev === 'Chegada') { if (!o.Chegada) o.Chegada = hm; }
    else if (ev === 'Encerramento') { if (!o.Encerramento) o.Encerramento = (jornAberta(o) || { Saida: hm }).Saida; }
    else if (ev === 'Saida') { if (!o.Saidas.some(s => s.Id === q.ponto.Id)) o.Saidas.push({ Id: q.ponto.Id, Motivo: q.ponto.Motivo, Saida: hm, Volta: '' }); }
    else if (ev === 'Volta') { const a = o.Saidas.find(s => !s.Volta); if (a) a.Volta = hm; }
    o._pending = true;
  });
  return list;
}
const hmMin = s => +s.slice(0, 2) * 60 + +s.slice(3, 5);
const minToH = m => Math.floor(m / 60) + 'h' + pad(m % 60);
const jornAberta = j => (j.Saidas || []).find(s => !s.Volta) || null;
const jornFora = j => (j.Saidas || []).reduce((t, s) => t + (s.Volta ? Math.max(0, hmMin(s.Volta) - hmMin(s.Saida)) : 0), 0);
/* Minutos dentro da loja: do início ao encerramento, menos o tempo das saídas */
function jornTrab(j) {
  if (!j.Chegada || !j.Encerramento) return null;
  return Math.max(0, hmMin(j.Encerramento) - hmMin(j.Chegada) - jornFora(j));
}
/* Saídas durante o dia (sem a última, quando ela é o próprio encerramento) */
const saidasDia = j => (j.Saidas || []).filter(s => s.Volta || s.Saida !== j.Encerramento);
const saidasTxt = j => saidasDia(j).map(s => s.Saida + ' às ' + (s.Volta || '…') + (s.Motivo ? ' ' + s.Motivo : '')).join(', ');

/* Lojas que aparecem num mês (a do mês + as que têm lançamentos) */
function lojasNoMes(m) {
  const ids = new Set(Object.keys((S.data && S.data.meses && S.data.meses[m]) || {}));
  const lm = lojaMesItem(m); if (lm) ids.add(lm.IdLoja);
  doMes(m).forEach(l => { if (l.idLoja) ids.add(l.idLoja); });
  return Array.from(ids).map(id => lojaById(id) || { IdLoja: id, NomeFantasia: id });
}
function lojaPadrao(m) {
  const lm = lojaMesItem(m);
  if (lm) return lm.IdLoja;
  const c = (S.data && S.data.meses && S.data.meses[m]) || {};
  return Object.keys(c).sort((a, b) => c[b] - c[a])[0] || '';
}

/* ============================ Fila e sincronização ============================ */
function enqueue(item) {
  item.qid = uid();
  item.uid = S.user ? S.user.id : '';     // cada item só é enviado pela pessoa que o criou
  item.hora = today() + ' ' + nowHM() + ':00';
  S.queue.push(item);
  S.ver++;
  KV.set('queue', S.queue);          // grava só a fila, na hora (rápido, não espera o resto dos dados)
  persist();
  sync({ full: false });
}

async function sync({ full = true, quiet = true, forcar = false } = {}) {
  if (!S.user) return;
  if (S.syncing) { S.syncAgain = S.syncAgain || full; return; }
  if (!online()) { S.syncErr = 'Sem internet'; updateChrome(); return; }
  S.syncing = true; updateChrome();
  try {
    // o ponto vai primeiro, na ordem em que foi marcado; tudo em lotes (uma chamada para vários itens)
    const enviaveis = S.queue.filter(q => !(q.uid && q.uid !== S.user.id) && !q.trocaPlanilha);
    const fila = enviaveis.filter(q => q.type === 'ponto').concat(enviaveis.filter(q => q.type !== 'ponto'));
    let recusados = 0;
    for (let i = 0; i < fila.length; i += LOTE) {
      const lote = fila.slice(i, i + LOTE);
      if (fila.length > LOTE) { S.enviando = Math.min(i + LOTE, fila.length) + ' de ' + fila.length; toast('Enviando ' + S.enviando + '…'); }
      const r = await api('enviarLote', { itens: lote.map(q => ({ qid: q.qid, type: q.type, lanc: q.lanc, ponto: pontoEnvio(q.ponto), decl: q.decl, solic: q.solic, resp: q.resp })) });
      (r.resultados || []).forEach(x => {
        const item = lote.find(q => q.qid === x.qid);
        if (!item) return;
        if (x.ok) aplicarEnvio(item, x);
        else recusados++;                 // o servidor guardou na aba Recusados: o master revisa
        S.queue = S.queue.filter(q => q.qid !== x.qid);
      });
      S.ver++;
      await persist();
    }
    S.enviando = '';
    if (recusados) toast(recusados + ' item(ns) não foram aceitos pela planilha e foram para o master revisar.');
    if (full) {
      const b = await api('bootstrap', forcar || !S.data || !S.data.rev ? { forcar: true } : { rev: S.data.rev });
      if (!b.semMudanca) applyBootstrap(b);
      S.lastSync = Date.now();
    }
    S.syncErr = '';
  } catch (e) {
    S.syncErr = e.message;
    if (e.auth) { toast(e.message || 'Seu acesso expirou. Entre novamente.'); return logout(true); }
    if (!quiet) toast(e.message);
  } finally {
    S.syncing = false;
    await persist();
    refresh();
    if (S.syncAgain !== undefined) { const f = S.syncAgain; S.syncAgain = undefined; sync({ full: f }); }
  }
}

const LOTE = 60;   // itens por chamada ao servidor
/* O servidor 1.7 só aceita saída com motivo */
const pontoEnvio = p => (p && p.Evento === 'Saida' && !p.Motivo && servAntigo() ? Object.assign({}, p, { Motivo: lista('saidas').slice(-1)[0] }) : p);
function aplicarEnvio(item, r) {
  if (item.type === 'lanc' && r.row) guardarLanc(rowsToLancs(r.cols, [r.row])[0]);
  else if (item.type === 'solic' && r.solicitacao) guardarSolic(r.solicitacao);
  else if (item.type === 'decl' && S.data && r.declarados) { S.data.declarados = r.declarados; S.ver++; }
  else if (item.type === 'ponto' && r.jornada) guardarJorn(r.jornada);
  else if (item.type === 'resp' && r.resposta) guardarResp(r.resposta);
}
function guardarResp(x) {
  if (!S.data) return;
  S.data.respostas = (S.data.respostas || []).filter(y => y.Id !== x.Id).concat([x]);
  S.ver++;
}
function guardarJorn(j) {
  if (!S.data) return;
  S.data.jornadas = (S.data.jornadas || []).filter(x => x && !Array.isArray(x) && !(x.Data === j.Data && x.IdAuditor === j.IdAuditor)).concat([j]);
  S.ver++;
}

function guardarLanc(l) {
  const novo = !S.lmap.has(l.id);
  S.lmap.set(l.id, l);
  if (!S.data) return;
  const i = S.data.lancs.findIndex(x => x.id === l.id);
  if (l.data >= S.data.corte) { if (i >= 0) S.data.lancs[i] = l; else S.data.lancs.push(l); }
  if (novo) { const m = l.data.slice(0, 7); const o = S.data.meses[m] || (S.data.meses[m] = {}); o[l.idLoja] = (o[l.idLoja] || 0) + 1; }
  S.ver++;
}
function removerLanc(id) {
  S.lmap.delete(id);
  if (S.data) S.data.lancs = S.data.lancs.filter(x => x.id !== id);
  S.ver++;
}
function guardarSolic(s) {
  if (!S.data) return;
  S.data.solicitacoes = (S.data.solicitacoes || []).filter(x => x.id_solicitacao !== s.id_solicitacao).concat([s]);
  S.ver++;
}

/* Busca no servidor um mês antigo (o app guarda só o mês atual e o anterior) */
async function ensureMes(m) {
  if (!S.data || m + '-01' >= S.data.corte || S.mesFetched.has(m) || !online()) return;
  S.mesFetched.add(m);
  S.loadingMes = m; refresh();
  try {
    const r = await api('lancamentos', { mes: m });
    for (const [id, l] of S.lmap) if (l.data.startsWith(m)) S.lmap.delete(id);
    rowsToLancs(r.cols, r.rows).forEach(l => S.lmap.set(l.id, l));
    S.respOld[m] = r.respostas || [];
    S.ver++;
  } catch (e) { S.mesFetched.delete(m); toast('Não foi possível carregar ' + mesNome(m)); }
  S.loadingMes = ''; refresh();
}

/* ============================ Navegação ============================ */
let refreshT = null;
let histOk = true;
function cur() { return S.stack[S.stack.length - 1]; }
function go(v, p = {}) {
  clearTimeout(refreshT);
  S.stack.push({ v, p });
  try { history.pushState({ d: S.stack.length }, ''); } catch (e) { histOk = false; }
  render(); window.scrollTo(0, 0);
}
function back() {
  if (S.stack.length <= 1) return;
  if (histOk) { try { history.back(); return; } catch (e) { /* segue */ } }
  S.stack.pop(); render();
}
window.addEventListener('popstate', () => { if (S.stack.length > 1) { S.stack.pop(); render(); } });
function tab(v) {
  const n = S.stack.length - 1;
  S.stack = [{ v, p: {} }];
  if (n > 0 && histOk) { try { history.go(-n); } catch (e) { /* ignora */ } }
  render(); window.scrollTo(0, 0);
}
let toastT = null;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 3200);
}

function temaAtual() { try { return localStorage.getItem('tema') || 'auto'; } catch (e) { return S.temaMem || 'auto'; } }
function aplicarTema(t) {
  const root = document.documentElement;
  if (t === 'light' || t === 'dark') root.setAttribute('data-theme', t); else root.removeAttribute('data-theme');
}
function setTema(t) { S.temaMem = t; try { if (t === 'auto') localStorage.removeItem('tema'); else localStorage.setItem('tema', t); } catch (e) { /* só nesta sessão */ } aplicarTema(t); }

async function checkUpdate() {
  if (location.protocol !== 'https:') return;
  try {
    const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
    const j = await r.json();
    if (j.version && verLt(APP_VERSION, j.version)) { S.updateAvail = j.version; refresh(true); }
  } catch (e) { /* sem internet */ }
}
async function doUpdate() {
  // Nunca apaga a cópia guardada antes de a nova estar completa: se a internet cair no meio, o app continua abrindo.
  if (!online()) return toast('Precisa de internet para atualizar.');
  toast('Atualizando o app…');
  let pronto = false;
  try {
    const reg = 'serviceWorker' in navigator && await navigator.serviceWorker.getRegistration();
    if (reg) {
      await reg.update();
      const novo = reg.installing || reg.waiting;
      if (novo) pronto = await new Promise(ok => {
        const t = setTimeout(() => ok(false), 45000);
        const ver = () => { if (novo.state === 'activated') { clearTimeout(t); ok(true); } else if (novo.state === 'redundant') { clearTimeout(t); ok(false); } };
        novo.addEventListener('statechange', ver); ver();
      });
      else pronto = true;                       // nada novo no service worker: só recarrega
    } else pronto = true;
  } catch (e) { pronto = false; }
  if (!pronto) return toast('Não foi possível baixar a atualização agora. O app continua funcionando; tente de novo com internet melhor.');
  location.reload();
}

/* ============================ Cálculos ============================ */
/* Cupons pulados nas vendas de um dia: os números e as duas vendas em volta (saltos de mais de 30 são tratados como troca de série) */
function puladosDia(vendas) {
  const v = vendas.slice().sort((a, b) => a.num - b.num), out = [];
  for (let i = 1; i < v.length; i++) {
    const g = v[i].num - v[i - 1].num - 1;
    if (g > 0 && g <= 30) out.push({ data: v[i].data, nums: Array.from({ length: g }, (_, k) => +v[i - 1].num + 1 + k), de: v[i - 1].hora.slice(11, 16), ate: v[i].hora.slice(11, 16) });
  }
  return out;
}
function resumo(list) {
  const r = { vendas: [], total: 0, n: 0, sdN: 0, sdV: 0, cfN: 0, cfV: 0, colN: 0, colV: 0, visitas: 0, perdidas: 0, anot: 0, pulados: 0, pul: [] };
  const porDia = new Map();
  for (const l of list) {
    if (l.cat === 'Venda') {
      r.vendas.push(l); r.n++; r.total += +l.valor || 0;
      if (l.origem === COLETA) { r.colN++; r.colV += +l.valor || 0; }
      if (l.tipo === SD) { r.sdN++; r.sdV += +l.valor || 0; }
      else if (l.tipo === CF) {
        r.cfN++; r.cfV += +l.valor || 0;
        if (l.num) { if (!porDia.has(l.data)) porDia.set(l.data, []); porDia.get(l.data).push(l); }
      }
    } else if (l.cat === 'Visita') r.visitas++;
    else if (l.cat === 'Venda perdida') r.perdidas++;
    else r.anot++;
  }
  for (const vs of porDia.values()) r.pul = r.pul.concat(puladosDia(vs));
  r.pul.sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : a.nums[0] - b.nums[0]));
  r.pulados = r.pul.reduce((s, x) => s + x.nums.length, 0);
  return r;
}
/* Matriz hora × forma de pagamento (só vendas) */
function matriz(vendas) {
  const ordem = lista('formas');
  const formas = Array.from(new Set(vendas.map(v => v.forma || ''))).sort((a, b) => { const i = ordem.indexOf(a), j = ordem.indexOf(b); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j); });
  const horas = Array.from(new Set(vendas.map(v => +v.hora.slice(11, 13)))).sort((a, b) => a - b);
  const cel = {}, lin = {}, col = {}, qt = {};
  for (const v of vendas) {
    const h = +v.hora.slice(11, 13), f = v.forma || '', x = +v.valor || 0;
    cel[h + '|' + f] = (cel[h + '|' + f] || 0) + x;
    lin[h] = (lin[h] || 0) + x; col[f] = (col[f] || 0) + x; qt[h] = (qt[h] || 0) + 1;
  }
  return { formas, horas, cel, lin, col, qt };
}
function contar(list, campo) {
  const m = new Map();
  list.forEach(l => { const k = l[campo]; if (k) m.set(k, (m.get(k) || 0) + 1); });
  return Array.from(m.entries()).sort((a, b) => b[1] - a[1]);
}

/* ============================ Peças das telas ============================ */
/* Todo toque passa por data-act (ver ACOES). Os textos recebidos por estas funções já vêm com esc() quando são dados. */
const dowDe = s => new Date(s + 'T12:00:00').getDay();
const maisDias = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return ymdOf(d); };
const ddmm = s => dBR(s).slice(0, 5);
const maiusc = s => s.charAt(0).toUpperCase() + s.slice(1);
const diaTx = s => maiusc(DOW[dowDe(s)]) + ', ' + ddmm(s);
const pl = (n, s, p) => int(n) + ' ' + (n === 1 ? s : p || s + 's');
const mil = v => (v >= 1e3 ? 'R$ ' + (v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' mil' : 'R$ ' + Math.round(v));
const nome1 = s => String(s || '').trim().split(/\s+/)[0];

const linha = (t, s, v, act, x = '') => `<${act ? 'button' : 'div'} class="row num" ${act ? `data-act="${act}" ${x}` : ''}><span><b class="t">${t}</b>${s ? `<small>${s}</small>` : ''}</span><span class="v">${v || (act ? ICON.right : '')}</span></${act ? 'button' : 'div'}>`;
const abre = (k, cab, dentro) => `<details class="ac" data-k="${esc(k)}" ${S.ui.ab[k] ? 'open' : ''}><summary class="num"><div>${cab}</div></summary><div class="den">${dentro}</div></details>`;
const n1 = (t, b, s, act, x = '') => `<${act ? `button data-act="${act}" ${x}` : 'div'}><span>${t}</span><b>${b}</b>${s ? `<small class="muted">${s}</small>` : ''}</${act ? 'button' : 'div'}>`;
const vz = t => `<div class="row muted">${t}</div>`;
const carregando = () => '<p class="muted" style="margin-top:18px">Carregando…</p>';
function hbs(a, f, t) {
  if (!a.length) return `<div class="box">${vz('Nada lançado neste mês.')}</div>`;
  const mx = Math.max(...a.map(x => x[1]), 1);
  return `<div class="box num">${a.map(([n, v]) => `<div class="hb"><div><span>${esc(n)}</span><span>${f(v)} <span class="muted">${t ? Math.round(v / t * 100) + '%' : ''}</span></span></div><i style="width:${v / mx * 100}%"></i></div>`).join('')}</div>`;
}
function barras(a, rot) {
  if (!a.length) return `<div class="box">${vz('Nada para mostrar neste mês.')}</div>`;
  const mx = Math.max(...a.map(x => x.v), 1e-9), s = a.length - 1;
  return `<div class="box graf"><div class="tip num">${a[s].t}</div><div class="bars">${a.map((x, i) => `<button class="${i === s ? 'on' : ''}" data-act="barra" data-t="${x.t}" aria-label="${x.t}"><i style="height:${(x.v / mx * 100).toFixed(1)}%"></i></button>`).join('')}</div><div class="eixo num">${a.map((x, i) => `<span>${rot(x, i)}</span>`).join('')}</div></div>`;
}
const seg = (act, k, l) => `<div class="seg">${l.map(([v, t]) => `<button data-act="${act}" data-v="${v}" aria-pressed="${k === v}">${t}</button>`).join('')}</div>`;
const abas = (act, k, l) => `<div class="abas"><div role="tablist">${l.map(([v, t]) => `<button role="tab" aria-selected="${k === v}" data-act="${act}" data-v="${v}">${t}</button>`).join('')}</div></div>`;
const cp = (id, t, inp, d = '') => `<div class="cp" id="cp_${id}"><label for="${id}">${t}</label>${inp}${d ? `<small>${d}</small>` : ''}</div>`;
const op = (g, t, l, v, rot = x => x) => `<div class="cp" id="cp_${g}"><b>${t}</b><div class="ops" role="group" aria-label="${t}">${l.map(x => `<button type="button" data-act="op" data-grp="${g}" data-v="${esc(x)}" aria-pressed="${v === x}">${esc(rot(x))}</button>`).join('')}</div></div>`;
const grpVal = g => { const b = $(`[data-grp="${g}"][aria-pressed="true"]`); return b ? b.dataset.v : ''; };
function fieldErr(id, msg) {
  const f = $('#cp_' + id); if (!f) return;
  f.classList.toggle('invalid', !!msg);
  let e = f.querySelector('.err');
  if (msg) { if (!e) { e = document.createElement('span'); e.className = 'err'; e.setAttribute('role', 'alert'); f.appendChild(e); } e.textContent = msg; }
  else if (e) e.remove();
}
/* Marca os campos com erro e leva a tela ao primeiro */
function conferidor() {
  const c = { ok: true };
  c.er = (id, msg) => { fieldErr(id, msg); if (msg && c.ok) { c.ok = false; const f = $('#cp_' + id); if (f) f.scrollIntoView({ block: 'center' }); } };
  return c;
}
const alerta = (sel, msg) => { const b = $(sel); if (b) { b.innerHTML = msg ? `<div class="aviso bad" role="alert">${esc(msg)}</div>` : ''; if (msg) b.scrollIntoView({ block: 'center' }); } };

const pedPend = () => solicAll().filter(s => s.Status === 'Pendente' && !(s._aprov && s._aprov.estado !== 'erro')).length;

/* Casca de todas as telas. o: t título, s subtítulo, acao, fixo (abas e mês), c conteúdo, pe rodapé de formulário, form */
function casca(o) {
  const sub = S.stack.length > 1, n = isMaster() ? pedPend() : 0, pend = S.queue.length, ativa = cur().v, u = eu();
  const it = [['inicio', 'Lançar', ICON.plus], ['cal', 'Calendário', ICON.cal], ['lista', 'Lançamentos', ICON.list]].concat(isMaster() ? [['painel', 'Painel', ICON.chart]] : [], [['conta', 'Conta', ICON.user]]);
  return {
    form: !!o.form, mount: o.mount,
    html: `<header class="top ${o.fixo ? '' : 'gruda'}">
      ${S.updateAvail ? `<button class="faixa az" data-act="doUpdate">Nova versão ${esc(S.updateAvail)} disponível. Toque aqui para atualizar.</button>` : ''}
      ${S.serverOld ? `<div class="faixa">O código da planilha (Code.gs) está desatualizado. Atualize o Apps Script para a versão ${MIN_SERVER}.</div>` : ''}
      <div class="lin">${sub ? `<button class="ic" data-act="back" aria-label="Voltar" style="margin-left:-10px">${ICON.left}</button>` : ''}<h1>${esc(o.t)}${o.s ? `<small>${esc(o.s)}</small>` : ''}</h1>${o.acao || ''}
      ${sub ? '' : `<button class="quem" data-act="tab" data-v="conta" aria-label="Conta de ${esc(u.nome)}"><i>${fotoSrc(u) ? `<img src="${fotoSrc(u)}" alt="">` : esc(initials(u.nome))}</i>${esc(nome1(u.nome))}</button>`}
      <button class="ic${S.syncing ? ' spin' : ''}" data-act="sync" id="syncBtn" aria-label="Sincronizar">${!online() ? ICON.cloudOff : ICON.sync}${pend ? `<b class="pt">${pend}</b>` : ''}</button></div></header>
      ${o.fixo ? `<div class="fixo">${o.fixo}</div>` : ''}<main class="wrap">${o.c}</main>
      ${o.pe ? `<div class="pe"><div>${o.pe}</div></div>` : `<nav class="nav">${it.map(([k, t, i]) => `<button class="${ativa === k ? 'on' : ''}" ${ativa === k ? 'aria-current="page"' : ''} data-act="tab" data-v="${k}">${i}${t}${k === 'lista' && n ? `<b class="pt" aria-label="${n} pedidos pendentes">${n}</b>` : ''}</button>`).join('')}</nav>`}`
  };
}
const peSalvar = (act, x = '', t = 'Salvar') => `<button class="btn" data-act="back">Cancelar</button><button class="btn p" data-act="${act}" ${x}>${t}</button>`;
const naoAchei = t => casca({ t, c: `<div class="box" style="margin-top:14px">${vz('Não encontrado. Volte e tente de novo.')}</div>` });

/* Mês e loja em uso no Calendário, em Lançamentos, no Painel e no Relatório */
function estado() {
  const hoje = today().slice(0, 7), mes = S.ui.mes || hoje, ljs = lojasNoMes(mes);
  const idLoja = S.ui.loja && ljs.some(l => l.IdLoja === S.ui.loja) ? S.ui.loja : lojaPadrao(mes);
  return { mes, ljs, idLoja, loja: lojaById(idLoja), parcial: mes === hoje, ult: mes === hoje ? +today().slice(8) : daysIn(mes) };
}
function barraMes(extra = '') {
  const { mes, loja, parcial } = estado(), hoje = today().slice(0, 7);
  return `<div class="barra"><div><button class="ic" data-act="mes" data-v="${addMonth(mes, -1)}" aria-label="Mês anterior">${ICON.left}</button><strong>${maiusc(mesNome(mes))}<small>${loja ? esc(loja.NomeFantasia) : 'sem loja'} · ${S.loadingMes === mes ? 'carregando…' : parcial ? 'em andamento' : 'mês fechado'}</small></strong><button class="ic" data-act="mes" data-v="${addMonth(mes, 1)}" ${mes >= hoje ? 'disabled' : ''} aria-label="Próximo mês">${ICON.right}</button>${extra}</div></div>`;
}
const chipsLoja = () => { const { ljs, idLoja } = estado(); return ljs.length > 1 ? `<div class="chips">${ljs.map(l => `<button class="chip" data-act="loja" data-v="${esc(l.IdLoja)}" aria-pressed="${l.IdLoja === idLoja}">${esc(l.NomeFantasia)}</button>`).join('')}</div>` : ''; };

function dif(aud, decl) {
  const d = Math.round((aud - decl) * 100) / 100;
  return d > 0 ? ['bad', 'Auditoria viu ' + money(d) + ' a mais', 'down', '+' + dec(d)] : d < 0 ? ['wa', 'Lojista informou ' + money(-d) + ' a mais', 'warn', '−' + dec(-d)] : ['ok', 'Valores iguais', 'up', 'igual'];
}
const difTag = (aud, decl) => { const x = dif(aud, decl); return `<span class="tag ${x[0]}">${x[3]}</span>`; };

function lancTitulo(l) {
  if (l.cat === 'Venda') return money(l.valor) + ' · ' + formaCurta(l.forma);
  if (l.cat === 'Venda perdida') return 'Venda perdida' + (l.motivo ? ' · ' + l.motivo : '');
  return l.cat;
}
function lancRow(l) {
  const p = [l.hora.slice(11, 16), l.cat === 'Venda' && l.tipo === CF ? 'CF nº ' + (l.num || '—') : '', [l.genero, l.faixa].filter(Boolean).join(' '), nome1(l.auditor)];
  const tag = l._error ? '<span class="tag bad">não aceito</span>' : l._pending ? '<span class="tag na">na fila</span>' : solicPendente(l.id) ? '<span class="tag wa">pedido</span>'
    : l.cat === 'Venda' && l.tipo === SD ? '<span class="tag wa">sem documento</span>' : l.origem === COLETA ? '<span class="tag na">pelo lojista</span>' : '';
  return linha(esc(lancTitulo(l)), esc(p.filter(Boolean).join(' · ')) + (l.obs ? '<br>' + esc(l.obs) : ''), tag, 'lanc', `data-v="${esc(l.id)}"`);
}
function matrizHtml(vendas, dia) {
  if (!vendas.length) return `<div class="box">${vz('Nenhuma venda lançada.')}</div>`;
  const m = matriz(vendas), tot = vendas.reduce((s, v) => s + (+v.valor || 0), 0);
  return `<div class="box mx num"><table><thead><tr><th>Hora</th>${m.formas.map(f => `<th>${esc(formaCurta(f))}</th>`).join('')}<th>Total</th><th>Qtd</th></tr></thead>
    <tbody>${m.horas.map(h => `<tr><td>${dia ? `<button class="link" data-act="verHora" data-dia="${dia}" data-v="${h}" aria-label="Ver as vendas das ${h}h">${h}h</button>` : h + 'h'}</td>${m.formas.map(f => { const x = m.cel[h + '|' + f]; return `<td>${x ? dec(x) : '<span class="muted">·</span>'}</td>`; }).join('')}<td><b>${dec(m.lin[h])}</b></td><td>${m.qt[h]}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td>Total</td>${m.formas.map(f => `<td>${dec(m.col[f])}</td>`).join('')}<td>${dec(tot)}</td><td>${vendas.length}</td></tr></tfoot></table></div>`;
}

/* ---------- Ponto ---------- */
function jornTexto(j) {
  const n = saidasDia(j).length, ab = jornAberta(j);
  return (j.Chegada ? j.Chegada + (j.Encerramento ? ' às ' + j.Encerramento : j.Data < today() ? ' (sem encerramento)' : ab ? ' (fora desde ' + ab.Saida + ')' : ' (em andamento)') : 'sem entrada') + (n ? ' · ' + pl(n, 'saída') + ', ' + minToH(jornFora(j)) + ' fora' : '');
}
function jornRow(j, t) {
  const trab = jornTrab(j), m = isMaster() && !j._pending;
  const tag = j._error ? '<span class="tag bad">não aceito</span>' : j._pending ? '<span class="tag na">na fila</span>' : trab != null ? minToH(trab) : j.Data === today() ? '<span class="tag ok">agora</span>' : '<span class="tag wa">falta a saída</span>';
  return linha(esc(t), esc(jornTexto(j)) + (saidasDia(j).length ? '<br>Saídas: ' + esc(saidasTxt(j)) : ''), tag, m ? 'jornForm' : '', `data-dia="${j.Data}" data-aud="${esc(j.IdAuditor)}"`);
}
function pontoHtml() {
  const hoje = today(), j = jornAll().find(x => x.Data === hoje && x.IdAuditor === S.user.id) || { Saidas: [] };
  const ab = jornAberta(j), sd = j.Saidas || [], bt = (ev, t, c = '') => `<button class="btn ${c}" data-act="ponto" data-ev="${ev}">${t}</button>`;
  const mc = 'Entrou ' + j.Chegada + sd.map(s => ' · Saiu ' + s.Saida + (s.Volta ? ' · Entrou ' + s.Volta : '')).join('');
  const est = !j.Chegada ? ['Você ainda não marcou a entrada', 'Vale a hora do toque, mesmo sem internet.', '', '']
    : j.Encerramento ? ['Dia encerrado', j.Chegada + ' às ' + j.Encerramento + ' · ' + minToH(jornTrab(j)) + ' na loja', 'na', 'encerrado']
    : ab ? ['Fora da loja desde ' + ab.Saida, mc, 'wa', 'fora'] : ['Na loja desde ' + (sd.length ? sd[sd.length - 1].Volta : j.Chegada), mc, 'ok', 'na loja'];
  if (j._error) { est[2] = 'bad'; est[3] = 'não aceito'; est[1] = j._error; } else if (j._pending) est[1] += ' · guardado, esperando internet';
  const enc = bt('Encerramento', S.confirmEnc ? 'Toque de novo para encerrar' : 'Encerrar o dia', S.confirmEnc ? 'd' : '');
  return `<div class="box ponto num"><div class="est"><span><b>${est[0]}</b><small>${esc(est[1])}</small></span>${est[3] ? `<span class="tag ${est[2]}">${est[3]}</span>` : ''}</div>
    ${!j.Chegada ? bt('Chegada', 'Entrei', 'p') : j.Encerramento ? '' : ab ? (servAntigo() ? bt('Volta', 'Entrei', 'p') : `<div class="g2">${bt('Volta', 'Entrei', 'p')}${enc}</div>`) : `<div class="g2">${bt('Saida', 'Saí', 'p')}${enc}</div>`}
    ${servAntigo() ? '' : '<button class="link" style="justify-self:start;padding:2px 0" data-act="pedPonto">Esqueceu de marcar? Peça a correção</button>'}</div>`;
}

/* ---------- Perguntas da semana ----------
   O questionário começa na quinta-feira e pode ser respondido até a quarta seguinte. Cada auditor só recebe as próprias respostas. */
const quinta = s => maisDias(s, -((dowDe(s) + 3) % 7));
const perguntas = () => (S.data && S.data.perguntas) || [];
const RESPOSTAS = ['Sim', 'Não', 'Não se aplica'];
function respAll() {
  const l = ((S.data && S.data.respostas) || []).concat(...Object.values(S.respOld));
  S.queue.forEach(q => {
    if (q.type !== 'resp' || !S.user || (q.uid && q.uid !== S.user.id)) return;
    const lj = lojaDoMes(q.resp.Semana.slice(0, 7));
    l.push({ Id: q.resp.Id, Semana: q.resp.Semana, IdAuditor: S.user.id, Auditor: S.user.nome, IdLoja: lj ? lj.IdLoja : '', R: q.resp.R, _pending: true });
  });
  return l;
}
const rascunho = sem => (S.rasc && S.rasc.uid === S.user.id && S.rasc.semana === sem ? S.rasc.R : {});
function pergCartao() {
  const sem = quinta(today()), ps = perguntas();
  if (isMaster() || !ps.length || !lojaDoMes(sem.slice(0, 7))) return '';
  const r = respAll().find(x => x.Semana === sem && x.IdAuditor === S.user.id);
  if (r) return `<button class="conf" data-act="verResp" data-v="${esc(r.Id)}"><span><b>Perguntas da semana respondidas</b><br><span class="muted">As próximas chegam na quinta, ${ddmm(maisDias(sem, 7))}</span></span>${ICON.right}</button>`;
  const R = rascunho(sem), n = ps.filter(p => R[p[1]]).length;
  return `<button class="conf num" data-act="perg"><span><b>Responda as perguntas da semana</b><br><span class="muted">${n ? n + ' de ' + ps.length + ' respondidas' : pl(ps.length, 'pergunta') + ' de quinta, ' + ddmm(sem)} · até quarta, ${ddmm(maisDias(sem, 6))}</span></span><span class="tag wa">falta responder</span></button>`;
}
/* Junta as perguntas (ou respostas) por grupo, na ordem em que aparecem */
function porGrupo(l) { const m = new Map(); l.forEach(x => { if (!m.has(x[0])) m.set(x[0], []); m.get(x[0]).push(x); }); return Array.from(m.entries()); }
/* Resultado das perguntas num mês: s = Sim, n = Não. "Não se aplica" fica fora da conta */
function oper(mes, idLoja) {
  const rs = respAll().filter(x => x.Semana.startsWith(mes) && x.IdLoja === idLoja).sort((a, b) => (a.Semana < b.Semana ? 1 : -1));
  const m = new Map(), auds = new Map(), tem = new Set();
  rs.forEach(x => x.R.forEach(r => tem.add(r[1])));
  const add = (g, q) => { if (!m.has(q)) m.set(q, { g, q, s: 0, n: 0, obs: [], por: {} }); return m.get(q); };
  perguntas().forEach(p => { if (tem.has(p[1])) add(p[0], p[1]); });          // na ordem da lista atual; as retiradas vêm depois
  rs.forEach(x => {
    auds.set(x.IdAuditor, x.Auditor);
    x.R.forEach(([g, q, r]) => {
      const z = add(g, q), p = z.por[x.IdAuditor] || (z.por[x.IdAuditor] = [0, 0]);
      if (r === 'Sim') { z.s++; p[0]++; }
      if (r === 'Não') { z.n++; p[1]++; z.obs.push({ dia: x.Semana, aud: x.Auditor }); }
    });
  });
  const q = Array.from(m.values()), soma = (a, k) => a.reduce((t, x) => t + x[k], 0);
  const g = porGrupo(q.map(x => [x.g, x])).map(([t, l]) => { const z = l.map(x => x[1]); return { t, q: z, s: soma(z, 's'), n: soma(z, 'n') }; });
  return { rs, q, g, auds: Array.from(auds.entries()).sort((a, b) => a[1].localeCompare(b[1])), s: soma(q, 's'), n: soma(q, 'n') };
}
/* % de Sim menos % de Não, de −100 a +100 */
function indice(s, n) { if (!(s + n)) return '—'; const v = Math.round((s - n) / (s + n) * 100); return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v); }
const tagR = r => `<span class="tag ${r === 'Sim' ? 'ok' : r === 'Não' ? 'bad' : 'na'}">${r === 'Não se aplica' ? 'não se aplica' : r}</span>`;
const simNao = (s, n) => (s + n ? `<span class="num v"><span class="up">${s} sim</span> · <span class="down">${n} não</span></span>` : '<span class="muted">não se aplica</span>');

/* ============================ Telas ============================ */
const VIEWS = {};

VIEWS.setup = () => ({
  html: `<div class="login"><div class="marca"><span class="logo">${SELO('#fff')}</span><h1>Auditoria em Loja</h1></div><p class="muted" style="margin:0">Cole o endereço do servidor (App da Web do Apps Script), que termina em <b>/exec</b>.</p>
    ${cp('setUrl', 'Endereço do servidor', `<input class="in" id="setUrl" inputmode="url" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(S.apiUrl)}">`)}
    <div id="setErr"></div><button class="btn p" data-act="setupGo">Continuar</button></div>`
});

VIEWS.login = () => {
  // auditores (lista pública) + quem já entrou como master neste aparelho
  const list = S.auditoresLogin.concat((S.loginExtras || []).filter(e => !S.auditoresLogin.some(a => a.id === e.id)));
  return {
    form: true,
    html: `<div class="login"><div class="marca"><span class="logo">${SELO('#fff')}</span><h1>Auditoria em Loja</h1><img class="shop" src="icons/shopping-logo.png" alt="Teresópolis Shopping"></div><b>Quem é você?</b>
      <div class="box quemsou">${list.length ? list.map(a => `<button class="row" style="grid-template-columns:auto 1fr" data-act="who" data-who="${esc(a.nome)}" aria-pressed="${!S.ui.loginMaster && S.ui.loginSel === a.nome}">${avatar(a)}<b class="t">${esc(a.nome)}</b></button>`).join('') : vz('Carregando a lista de auditores…')}</div>
      ${S.ui.loginMaster ? cp('loginNome', 'Seu nome de master', '<input class="in" id="loginNome" autocomplete="username" autocapitalize="words" placeholder="Digite o seu nome">') : '<button type="button" class="link" style="justify-self:start" data-act="souMaster">Sou master</button>'}
      ${cp('senha', 'Senha', '<input class="in" id="senha" type="password" autocomplete="current-password">')}
      <div id="loginErr"></div><button class="btn p" data-act="loginGo" style="min-height:50px;font-size:16px">Entrar</button>
      <p class="sub" style="margin:0">Versão ${APP_VERSION}. Esqueceu a senha? Peça ao master para definir uma nova.</p></div>`
  };
};

/* ---------- Lançar (início) ---------- */
VIEWS.inicio = () => {
  const hoje = today(), mes = hoje.slice(0, 7), loja = lojaDoMes(mes), t = loja ? loja.NomeFantasia : 'Auditoria em Loja', s = diaTx(hoje);
  if (!S.data) return casca({ t, s, c: carregando() });
  const erros = S.queue.filter(q => q.error).length;
  const topo = `${erros ? `<button class="conf" data-act="tab" data-v="conta"><span><b class="down">${pl(erros, 'envio não aceito', 'envios não aceitos')} pela planilha</b><br><span class="muted">Ver e resolver</span></span>${ICON.right}</button>` : ''}${isMaster() ? '' : pontoHtml() + pergCartao()}`;
  if (!loja) {
    return casca({ t, s, c: topo + (isMaster() ? `<button class="conf" data-act="lojaMesForm" data-v="${mes}"><span><b>Escolha a loja de ${mesNome(mes)}</b><br><span class="muted">Os lançamentos ficam liberados depois disso</span></span>${ICON.right}</button>`
      : `<div class="aviso warn" style="margin-top:14px">O master ainda não escolheu a loja auditada em ${mesNome(mes)}. Fale com ele para liberar os lançamentos.</div>`) });
  }
  const ls = doDia(hoje, loja.IdLoja), r = resumo(ls), dc = declDia(hoje, loja.IdLoja), n = c => `data-act="novo" data-v="${c}"`;
  return casca({ t, s, c: `${topo}
    <button class="venda" ${n('Venda')}>${ICON.receipt}<span>Venda</span><small>Cupom, forma de pagamento e valor</small></button>
    <div class="tres"><button class="btn" ${n('Visita')}>${ICON.eye}Visita</button><button class="btn" ${n('Venda perdida')}>${ICON.lost}Venda perdida</button><button class="btn" ${n('Anotação')}>${ICON.note}Anotação</button></div>
    <h2>Hoje<button class="link" data-act="verDia" data-v="${hoje}">Resumo por horário</button></h2><div class="nums num">${n1('Vendas', money(r.total), pl(r.n, 'venda'))}${n1('Sem documento', money(r.sdV), pl(r.sdN, 'venda'))}${n1('Visitas', int(r.visitas))}${n1('Vendas perdidas', int(r.perdidas))}</div>
    <button class="conf num" data-act="declForm" data-v="${hoje}"><span><b>Venda informada pelo lojista</b><br><span class="muted">${dc ? money(dc.valor) + ' hoje' : 'Informe o total que a loja declarou no dia'}</span></span>${dc ? difTag(r.total, dc.valor) : ICON.right}</button>
    <h2>Últimos lançamentos<button class="link" data-act="tab" data-v="lista">Ver todos</button></h2><div class="box">${ls.slice(0, 6).map(lancRow).join('') || vz('Nenhum lançamento hoje.')}</div>` });
};

/* ---------- Formulário de lançamento ---------- */
function ultimoCupom(idLoja, mes, ignorar) {
  const l = merged().list.find(x => x.idLoja === idLoja && x.data.startsWith(mes) && x.cat === 'Venda' && x.tipo === CF && x.num && x.id !== ignorar);
  return l ? +l.num : null;
}
const ligado = id => { const e = $('#' + id); return !!(e && e.checked); };
function formSync() {
  const n = $('#cp_fNum'); if (n) n.hidden = grpVal('tipo') !== CF;
  const p = $('#perfil'); if (p) p.hidden = ligado('swCol');
  const on = $('#dicaOnline'); if (on) on.hidden = !ehOnline(grpVal('forma'));
  const q = $('#quando'), fora = ligado('swQd'); if (q) { q.hidden = !fora; $('#btSalvar').textContent = fora ? 'Enviar pedido' : 'Salvar'; $('#btNova').hidden = fora; }
}
VIEWS.form = p => {
  const alvo = p.edit || p.pedido, base = alvo ? merged().byId.get(alvo) : null;
  if (alvo && !base) return naoAchei('Lançamento');
  const cat = base ? base.cat : p.cat, b = base || {}, hoje = today(), venda = cat === 'Venda', novo = !base, audNovo = novo && !isMaster();
  const loja = base ? { IdLoja: base.idLoja, NomeFantasia: base.loja } : lojaDoMes(hoje.slice(0, 7));
  const ult = venda && loja ? ultimoCupom(loja.IdLoja, (base ? base.data : hoje).slice(0, 7), alvo) : null;
  const com = (k, v) => lista(k).concat(v && lista(k).indexOf(v) < 0 ? [v] : []);
  const qd = `<div class="g2"><input class="in" id="fData" type="date" value="${base ? base.data : hoje}" max="${hoje}" aria-label="Data"><input class="in" id="fHora" type="time" value="${base ? base.hora.slice(11, 16) : nowHM()}" aria-label="Hora"></div>`;
  const mot = cp('fMot', 'Motivo do pedido', `<textarea class="in" id="fMot" maxlength="500" placeholder="${p.pedido ? 'Ex.: digitei o valor errado' : 'Ex.: estava sem bateria na hora da venda'}"></textarea>`);
  const op1 = ' <span class="muted" style="font-weight:500">opcional</span>';
  return casca({
    form: true, t: p.pedido ? 'Pedir alteração' : p.edit ? 'Editar ' + cat.toLowerCase() : 'Nova ' + cat.toLowerCase(), s: loja ? loja.NomeFantasia : '',
    c: `<div class="campos">
      ${p.pedido ? '<div class="filtro" style="margin:0">O lançamento só muda depois que o master aprovar.</div>' : ''}
      ${venda ? op('tipo', 'Documento', [CF, SD], b.tipo || (novo ? CF : '')) + cp('fNum', 'Número do cupom ou nota', `<input class="in num" id="fNum" inputmode="numeric" autocomplete="off" value="${esc(base ? b.num || '' : ult ? ult + 1 : '')}">`, ult ? `O último lançado foi o nº ${ult}. Confira com o cupom.` : 'Digite o número impresso no cupom.')
        + op('forma', 'Forma de pagamento', com('formas', b.forma), b.forma || '', x => FORMA_BOTAO[x] || x) + cp('fValor', 'Valor', `<input class="in din num" id="fValor" inputmode="numeric" autocomplete="off" placeholder="R$ 0,00" value="${b.valor !== '' && b.valor != null ? money(b.valor) : ''}">`) : ''}
      ${cat === 'Venda perdida' ? op('motivo', 'Motivo', com('motivos', b.motivo), b.motivo || '') : ''}
      ${cat !== 'Anotação' ? `<div id="perfil" class="campos" style="padding:0">${venda ? '<div class="filtro" id="dicaOnline" style="margin:0" hidden>Em venda online, gênero e faixa etária são opcionais.</div>' : ''}${op('genero', 'Gênero', com('generos', b.genero), b.genero || '')}${op('faixa', 'Faixa etária', com('faixas', b.faixa), b.faixa || '')}</div>` : ''}
      ${cp('fObs', cat === 'Anotação' ? 'Anotação' : 'Observação' + op1, `<textarea class="in" id="fObs" maxlength="500" placeholder="${cat === 'Anotação' ? 'Ex.: nota nº 45169 foi cancelada' : venda ? 'Ex.: motivo de não ter emitido o cupom' : 'Ex.: o que o cliente procurava'}">${esc(b.obs || '')}</textarea>`)}
      ${venda || audNovo ? `<div class="cp"><b>Casos menos comuns</b><div class="box">${venda ? `<label class="sw"><span>Eu não estava na loja<small>O lojista informou a venda depois. Não pede gênero nem idade.</small></span><input type="checkbox" id="swCol" ${b.origem === COLETA ? 'checked' : ''}></label>` : ''}${audNovo ? '<label class="sw"><span>Aconteceu em outro dia ou horário<small>Vai como pedido para o master aprovar.</small></span><input type="checkbox" id="swQd"></label>' : ''}</div></div>` : ''}
      ${audNovo ? `<div id="quando" class="campos" style="padding:0" hidden><div class="cp" id="cp_fHora"><b>Quando aconteceu</b>${qd}</div>${mot}</div>` : `<div class="cp" id="cp_fHora"><b>Data e hora</b>${qd}</div>${p.pedido ? mot : ''}`}
      <div id="dupBox"></div></div>`,
    pe: `${novo ? '<button class="btn" data-act="saveNova" id="btNova">Salvar e nova</button>' : '<button class="btn" data-act="back">Cancelar</button>'}<button class="btn p" data-act="saveForm" id="btSalvar">${p.pedido ? 'Enviar pedido' : 'Salvar'}</button>`,
    mount() { formSync(); S.dupOk = false; S.horaIni = $('#fHora').value; }
  });
};

function saveForm(outra) {
  const p = cur().p, alvo = p.edit || p.pedido, base = alvo ? merged().byId.get(alvo) : null;
  const cat = base ? base.cat : p.cat, venda = cat === 'Venda', C = conferidor(), erro = C.er;
  const n = { Id: base ? base.id : uid(), Categoria: cat, Tipo: '', Numero: '', FormaPagamento: '', Valor: '', Genero: '', FaixaEtaria: '', Motivo: '', Observacao: ($('#fObs').value || '').trim(), Origem: '' };
  if (venda) {
    if (ligado('swCol')) n.Origem = COLETA;
    n.Tipo = grpVal('tipo'); erro('tipo', n.Tipo ? '' : 'Escolha CF / NF ou Sem Documento.');
    if (n.Tipo === CF) {
      const num = ($('#fNum').value || '').trim();
      if (!/^\d{1,12}$/.test(num) || +num <= 0) erro('fNum', 'Informe o número do cupom.'); else { n.Numero = +num; erro('fNum', ''); }
    }
    n.FormaPagamento = grpVal('forma'); erro('forma', n.FormaPagamento ? '' : 'Escolha a forma de pagamento.');
    const v = parseMoney($('#fValor').value);
    if (v == null) erro('fValor', 'Informe o valor.');
    else if (v === 0 && !/troca zerada/i.test(n.FormaPagamento)) erro('fValor', 'Informe o valor da venda.');
    else { n.Valor = v; erro('fValor', ''); }
  }
  if (cat === 'Venda perdida') { n.Motivo = grpVal('motivo'); erro('motivo', n.Motivo ? '' : 'Escolha o motivo.'); }
  if (cat !== 'Anotação') {
    n.Genero = n.Origem === COLETA ? '' : grpVal('genero'); n.FaixaEtaria = n.Origem === COLETA ? '' : grpVal('faixa');
    const exige = !(venda && (ehOnline(n.FormaPagamento) || n.Origem === COLETA));
    erro('genero', exige && !n.Genero ? 'Escolha o gênero.' : '');
    erro('faixa', exige && !n.FaixaEtaria ? 'Escolha a faixa etária.' : '');
  } else erro('fObs', n.Observacao ? '' : 'Escreva a anotação.');
  // auditor: a data e a hora são as do momento em que salva; outro dia ou horário vira pedido de inclusão
  const pedirIncl = !base && !isMaster() && ligado('swQd'), automatico = !base && !isMaster() && !pedirIncl;
  const data = automatico ? today() : ($('#fData').value || today()), hm = $('#fHora').value;
  if (automatico) n.HoraRegistro = data + ' ' + nowHM() + ':' + pad(new Date().getSeconds());
  else if (!/^\d{2}:\d{2}$/.test(hm)) erro('fHora', 'Informe a hora.');
  else {
    // hora sem ajuste manual: usa os segundos de agora (ou os originais, na edição)
    const sg = hm === S.horaIni ? (base ? base.hora.slice(17, 19) || '00' : pad(new Date().getSeconds())) : '00';
    n.HoraRegistro = data + ' ' + hm + ':' + sg;
    if (n.HoraRegistro > today() + ' ' + nowHM() + ':59') erro('fHora', 'A data e a hora não podem ser futuras.');
    else if (base && data.slice(0, 7) !== base.data.slice(0, 7)) erro('fHora', 'O lançamento não pode mudar de mês.');
    else erro('fHora', '');
  }
  let motivo = '';
  if (p.pedido || pedirIncl) { motivo = ($('#fMot').value || '').trim(); erro('fMot', motivo ? '' : 'Explique o motivo do pedido.'); }
  if (!C.ok) return;

  // cupom repetido na mesma loja: avisa antes de gravar
  if (venda && n.Numero && !S.dupOk) {
    const idLoja = base ? base.idLoja : (lojaDoMes(data.slice(0, 7)) || {}).IdLoja;
    const d = merged().list.find(x => x.idLoja === idLoja && x.cat === 'Venda' && +x.num === n.Numero && x.id !== n.Id);
    if (d) {
      S.dupOutra = !!outra;
      $('#dupBox').innerHTML = `<div class="aviso warn" role="alert">O cupom nº ${n.Numero} já foi lançado em ${dtBR(d.hora)} (${money(d.valor)}, ${esc(formaCurta(d.forma))}). Confira o número.
        <button data-act="dupOk">É outro cupom com o mesmo número: salvar assim mesmo</button></div>`;
      return $('#dupBox').scrollIntoView({ block: 'center' });
    }
  }
  if (pedirIncl) {
    const novos = Object.assign({}, n), lj = lojaDoMes(data.slice(0, 7)); delete novos.Id;
    enqueue({ type: 'solic', solic: { id_solicitacao: uid(), LancamentoId: n.Id, Tipo: 'Inclusão', Novos: novos, Motivo: motivo, Loja: lj ? lj.NomeFantasia : '',
      Proposto: dtBR(n.HoraRegistro) + ' · ' + (venda ? 'Venda · ' + money(n.Valor) + ' · ' + formaCurta(n.FormaPagamento) : cat) } });
    toast('Pedido enviado ao master. O lançamento entra quando ele aprovar.');
    return back();
  }
  if (p.pedido) {
    const iguais = base.hora === n.HoraRegistro && ['tipo|Tipo', 'num|Numero', 'forma|FormaPagamento', 'valor|Valor', 'genero|Genero', 'faixa|FaixaEtaria', 'motivo|Motivo', 'obs|Observacao', 'origem|Origem'].every(k => { const [a, b] = k.split('|'); return String(base[a] == null ? '' : base[a]) === String(n[b]); });
    if (iguais) return toast('Nenhum campo foi alterado.');
    const novos = Object.assign({}, n); delete novos.Id;
    enqueue({ type: 'solic', solic: { id_solicitacao: uid(), LancamentoId: base.id, Tipo: 'Alteração', Novos: novos, Motivo: motivo, Loja: base.loja } });
    toast('Pedido enviado ao master.');
  } else {
    enqueue({ type: 'lanc', lanc: n });
    toast(base ? 'Alteração salva.' : venda ? 'Venda de ' + money(n.Valor) + ' lançada.' : cat + ' lançada.');
  }
  if (outra && !base) { S.stack[S.stack.length - 1] = { v: 'form', p: { cat } }; render(); window.scrollTo(0, 0); }
  else back();
}

/* ---------- Detalhe do lançamento ---------- */
const ficha = x => `<div class="box num" style="margin-top:14px">${x.map(([a, b]) => `<div class="row" style="min-height:46px;grid-template-columns:auto minmax(0,1fr)"><span class="muted">${a}</span><span style="text-align:right;font-weight:600;overflow-wrap:anywhere">${esc(b)}</span></div>`).join('')}</div>`;
VIEWS.lanc = p => {
  const l = merged().byId.get(p.id);
  if (!l) return naoAchei('Lançamento');
  const sp = solicPendente(l.id), x = [['Loja', l.loja], ['Data e hora', diaTx(l.data) + ', ' + l.hora.slice(11, 16)], ['Lançado por', l.auditor || '(não informado)']];
  if (l.cat === 'Venda') x.push(['Documento', l.tipo + (l.num ? ' nº ' + l.num : '')], ['Pagamento', l.forma || '—']);
  if (l.motivo) x.push(['Motivo', l.motivo]);
  if (l.genero || l.faixa) x.push(['Cliente', [l.genero, l.faixa].filter(Boolean).join(', ')]);
  if (l.origem === COLETA) x.push(['Origem', 'Informada pelo lojista']);
  x.push(['Observação', l.obs || '—']);
  if (isMaster() && l.recebido && Math.abs(new Date(l.recebido.replace(' ', 'T')) - new Date(l.hora.replace(' ', 'T'))) > 10 * 60e3) x.push(['Chegou à planilha', dtBR(l.recebido) + ' (sem internet ou por pedido)']);
  return casca({ t: l.cat, s: l.loja, c: `<div class="big num"><b>${l.cat === 'Venda' ? money(l.valor) : esc(l.motivo || l.cat)}</b>${l.cat === 'Venda' && l.tipo === SD ? '<p><span class="tag wa">sem documento</span></p>' : ''}</div>
    ${l._error ? `<div class="aviso bad" style="margin-top:12px">A planilha não aceitou: ${esc(l._error)}<button data-act="retry" data-qid="${l._qid}">Tentar de novo</button></div>` : l._pending ? '<div class="filtro">Guardado no aparelho, esperando envio.</div>' : ''}
    ${sp ? `<button class="conf" data-act="irPed" data-v="${esc(sp.id_solicitacao || '')}"><span><b>Há um pedido de ${esc(sp.Tipo.toLowerCase())} pendente</b><br><span class="muted">${esc(sp.Tipo === 'Exclusão' ? 'Apagar o lançamento' : sp.Proposto)}</span></span>${ICON.right}</button>` : ''}
    ${ficha(x)}
    ${l._pending || (sp && !isMaster()) ? '' : `<div class="g2" style="margin-top:16px"><button class="btn" data-act="${isMaster() ? 'editar' : 'pedirAlt'}" data-id="${esc(l.id)}">${isMaster() ? 'Editar' : 'Pedir alteração'}</button><button class="btn d" data-act="excluir" data-id="${esc(l.id)}">${isMaster() ? 'Excluir' : 'Pedir exclusão'}</button></div>`}
    ${isMaster() ? '' : '<p class="sub">Depois de salvo, só o master muda ou apaga. O pedido vai para ele aprovar.</p>'}` });
};
VIEWS.excluir = p => {
  const l = merged().byId.get(p.id), m = isMaster();
  if (!l) return naoAchei('Excluir');
  return casca({ form: true, t: m ? 'Excluir lançamento' : 'Pedir exclusão', s: l.loja, c: `<div class="box" style="margin-top:14px">${linha(esc(lancTitulo(l)), esc(dtBR(l.hora) + (l.auditor ? ' · ' + l.auditor : '')))}</div>
    ${m ? '<p class="sub">O lançamento será apagado da planilha. A exclusão fica no histórico, com os dados que ele tinha.</p>' : `<div class="campos">${cp('fMot', 'Motivo do pedido', '<textarea class="in" id="fMot" maxlength="500" placeholder="Ex.: lancei a mesma venda duas vezes"></textarea>')}</div>`}<div id="exErr"></div>`,
    pe: `<button class="btn" data-act="back">Cancelar</button><button class="btn ds" data-act="confExcluir" data-id="${esc(l.id)}">${m ? 'Excluir' : 'Enviar pedido'}</button>` });
};
async function confExcluir(id) {
  const l = merged().byId.get(id); if (!l) return back();
  if (!isMaster()) {
    const motivo = ($('#fMot').value || '').trim();
    if (!motivo) return fieldErr('fMot', 'Explique o motivo do pedido.');
    enqueue({ type: 'solic', solic: { id_solicitacao: uid(), LancamentoId: id, Tipo: 'Exclusão', Motivo: motivo, Loja: l.loja } });
    toast('Pedido enviado ao master.');
    return back();
  }
  const btn = $('[data-act="confExcluir"]'); btn.disabled = true;
  try {
    await api('excluirLancamento', { id });
    removerLanc(id); await persist();
    toast('Lançamento excluído.');
    S.stack.splice(S.stack.length - 2, 1);   // tira a tela de detalhe do lançamento apagado
    back();
  } catch (e) { alerta('#exErr', e.message); btn.disabled = false; }
}

/* ---------- Calendário ---------- */
VIEWS.cal = () => {
  if (!S.data) return casca({ t: 'Calendário', c: carregando() });
  const { mes, idLoja, ult, parcial } = estado(), hoje = today();
  ensureMes(mes);
  const ls = doMes(mes, idLoja), rm = resumo(ls), dias = {};
  ls.forEach(l => { const d = dias[l.data] || (dias[l.data] = { v: 0, sd: false }); if (l.cat === 'Venda') { d.v += +l.valor || 0; if (l.tipo === SD) d.sd = true; } });
  const dia = S.ui.dia.startsWith(mes) ? S.ui.dia : parcial ? hoje : Object.keys(dias).sort().pop() || mes + '-01';
  let g = '<span></span>'.repeat(dowDe(mes + '-01'));
  for (let k = 1; k <= daysIn(mes); k++) {
    const d = mes + '-' + pad(k), x = dias[d];
    g += `<button class="dia num ${x ? 'tem' : ''} ${d === hoje ? 'hoje' : ''} ${d === dia ? 'sel' : ''}" data-act="dia" data-v="${d}" ${k > ult ? 'disabled' : ''} aria-label="Dia ${k}${x ? ', ' + money(x.v) + (x.sd ? ', com venda sem documento' : '') : ', sem auditoria'}">${k}${x ? `<small>${kShort(x.v)}</small>` : ''}${x && x.sd ? '<i></i>' : ''}</button>`;
  }
  const ld = ls.filter(l => l.data === dia), r = resumo(ld), lm = lojaMesItem(mes), dc = declDia(dia, idLoja), js = jornAll().filter(j => j.Data === dia && (!j.IdLoja || j.IdLoja === idLoja));
  const lojista = lm && lm.IdLoja === idLoja ? `<button class="conf num" data-act="declForm" data-v="${dia}"><span><b>${dc ? dif(r.total, dc.valor)[1] : 'O lojista ainda não informou este dia'}</b><br><span class="muted">${dc ? 'Informado pelo lojista: ' + money(dc.valor) : 'Toque para informar o valor'}</span></span>${dc ? difTag(r.total, dc.valor) : ICON.right}</button>` : '';
  return casca({ t: 'Calendário', fixo: barraMes(), c: `${chipsLoja()}<div class="box cal"><div class="g">${'DSTQQSS'.split('').map(x => `<span>${x}</span>`).join('')}${g}</div><div class="leg"><span><i style="background:var(--soft)"></i>dia auditado</span><span><i style="background:#d98a1c;border-radius:50%;width:8px;height:8px;vertical-align:1px"></i>teve venda sem documento</span></div></div>
    <p class="sub num">No mês: <b style="color:var(--fg)">${money(rm.total)}</b> em ${pl(rm.n, 'venda')}.</p>
    ${ld.length ? `<div class="big"><span class="muted">${diaTx(dia)}</span><b class="num">${money(r.total)}</b><p class="num">${pl(r.n, 'venda')}${r.n ? ' · média de ' + money(r.total / r.n) : ''}</p></div>${lojista}
      <div class="nums num" style="margin-top:12px">${n1('Sem documento', money(r.sdV), pl(r.sdN, 'venda'))}${n1('Visitas', int(r.visitas))}${n1('Vendas perdidas', int(r.perdidas))}</div>
      <h2>Por horário e pagamento${r.n ? '<span>toque na hora para ver as vendas</span>' : ''}</h2>${matrizHtml(r.vendas, dia)}
      ${r.cfN ? `<p class="sub">${pl(r.cfN, 'cupom', 'cupons')} no dia. ${r.pulados ? `<b class="warn">${pl(r.pulados, 'número pulado', 'números pulados')}: ${r.pul.reduce((a, x) => a.concat(x.nums), []).join(', ')}.</b>` : 'Sequência sem saltos.'}</p>` : ''}`
      : `<p class="muted" style="margin-top:18px">Sem lançamentos em ${diaTx(dia).toLowerCase()}.</p>${dia <= hoje ? lojista : ''}`}
    ${js.length ? `<h2>Ponto dos auditores</h2><div class="box">${js.map(j => jornRow(j, j.Auditor)).join('')}</div>` : ''}
    ${ld.length ? `<button class="btn" style="margin-top:16px;width:100%" data-act="verLista" data-v="${dia}">Ver ${pl(ld.length, 'lançamento')} do dia</button>` : ''}` });
};

/* ---------- Lançamentos e pedidos ---------- */
const FILTROS = { todos: ['Todos', () => true], v: ['Vendas', l => l.cat === 'Venda'], sd: ['Sem documento', l => l.cat === 'Venda' && l.tipo === SD], col: ['Informadas pelo lojista', l => l.origem === COLETA], vi: ['Visitas', l => l.cat === 'Visita'], pe: ['Perdidas', l => l.cat === 'Venda perdida'], an: ['Anotações', l => l.cat === 'Anotação'] };
function pedidoHtml(s) {
  const P = s.Status === 'Pendente', ap = s._aprov, andando = ap && ap.estado !== 'erro', id = esc(s.id_solicitacao), k = 'ped' + s.id_solicitacao;
  const tg = ap ? (ap.estado === 'erro' ? ['bad', 'não gravou'] : ['na', ap.aprovar ? 'aprovando…' : 'recusando…']) : s._error ? ['bad', 'não aceito'] : s._pending ? ['na', 'na fila'] : P ? ['wa', 'pendente'] : s.Status === 'Aprovada' ? ['ok', 'aprovado'] : ['bad', 'recusado'];
  const lin = (a, b) => `<div class="row"><span><small>${a}</small>${b}</span></div>`;
  return abre(k, `<span>${esc(s.Tipo)} · ${esc(nome1(s.Solicitante))}<small>${esc(dtBR(s.DataPedido))} · ${esc(s.Motivo)}</small></span><span class="tag ${tg[0]}">${tg[1]}</span>`,
    `${s.Atual ? lin('Lançamento', esc(s.Atual)) : ''}${lin('Pedido', `<b>${s.Tipo === 'Exclusão' ? 'Apagar o lançamento' : esc(s.Proposto).replace(/; /g, '<br>')}</b>`)}${lin('Motivo', esc(s.Motivo))}
    ${P ? '' : lin('Resolvido por', esc(s.ResolvidoPor + ' em ' + dtBR(s.DataResolucao)))}${s.Resposta ? lin('Resposta do master', esc(s.Resposta)) : ''}
    ${s.LancamentoId && merged().byId.has(s.LancamentoId) ? linha('Abrir o lançamento', '', '', 'lanc', `data-v="${esc(s.LancamentoId)}"`) : ''}
    ${ap && ap.estado === 'erro' ? `<div class="corpo"><div class="aviso bad">Não gravou: ${esc(ap.erro)}. O pedido continua pendente.</div></div>` : ''}
    ${P && isMaster() && !andando && !s._pending ? `<div class="corpo"><input class="in" id="resp_${id}" data-resp="${id}" maxlength="300" placeholder="Resposta ao auditor (opcional)" aria-label="Resposta ao auditor" value="${esc(S.ui.resp[s.id_solicitacao] || '')}"><div class="g2"><button class="btn d" data-act="resolver" data-id="${id}" data-ok="0">Recusar</button><button class="btn p" data-act="resolver" data-id="${id}" data-ok="1">Aprovar</button></div></div>` : ''}`);
}
VIEWS.lista = () => {
  const n = pedPend(), tb = abas('laba', S.ui.listaAba, [['lanc', 'Lançamentos'], ['ped', 'Pedidos' + (n ? ` (${n})` : '')]]);
  if (!S.data) return casca({ t: 'Lançamentos', c: carregando() });
  if (S.ui.listaAba === 'ped') {
    const ss = solicAll().sort((a, b) => (a.DataPedido < b.DataPedido ? 1 : -1)), a = ss.filter(s => s.Status === 'Pendente'), b = ss.filter(s => s.Status !== 'Pendente');
    return casca({ t: 'Lançamentos', fixo: tb, c: `<h2>${isMaster() ? 'Esperando você' : 'Esperando o master'}</h2><div class="box">${a.map(pedidoHtml).join('') || vz('Nenhum pedido pendente.')}</div><h2>Resolvidos</h2><div class="box">${b.map(pedidoHtml).join('') || vz('Nenhum pedido resolvido.')}</div>` });
  }
  const { mes, ult } = estado(), dia = S.ui.listaDia.startsWith(mes) ? S.ui.listaDia : '', h = dia ? S.ui.listaHora : null;
  ensureMes(mes);
  const B = (dia ? doDia(dia) : doMes(mes)).filter(l => h == null || +l.hora.slice(11, 13) === h);
  return casca({ t: 'Lançamentos', fixo: tb + barraMes(`<label class="btn ${dia ? 'on' : ''}">${ICON.cal}${dia ? ddmm(dia) : 'Dia'}<input type="date" id="listaDia" aria-label="Filtrar um dia" min="${mes}-01" max="${mes}-${pad(ult)}" value="${dia}"></label>`),
    c: `${dia ? `<div class="filtro"><span>Mostrando só <b>${diaTx(dia).toLowerCase()}${h != null ? ', das ' + h + 'h' : ''}</b></span><button class="link" data-act="lTodos">Ver o mês</button></div>` : ''}
    <div class="chips">${Object.entries(FILTROS).map(([k, x]) => `<button class="chip num" data-act="lfiltro" data-v="${k}" aria-pressed="${S.ui.listaFiltro === k}">${x[0]} <b>${B.filter(x[1]).length}</b></button>`).join('')}</div>
    <input class="in" id="busca" type="search" placeholder="Buscar cupom, valor ou observação" aria-label="Buscar lançamento" value="${esc(S.ui.busca)}"><div id="lst">${listaHtml(B)}</div>` });
};
function listaHtml(B) {
  if (S.loadingMes === estado().mes) return carregando();
  // merged() já entrega do mais recente para o mais antigo
  const q = norm(S.ui.busca), ls = B.filter(FILTROS[S.ui.listaFiltro][1]).filter(l => !q || norm([l.num, l.obs, l.forma, l.auditor, l.motivo, l.valor !== '' ? dec(l.valor) : ''].join(' ')).includes(q));
  const lim = S.ui.listaLim || 60, por = new Map();
  ls.forEach(l => { const x = por.get(l.data) || { n: 0, v: 0, l: [] }; x.n++; if (l.cat === 'Venda') x.v += +l.valor || 0; por.set(l.data, x); });
  ls.slice(0, lim).forEach(l => por.get(l.data).l.push(l));
  return (Array.from(por.entries()).filter(([, x]) => x.l.length).map(([d, x]) => `<h2>${diaTx(d)}<span class="num">${x.n} · ${money(x.v)}</span></h2><div class="box">${x.l.map(lancRow).join('')}</div>`).join('') || `<div class="box" style="margin-top:12px">${vz('Nenhum lançamento aqui. Mude o filtro ou a busca.')}</div>`)
    + (ls.length > lim ? `<button class="btn" style="width:100%;margin-top:14px" data-act="lMais">Mostrar mais (${int(ls.length - lim)} restantes)</button>` : '');
}
function resolver(id, aprovar) {
  if (!online()) return toast('Sem internet. Aprovar e recusar precisam de conexão.');
  APROV.set(id, { aprovar, resposta: (S.ui.resp[id] || '').trim(), estado: 'fila', erro: '' });
  S.ui.ab['ped' + id] = false;
  S.ver++; render();
  toast(aprovar ? 'Aprovando… pode seguir para o próximo pedido.' : 'Recusando…');
  rodarAprovacoes();
}
let aprovRodando = false;
async function rodarAprovacoes() {
  if (aprovRodando) return;
  aprovRodando = true;
  try {
    for (;;) {
      const prox = Array.from(APROV.entries()).find(([, a]) => a.estado === 'fila');
      if (!prox) break;
      const [id, a] = prox;
      a.estado = 'gravando';
      try {
        const r = await api('resolverSolicitacao', { id, aprovar: a.aprovar, resposta: a.resposta });
        if (r.excluido) removerLanc(r.excluido);
        if (r.row) guardarLanc(rowsToLancs(r.cols, [r.row])[0]);
        if (r.jornada) guardarJorn(r.jornada);
        if (r.solicitacao) guardarSolic(r.solicitacao);
        APROV.delete(id); delete S.ui.resp[id];
        await persist();
        toast(a.aprovar ? 'Pedido aprovado.' : 'Pedido recusado.');
      } catch (e) {
        if (e.auth) { APROV.clear(); toast(e.message); logout(true); return; }
        if (/já foi (aprovado|recusado)/.test(e.message)) { APROV.delete(id); sync({ full: true, forcar: true }); }
        else { a.estado = 'erro'; a.erro = e.message; toast('Um pedido não foi gravado: ' + e.message); }
      }
      S.ver++;
      refresh();
    }
  } finally { aprovRodando = false; }
}

/* ---------- Perguntas da semana (auditor) ---------- */
let pergAtual = { sem: '', ps: [] };       // a lista que está na tela, mesmo que o master mude as perguntas nesse meio-tempo
VIEWS.perg = () => {
  const sem = quinta(today()), ps = perguntas(), R = rascunho(sem);
  pergAtual = { sem, ps };
  let i = 0;
  return casca({ form: true, t: 'Perguntas da semana', s: 'Quinta, ' + ddmm(sem) + ' · até quarta, ' + ddmm(maisDias(sem, 6)), c: `<p class="sub" style="margin-top:14px">Marque só o que você viu na loja nesta semana. O outro auditor não vê as suas respostas. Se precisar parar, o que você marcou fica guardado neste aparelho.</p>
    ${porGrupo(ps).map(([g, l]) => `<h2>${esc(g)}</h2><div class="box">${l.map(([, t]) => { const k = i++; return `<div class="pq cp" id="cp_q${k}"><b>${k + 1}. ${esc(t)}</b><div class="ops" role="group" aria-label="${esc(t)}">${RESPOSTAS.map(v => `<button type="button" data-act="resp" data-k="${k}" data-v="${v}" aria-pressed="${R[t] === v}">${v}</button>`).join('')}</div></div>`; }).join('')}</div>`).join('')}`,
    pe: `<button class="btn" data-act="back">Voltar</button><button class="btn p num" data-act="enviarResp" id="bResp">Enviar (${ps.filter(p => R[p[1]]).length} de ${ps.length})</button>` });
};
/* As perguntas são numeradas na ordem dos grupos, igual à tela */
const pergTela = () => porGrupo(pergAtual.ps).reduce((a, x) => a.concat(x[1]), []);
function marcarResp(d, bt) {
  const ps = pergTela(), R = Object.assign({}, rascunho(pergAtual.sem), { [ps[+d.k][1]]: d.v });
  S.rasc = { uid: S.user.id, semana: pergAtual.sem, R }; KV.set('rasc', S.rasc);
  $$('button', bt.parentNode).forEach(b => b.setAttribute('aria-pressed', b === bt));
  fieldErr('q' + d.k, '');
  $('#bResp').textContent = `Enviar (${ps.filter(p => R[p[1]]).length} de ${ps.length})`;
}
function enviarResp() {
  const { sem } = pergAtual, ps = pergTela(), R = rascunho(sem), C = conferidor();
  if (quinta(today()) !== sem) { toast('O prazo desta semana terminou. Já há perguntas novas.'); return back(); }
  ps.forEach((p, k) => C.er('q' + k, R[p[1]] ? '' : 'Falta responder.'));
  if (!C.ok) return;
  enqueue({ type: 'resp', resp: { Id: uid(), Semana: sem, Hora: today() + ' ' + nowHM() + ':00', R: ps.map(p => [p[0], p[1], R[p[1]]]) } });
  S.rasc = null; KV.set('rasc', null);
  toast('Respostas enviadas.'); back();
}
VIEWS.resp = p => {
  const x = respAll().find(y => y.Id === p.id);
  if (!x) return naoAchei('Respostas');
  let i = 0;
  return casca({ t: 'Respostas de ' + nome1(x.Auditor), s: 'Quinta, ' + ddmm(x.Semana), c: porGrupo(x.R).map(([g, l]) => `<h2>${esc(g)}</h2><div class="box">${l.map(r => `<div class="row"><span>${++i}. ${esc(r[1])}</span>${tagR(r[2])}</div>`).join('')}</div>`).join('') });
};

/* ---------- Pedido de correção do ponto (auditor) ---------- */
VIEWS.pedPonto = () => {
  const hoje = today(), lj = lojaDoMes(hoje.slice(0, 7));
  return casca({ form: true, t: 'Pedir correção do ponto', s: lj ? lj.NomeFantasia : '', c: `<div class="campos"><div class="filtro" style="margin:0">O ponto só muda depois que o master aprovar.</div>${op('pq', 'O que você esqueceu de marcar?', ['Entrada', 'Saída', 'Encerramento'], 'Saída')}
    <div class="g2">${cp('ppD', 'Dia', `<input class="in" type="date" id="ppD" value="${hoje}" max="${hoje}">`)}${cp('ppH', 'Horário', '<input class="in" type="time" id="ppH">')}</div>
    ${cp('ppV', 'Voltou às <span class="muted" style="font-weight:500">se voltou</span>', '<input class="in" type="time" id="ppV">', 'Deixe em branco se não voltou mais naquele dia.')}
    ${cp('ppM', 'Motivo do pedido', '<textarea class="in" id="ppM" maxlength="500" placeholder="Ex.: saí para o almoço e esqueci de marcar"></textarea>')}</div>`,
    pe: peSalvar('enviarPedPonto', '', 'Enviar pedido') });
};
function enviarPedPonto() {
  const C = conferidor(), q = grpVal('pq'), d = $('#ppD').value, h = $('#ppH').value, v = q === 'Saída' ? $('#ppV').value : '', mo = $('#ppM').value.trim(), agora = today() + ' ' + nowHM();
  C.er('ppD', !d ? 'Informe o dia.' : d > today() ? 'O dia não pode ser futuro.' : '');
  C.er('ppH', !h ? 'Informe o horário.' : d + ' ' + h > agora ? 'Esse horário ainda não chegou.' : '');
  C.er('ppV', !v ? '' : v <= h ? 'A volta precisa ser depois da saída.' : d + ' ' + v > agora ? 'Esse horário ainda não chegou.' : '');
  C.er('ppM', mo ? '' : 'Explique o motivo do pedido.');
  if (!C.ok) return;
  const lj = lojaDoMes(d.slice(0, 7));
  enqueue({ type: 'solic', solic: { id_solicitacao: uid(), LancamentoId: '', Tipo: 'Ponto', Loja: lj ? lj.NomeFantasia : '', Motivo: mo, Novos: { Data: d, Marca: q, Hora: h, Volta: v }, Proposto: dBR(d) + ' · ' + q + ' às ' + h + (v ? ', voltou às ' + v : '') } });
  toast('Pedido enviado ao master.'); back();
}

/* ============================ Painel (master) ============================ */
const horarioLoja = mes => { const x = lojaMesItem(mes) || {}; return [x.Abre || '10:00', x.Fecha || '22:00']; };
/* Quanto do horário da loja teve auditor dentro dela (por dia), a partir do ponto */
function cobertura(mes, js) {
  const [ab, fe] = horarioLoja(mes).map(hmMin), hoje = today(), agora = hmMin(nowHM());
  const porDia = new Map();
  js.forEach(j => {
    if (!j.Chegada) return;
    const ini = hmMin(j.Chegada), sd = j.Saidas || [];
    const marcas = [ini]; sd.forEach(s => { marcas.push(hmMin(s.Saida)); if (s.Volta) marcas.push(hmMin(s.Volta)); });
    // sem encerramento: hoje conta até agora; em dia passado, até a última marcação
    const fim = j.Encerramento ? hmMin(j.Encerramento) : j.Data === hoje ? Math.max(agora, ...marcas) : Math.max(...marcas);
    let segs = [[ini, fim]];
    sd.forEach(s => {
      const a = hmMin(s.Saida), b = s.Volta ? hmMin(s.Volta) : fim;
      segs = segs.flatMap(([x, y]) => (b <= x || a >= y ? [[x, y]] : [[x, Math.min(y, a)], [Math.max(x, b), y]].filter(([p, q]) => q > p)));
    });
    porDia.set(j.Data, (porDia.get(j.Data) || []).concat(segs));
  });
  const dias = [];
  for (const [dia, segs] of porDia) {
    const fimJ = dia === hoje ? Math.max(ab, Math.min(fe, agora)) : fe;
    const cl = segs.map(([x, y]) => [Math.max(x, ab), Math.min(y, fimJ)]).filter(([x, y]) => y > x).sort((a, b) => a[0] - b[0]);
    let cob = 0, ate = -1;
    cl.forEach(([x, y]) => { if (y <= ate) return; cob += y - Math.max(x, ate); ate = y; });
    dias.push({ dia, aberto: Math.max(0, fimJ - ab), coberto: cob });
  }
  dias.sort((a, b) => (a.dia < b.dia ? 1 : -1));
  const aberto = dias.reduce((s, x) => s + x.aberto, 0), coberto = dias.reduce((s, x) => s + x.coberto, 0);
  return { dias, aberto, coberto, descoberto: aberto - coberto };
}
/* Projeção do mês em andamento: o que já foi auditado + a média de cada dia da semana nos dias que faltam */
function projecao(mes, r) {
  const hoje = today();
  if (mes !== hoje.slice(0, 7) || !r.n) return null;
  const porDia = new Map();
  r.vendas.forEach(v => porDia.set(v.data, (porDia.get(v.data) || 0) + (+v.valor || 0)));
  const media = r.total / porDia.size, dow = {};
  for (const [d, v] of porDia) { const k = new Date(d + 'T12:00:00').getDay(); (dow[k] = dow[k] || []).push(v); }
  let resto = 0, faltam = 0;
  for (let d = +hoje.slice(8, 10) + 1; d <= daysIn(mes); d++) {
    const a = dow[new Date(mes + '-' + pad(d) + 'T12:00:00').getDay()];
    resto += a ? a.reduce((s, x) => s + x, 0) / a.length : media; faltam++;
  }
  return { media, dias: porDia.size, faltam, total: r.total + resto };
}
const somaPor = (vendas, f) => { const o = {}; vendas.forEach(l => { const k = f(l); o[k] = (o[k] || 0) + (+l.valor || 0); }); return o; };
const horaDe = l => +l.hora.slice(11, 13);
/* Semanas do mês (segunda a domingo) */
function semanasMes(mes, ult, porDia) {
  const out = [];
  for (let d = 1; d <= ult; d++) {
    const k = mes + '-' + pad(d);
    if (d === 1 || dowDe(k) === 1) out.push({ ini: k, fim: k, v: 0, n: 0 });
    const s = out[out.length - 1]; s.fim = k;
    if (k in porDia) { s.v += porDia[k]; s.n++; }
  }
  return out;
}
/* Venda vista em cada dia auditado (dia com lançamento, mesmo sem venda) */
const vendaDia = ls => { const o = {}; ls.forEach(l => { o[l.data] = (o[l.data] || 0) + (l.cat === 'Venda' ? +l.valor || 0 : 0); }); return o; };

const PAINEL = {
  vendas({ mes, idLoja, ls, r, parcial, ult, cd, cob }) {
    const pend = pedPend(), rec = (S.data.recusados || []).length, lm = lojaMesItem(mes);
    const av = `${!lm ? `<button class="conf" data-act="lojaMesForm" data-v="${mes}"><span><b>Nenhuma loja escolhida para ${mesNome(mes)}</b><br><span class="muted">Escolher a loja do mês</span></span>${ICON.right}</button>` : ''}
      ${pend || rec ? `<div class="box" style="margin-top:14px">${pend ? linha(pl(pend, 'pedido') + ' dos auditores', 'esperando você', '', 'irPed') : ''}${rec ? linha(pl(rec, 'envio não aceito', 'envios não aceitos'), 'esperando você', '', 'recusados') : ''}</div>` : ''}`;
    const fim = `<div class="g2" style="margin-top:8px"><button class="btn" data-act="excel" ${ls.length ? '' : 'disabled'}>${ICON.down}Baixar Excel</button><button class="btn" data-act="audits">Auditorias já feitas</button></div>`;
    if (!ls.length) return av + `<p class="muted" style="margin-top:18px">Nenhum lançamento em ${mesNome(mes)}.</p>` + fim;
    const pd = vendaDia(ls), dias = Object.keys(pd).length, md = r.total / dias, ph = somaPor(r.vendas, horaDe), pj = projecao(mes, r);
    const graf = { dia: () => barras(Array.from({ length: ult }, (_, i) => { const d = mes + '-' + pad(i + 1); return { v: pd[d] || 0, t: diaTx(d) + ': ' + (d in pd ? money(pd[d]) : 'sem auditoria') }; }), (x, i) => (i % 5 === 4 || !i ? i + 1 : '')),
      sem: () => barras(semanasMes(mes, ult, pd).map(s => ({ v: s.v, i: ddmm(s.ini), t: ddmm(s.ini) + ' a ' + ddmm(s.fim) + ': ' + money(s.v) + ' em ' + pl(s.n, 'dia') })), x => x.i),
      hora: () => barras(Object.keys(ph).sort((a, b) => a - b).map(k => ({ v: ph[k], k, t: k + 'h: ' + money(ph[k]) + ' em ' + pl(r.vendas.filter(l => horaDe(l) === +k).length, 'venda') })), x => x.k + 'h') };
    return av + `<div class="big"><span class="muted">Vendas vistas pela auditoria</span><b class="num">${money(r.total)}</b><p class="num">${pl(r.n, 'venda')} em ${pl(dias, 'dia auditado', 'dias auditados')}</p></div>
      ${pj ? `<div class="nums num" style="margin-top:12px">${n1('Projeção de ' + MESES[+mes.slice(5) - 1], mil(pj.total), 'se auditar todos os dias')}${n1('Já auditado', pct(r.total, pj.total), 'da projeção, faltam ' + mil(pj.total - r.total))}</div>` : ''}
      <button class="conf num" data-act="paba" data-v="lojista"><span><b>${cd.n ? money(cd.nd) + ' em vendas não declaradas' : 'Nenhuma venda informada pelo lojista'}</b><br><span class="muted">${cd.n ? `Em ${cd.ndn} dos ${pl(cd.n, 'dia')} em que o lojista informou` : 'Informe para comparar com a auditoria'}</span></span>${ICON.right}</button>
      <h2>Vendas no tempo</h2><div style="margin-bottom:8px">${seg('graf', S.ui.graf, [['dia', 'Por dia'], ['sem', 'Por semana'], ['hora', 'Por horário']])}</div>${graf[S.ui.graf]()}
      <h2>O mês em números</h2><div class="nums num">${n1('Sem documento', money(r.sdV), `<span style="display:inline" class="warn">${pct(r.sdV, r.total)} das vendas</span> · ver as ${int(r.sdN)}`, 'verSd')}${n1('Valor médio', r.n ? money(r.total / r.n) : '—', 'por venda')}${n1('Média por dia', mil(md), 'só dias auditados')}${n1('Loja coberta', pct(cob.coberto, cob.aberto), minToH(cob.descoberto) + ' sem auditor', 'paba', 'data-v="ponto"')}${n1('Cupons pulados', int(r.pulados), 'ver quais números', 'pulados')}${n1('Pelo lojista', money(r.colV), pl(r.colN, 'venda') + ' com o auditor fora')}</div>
      <h2>Forma de pagamento</h2>${hbs(Object.entries(somaPor(r.vendas, l => formaCurta(l.forma))).sort((a, b) => b[1] - a[1]), money, r.total)}
      <details class="mais" data-k="mais" ${S.ui.ab.mais ? 'open' : ''}><summary>Ver horário por forma de pagamento</summary><div>${matrizHtml(r.vendas)}</div></details>
      <button class="btn p" style="margin-top:16px;width:100%;min-height:50px" data-act="rel">Relatório do mês em PDF</button>` + fim;
  },
  lojista({ mes, parcial, cd }) {
    return `<div class="big"><span class="muted">Vendas não declaradas</span><b class="num ${cd.nd ? 'down' : ''}">${money(cd.nd)}</b><p class="num">${cd.n ? `Soma dos dias em que a auditoria viu mais do que a loja informou (${cd.ndn} de ${cd.n})` : 'O lojista ainda não informou nenhum dia'}</p></div>
      ${cd.n ? `<div class="nums num" style="margin-top:12px">${n1('Auditoria viu', money(cd.aud), `nos mesmos ${pl(cd.n, 'dia')}`)}${n1('Lojista informou', money(cd.dec), `nos mesmos ${pl(cd.n, 'dia')}`)}${n1('Diferença total', money(Math.abs(cd.aud - cd.dec)), cd.aud > cd.dec ? 'auditoria viu mais' : cd.aud < cd.dec ? 'lojista informou mais' : 'valores iguais')}</div>` : ''}
      <button class="btn p" style="margin-top:12px;width:100%" data-act="declForm" data-v="${parcial ? today() : mes + '-01'}">Informar a venda de um dia</button>
      <h2>Dia a dia<span>toque para informar ou corrigir</span></h2><div class="box">${cd.dias.map(x => linha(diaTx(x.dia), `auditoria ${money(x.aud)} · lojista ${x.dec != null ? money(x.dec) : 'não informou'}`, x.dec != null ? `<span class="${dif(x.aud, x.dec)[2]}">${dif(x.aud, x.dec)[3]}</span>` : '<span class="tag na">falta</span>', 'declForm', `data-v="${x.dia}"`)).join('') || vz('Nenhum dia auditado neste mês.')}</div>
      <p class="sub"><b class="down">Vermelho (+)</b>: a auditoria viu mais do que a loja informou. <b class="warn">Amarelo (−)</b>: a loja informou mais, o que é comum quando faltou auditor em parte do dia.</p>`;
  },
  ponto({ mes, idLoja, ls, parcial, ult, cob }) {
    const js = jornMes(mes, idLoja), pd = vendaDia(ls), ok = cob.dias.filter(x => x.coberto >= 30 && x.dia in pd), t = ok.reduce((s, x) => s + x.coberto, 0);
    const au = ok.reduce((s, x) => s + pd[x.dia], 0), est = ok.reduce((s, x) => s + pd[x.dia] * x.aberto / x.coberto, 0), hr = horarioLoja(mes), por = new Map();
    js.forEach(j => { if (!por.has(j.Auditor)) por.set(j.Auditor, []); por.get(j.Auditor).push(j); });
    return `<div class="big"><span class="muted">Tempo com auditor dentro da loja</span><b class="num">${pct(cob.coberto, cob.aberto)}</b><p class="num">${cob.aberto ? `${minToH(cob.coberto)} de ${minToH(cob.aberto)}, em ${pl(cob.dias.length, 'dia')}` : 'Nenhum ponto marcado neste mês'}</p></div>
      ${cob.aberto ? `<div class="nums num" style="margin-top:12px">${n1('Sem auditor', minToH(cob.descoberto), 'com a loja aberta')}${t ? n1('Vendas por hora', money(au / (t / 60)), 'com auditor na loja') + n1('Se cobrisse tudo', mil(est), 'estimativa no mesmo ritmo') : ''}</div>
      <h2>Cobertura por dia</h2>${barras(cob.dias.slice().reverse().map(x => ({ v: x.aberto ? x.coberto / x.aberto : 0, d: +x.dia.slice(8), t: `${diaTx(x.dia)}: ${pct(x.coberto, x.aberto)}, ${minToH(x.aberto - x.coberto)} sem auditor` })), (x, i) => (i % 4 === 0 ? x.d : ''))}
      <h2>Auditores<span>toque para ver os dias</span></h2><div class="box">${Array.from(por.entries()).map(([a, l]) => abre('po' + a, `<span>${esc(a)}<small>${pl(l.length, 'dia')} com ponto</small></span><b>${minToH(l.reduce((s, j) => s + (jornTrab(j) || 0), 0))}</b>`, l.map(j => jornRow(j, diaTx(j.Data))).join(''))).join('')}</div>` : ''}
      <div class="g2" style="margin-top:16px"><button class="btn" data-act="jornForm" data-dia="${mes}-${pad(ult)}">Lançar ponto</button><button class="btn" data-act="lojaMesForm" data-v="${mes}">Horário da loja</button></div><p class="sub">Loja aberta das ${hr[0]} às ${hr[1]}. O tempo entre uma saída e a entrada seguinte conta como sem auditor.</p>`;
  },
  operacao({ mes, idLoja }) {
    const o = oper(mes, idLoja), hoje = quinta(today()), todas = respAll().map(x => x.Semana).sort()[0] || hoje, sem = [];
    for (let d = 1; d <= daysIn(mes); d++) { const k = mes + '-' + pad(d); if (dowDe(k) === 4 && k <= hoje && (k >= todas || k === hoje)) sem.unshift(k); }
    // quem devia responder: os auditores ativos, mais quem respondeu e já saiu
    const auds = new Map(((S.data.auditores) || []).filter(a => a.perfil !== 'Master').map(a => [a.id, a.nome])); o.auds.forEach(([id, n]) => auds.set(id, n));
    const quem = sem.map(k => Array.from(auds.entries()).map(([id, n]) => {
      const x = o.rs.find(y => y.Semana === k && y.IdAuditor === id);
      return linha(esc(n), 'Quinta, ' + ddmm(k), x ? `<span class="num">${x.R.filter(r => r[2] === 'Não').length} "Não"</span>` : `<span class="tag ${k === hoje ? 'wa' : 'bad'}">${k === hoje ? 'até ' + ddmm(maisDias(k, 6)) : 'não respondeu'}</span>`, x ? 'verResp' : '', x ? `data-v="${esc(x.Id)}"` : '');
    }).join('')).join('');
    return `<div class="big"><span class="muted">Índice da operação</span><b class="num">${indice(o.s, o.n)}</b><p class="num"><span class="up">${pl(o.s, 'positiva')}</span> e <span class="down">${pl(o.n, 'negativa')}</span>, em ${pl(o.rs.length, 'questionário')}</p></div><p class="sub">Vai de −100 (tudo "Não") a +100 (tudo "Sim"). É a porcentagem de positivas menos a de negativas.</p>
      ${o.g.length ? `<div class="nums num" style="margin-top:12px">${o.g.map(g => n1(esc(g.t), indice(g.s, g.n), `${pl(g.s, 'positiva')}, ${pl(g.n, 'negativa')}`)).join('')}</div>
      <h2>Precisa de atenção<span>toque para ver quem marcou "Não"</span></h2><div class="box">${o.q.filter(x => x.n).sort((a, b) => b.n - a.n).map(x => abre('op' + x.q, `<span>${esc(x.q)}</span>${simNao(x.s, x.n)}`, x.obs.map(b => `<div class="row"><span>${esc(b.aud)}<small>Quinta, ${ddmm(b.dia)}</small></span>${tagR('Não')}</div>`).join(''))).join('') || vz('Nenhuma resposta "Não" neste mês.')}</div>` : ''}
      <h2>Quem respondeu<span>toda quinta-feira</span></h2><div class="box">${quem || vz('Sem perguntas neste mês.')}</div>
      ${o.g.length ? `<h2>Todas as perguntas</h2><div class="box">${o.g.map(g => abre('pg' + g.t, `<span>${esc(g.t)}<small>${pl(g.q.length, 'pergunta')}</small></span><b class="num">${indice(g.s, g.n)}</b>`, g.q.map(x => `<div class="row"><span>${esc(x.q)}</span>${simNao(x.s, x.n)}</div>`).join(''))).join('')}</div>` : ''}
      <button class="btn" style="margin-top:16px;width:100%" data-act="pergLista">Mudar as perguntas</button>`;
  },
  clientes({ ls, r }) {
    const t = r.n + r.visitas + r.perdidas, por = (k, l = ls) => contar(l, k), g = por('genero'), f = por('faixa').sort((a, b) => (a[0] < b[0] ? -1 : 1)), s = a => a.reduce((x, y) => x + y[1], 0);
    return `<div class="big"><span class="muted">Clientes que compraram</span><b class="num">${pct(r.n, t)}</b><p class="num">${int(r.n)} de ${pl(t, 'atendimento')}</p></div>
      <div class="nums num" style="margin-top:12px">${n1('Visitas', int(r.visitas), 'entraram e não compraram')}${n1('Vendas perdidas', int(r.perdidas), 'queriam e não levaram')}</div>
      <h2>Por que não levaram</h2>${hbs(por('motivo'), int, r.perdidas)}<h2>Gênero</h2>${hbs(g, int, s(g))}<h2>Faixa etária</h2>${hbs(f, int, s(f))}
      <h2>Lançamentos por auditor</h2>${hbs(contar(ls.map(l => ({ a: l.auditor || '(não informado)' })), 'a'), int, ls.length)}`;
  }
};
VIEWS.painel = () => {
  if (!S.data) return casca({ t: 'Painel', c: carregando() });
  const e = estado(), k = S.ui.pAba;
  ensureMes(e.mes);
  const ls = doMes(e.mes, e.idLoja), x = Object.assign(e, { ls, r: resumo(ls), cd: compDias(e.mes, e.idLoja, ls), cob: cobertura(e.mes, jornMes(e.mes, e.idLoja)) });
  return casca({ t: 'Painel', fixo: abas('paba', k, [['vendas', 'Vendas'], ['lojista', 'Lojista'], ['ponto', 'Ponto'], ['operacao', 'Operação'], ['clientes', 'Clientes']]) + barraMes(), c: chipsLoja() + (S.loadingMes === e.mes ? carregando() : PAINEL[k](x)) });
};
/* Auditado × informado pelo lojista em cada dia do mês. nd: soma dos dias em que a auditoria viu mais (vendas não declaradas) */
function compDias(mes, idLoja, lst) {
  const m = new Map(), r2 = v => Math.round(v * 100) / 100;
  lst.forEach(l => { const x = m.get(l.data) || { dia: l.data, aud: 0, dec: null }; if (l.cat === 'Venda') x.aud += +l.valor || 0; m.set(l.data, x); });
  for (const [dia, d] of declMap()) if (dia.startsWith(mes) && d.idLoja === idLoja) { const x = m.get(dia) || { dia, aud: 0, dec: null }; x.dec = d.valor; m.set(dia, x); }
  const dias = Array.from(m.values()).sort((a, b) => (a.dia < b.dia ? 1 : -1));
  dias.forEach(x => { x.aud = r2(x.aud); });
  const com = dias.filter(x => x.dec != null), nd = com.filter(x => x.aud > x.dec);
  return { dias, n: com.length, aud: r2(com.reduce((s, x) => s + x.aud, 0)), dec: r2(com.reduce((s, x) => s + x.dec, 0)), nd: r2(nd.reduce((s, x) => s + x.aud - x.dec, 0)), ndn: nd.length };
}
const jornMes = (mes, idLoja) => jornAll().filter(j => j.Data.startsWith(mes) && (!idLoja || !j.IdLoja || j.IdLoja === idLoja)).sort((a, b) => (a.Data < b.Data ? 1 : a.Data > b.Data ? -1 : a.Auditor.localeCompare(b.Auditor)));

/* ---------- Venda informada pelo lojista (formulário) ---------- */
VIEWS.declForm = p => {
  const hoje = today(), dia = p.dia && p.dia <= hoje ? p.dia : hoje, mes = dia.slice(0, 7), loja = lojaDoMes(mes);
  ensureMes(mes);
  const dc = loja ? declDia(dia, loja.IdLoja) : null, r = resumo(loja ? doDia(dia, loja.IdLoja) : []), tr = !loja || (!!dc && !isMaster());
  return casca({ form: true, t: 'Venda do lojista', s: loja ? loja.NomeFantasia : '', c: `<div class="campos">${cp('dData', 'Dia', `<input class="in" type="date" id="dData" value="${dia}" max="${hoje}">`)}
    ${loja ? cp('dValor', 'Total informado pelo lojista', `<input class="in din num" id="dValor" inputmode="numeric" autocomplete="off" placeholder="R$ 0,00" value="${dc ? money(dc.valor) : ''}" ${tr ? 'disabled' : ''}>`, tr ? `Informado por ${esc(dc.por || 'outro usuário')}. Depois de informado, só o master corrige.` : dc ? `Informado por ${esc(dc.por || '')}. Apague o valor para remover.` : 'O valor que a loja declarou ter vendido no dia inteiro.') : `<div class="aviso warn">Não há loja auditada em ${mesNome(mes)}.</div>`}</div>
    ${loja ? `<div class="conf num" style="margin-top:18px"><span><b>Auditoria viu ${money(r.total)}</b><br><span class="muted">${pl(r.n, 'venda')} em ${diaTx(dia).toLowerCase()}</span></span>${dc ? difTag(r.total, dc.valor) : ''}</div>` : ''}`,
    pe: tr ? '<button class="btn" data-act="back" style="grid-column:1/-1">Voltar</button>' : peSalvar('saveDecl', `data-dia="${dia}"`) });
};

/* ---------- Ponto: lançar ou corrigir (master) ----------
   Mostra pares entrada/saída. A última saída é o encerramento do dia. */
const parLinha = (e, s, mot = '') => `<div class="g2 par" data-mot="${esc(mot)}"><input class="in" type="time" aria-label="Entrou" value="${esc(e || '')}"><input class="in" type="time" aria-label="Saiu" value="${esc(s || '')}"></div>`;
VIEWS.jornForm = p => {
  const hoje = today(), j = p.aud ? jornAll().find(x => x.Data === p.dia && x.IdAuditor === p.aud) || {} : {}, ps = [];
  const auds = ((S.data && S.data.auditores) || []).slice().sort((a, b) => a.nome.localeCompare(b.nome));
  let e = j.Chegada || '';
  if (j.Chegada) { saidasDia(j).forEach(s => { ps.push([e, s.Saida, s.Motivo]); e = s.Volta || ''; }); if (e || j.Encerramento) ps.push([e, j.Encerramento]); }
  ps.push(['', '']);
  const ab = j.Chegada && !j.Encerramento ? (jornAberta(j) || {}).Saida || '' : '';
  return casca({ form: true, t: p.aud ? 'Corrigir ponto' : 'Lançar ponto', s: p.aud ? (j.Auditor || '') + ' · ' + diaTx(p.dia) : '', c: `<div class="campos">
    ${p.aud ? '' : `<div class="g2">${cp('jAud', 'Auditor', `<select class="in" id="jAud"><option value="">Escolha…</option>${auds.map(a => `<option value="${esc(a.id)}">${esc(a.nome)}</option>`).join('')}</select>`)}${cp('jData', 'Dia', `<input class="in" type="date" id="jData" value="${p.dia || hoje}" max="${hoje}">`)}</div><div class="filtro" style="margin:0">Se a pessoa já tem ponto nesse dia, os horários abaixo substituem os marcados.</div>`}
    <div class="cp" id="cp_jPares"><b>Entradas e saídas</b><div id="jPares" data-aberta="${ab}">${ps.map(x => parLinha(x[0], x[1], x[2])).join('')}</div><button type="button" class="link" style="justify-self:start" data-act="addPar">Adicionar outra entrada</button>
    <small>À esquerda a entrada, à direita a saída. A última saída é o encerramento do dia. Para apagar, limpe as duas horas. A correção fica no histórico.</small></div><div id="jErr"></div></div>`,
    pe: peSalvar('saveJorn', `data-dia="${p.aud ? p.dia : ''}" data-aud="${esc(p.aud || '')}"`) });
};
/* Pares da tela -> { Chegada, Encerramento, Saidas }. Devolve um texto se faltar alguma hora. */
function lerPares() {
  const ls = $$('#jPares .par').map(l => { const [a, b] = $$('input', l); return { e: a.value, s: b.value, m: l.dataset.mot }; }).filter(x => x.e || x.s), n = ls.length;
  const o = { Chegada: '', Encerramento: '', Saidas: [] };
  for (let i = 0; i < n; i++) {
    if (!ls[i].e) return 'Falta a entrada antes da saída das ' + ls[i].s + '.';
    if (!ls[i].s && i < n - 1) return 'Falta a saída depois da entrada das ' + ls[i].e + '.';
    if (!i) o.Chegada = ls[i].e;
    if (i < n - 1) o.Saidas.push({ Motivo: ls[i].m, Saida: ls[i].s, Volta: ls[i + 1].e });
    // a pessoa está fora da loja e o dia não foi encerrado: a saída continua em aberto
    else if (ls[i].s && ls[i].s === $('#jPares').dataset.aberta) o.Saidas.push({ Motivo: ls[i].m, Saida: ls[i].s, Volta: '' });
    else o.Encerramento = ls[i].s;
  }
  return o;
}

/* ---------- Cupons pulados e auditorias já feitas ---------- */
VIEWS.pulados = () => {
  const { mes, idLoja, loja } = estado(), r = resumo(doMes(mes, idLoja)), ds = Array.from(new Set(r.pul.map(x => x.data))).reverse();
  return casca({ t: 'Cupons pulados', s: maiusc(mesNome(mes)) + (loja ? ' · ' + loja.NomeFantasia : ''), c: `<div class="big num"><b>${pl(r.pulados, 'número')}</b><p>sem lançamento, na sequência de ${pl(r.cfN, 'cupom', 'cupons')}</p></div><p class="sub">Pode ser venda feita com o auditor fora, cupom cancelado ou número digitado errado. Vale conferir com a loja.</p>
    ${ds.map(d => `<h2>${diaTx(d)}</h2><div class="box">${r.pul.filter(x => x.data === d).map(x => linha('CF nº ' + x.nums.join(', '), `entre a venda das ${x.de} e a das ${x.ate}`, ' ')).join('')}</div>`).join('')}` });
};
const AUD_MED = { dia: ['Venda por dia', money], med: ['Valor médio', money], conv: ['Compraram', v => pct(v, 1)], sd: ['Sem doc.', v => pct(v, 1)] };
async function carregarAuds() {
  try { S.auds = (await api('auditorias')).auditorias; S.audsErr = ''; } catch (e) { S.audsErr = e.message; }
  if (cur().v === 'audits') render();
}
VIEWS.audits = () => {
  const k = S.ui.am;
  let c = carregando();
  if (S.audsErr) c = `<div class="aviso bad" style="margin-top:14px">${esc(S.audsErr)}</div>`;
  else if (S.auds) {
    const a = S.auds.map(x => ({ mes: x.Mes, loja: (lojaById(x.IdLoja) || {}).NomeFantasia || x.Loja, dia: x.total / x.dias, med: x.n ? x.total / x.n : 0, conv: x.n / (x.n + x.visitas + x.perdidas || 1), sd: x.total ? x.sdV / x.total : 0 })).sort((x, y) => y[k] - x[k]), mx = Math.max(...a.map(x => x[k]), 1e-9);
    c = `<div style="margin:14px 0 10px">${seg('am', k, Object.entries(AUD_MED).map(([i, x]) => [i, x[0]]))}</div><div class="box num">${a.map(x => { const at = x.mes === today().slice(0, 7); return `<div class="hb"><div><span>${esc(x.loja)}${at ? ' <span class="tag az">mês atual</span>' : ''}</span><span>${AUD_MED[k][1](x[k])}</span></div><small class="muted">${maiusc(MESES[+x.mes.slice(5) - 1].slice(0, 3))}/${x.mes.slice(0, 4)}</small><i style="width:${x[k] / mx * 100}%;${at ? '' : 'opacity:.5'}"></i></div>`; }).join('') || vz('Nenhuma auditoria lançada.')}</div><p class="sub">Da maior para a menor. As lojas são de ramos diferentes: compare com as parecidas.</p>`;
  }
  return casca({ t: 'Auditorias já feitas', s: 'Uma loja por mês', c });
};

/* ============================ Relatório do mês (PDF pelo "Imprimir" do aparelho) ============================
   Duas versões: a interna, completa, e a do lojista, sem vendas não declaradas, sem documento, cupons pulados e nomes de auditores. */
const SEM = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'], GRA = '#2b303b', AMA = '#ffc72e';
async function carregarRel(mes, idLoja) {
  const k = mes + '|' + idLoja;
  if (S.rel[k] || servAntigo() || !idLoja) return;
  S.rel[k] = { carregando: true };
  try { S.rel[k] = await api('dadosRelatorio', { mes, idLoja }); } catch (e) { S.rel[k] = { aviso: e.message, falhou: true }; }
  if (['rel', 'fatos'].includes(cur().v)) render();
}
/* Tudo o que o relatório usa, num lugar só */
function relDados(mes, idLoja) {
  const lm0 = lojaMesItem(mes), lm = lm0 && lm0.IdLoja === idLoja ? lm0 : {}, V = S.rel[mes + '|' + idLoja] || {}, cad = V.cadastro || {}, l = lojaById(idLoja) || { NomeFantasia: '' };
  const ls = doMes(mes, idLoja), r = resumo(ls), pd = vendaDia(ls), dias = Object.keys(pd).sort();
  const loja = { nome: l.NomeFantasia, seg: l.Segmento || cad.Segmento || '', luc: l.LUC || cad.LUC || '', m2: +l.Area || +cad.Area || 0 };
  // ano anterior: declarada contra declarada, só nos dias em que há valor nos dois anos
  const ano = { n: 0, a: 0, b: 0, wa: SEM.map(() => [0, 0]), wb: SEM.map(() => [0, 0]), y: +mes.slice(0, 4), manual: false }, cd = compDias(mes, idLoja, ls);
  cd.dias.forEach(x => {
    const d0 = (ano.y - 1) + x.dia.slice(4), v = (V.anterior || {})[d0];
    if (!(x.dec > 0) || !(v > 0)) return;
    const p = ano.wa[dowDe(x.dia)], q = ano.wb[dowDe(d0)];
    ano.n++; ano.a += x.dec; ano.b += v; p[0] += x.dec; p[1]++; q[0] += v; q[1]++;
  });
  if (!ano.n && +lm.AnoAnterior > 0 && cd.dec > 0) { ano.manual = true; ano.n = cd.n; ano.a = cd.dec; ano.b = +lm.AnoAnterior; }
  const sem = SEM.map(() => ({ v: 0, q: 0, ds: 0 }));
  dias.forEach(d => { sem[dowDe(d)].ds++; });
  r.vendas.forEach(v => { const x = sem[dowDe(v.data)]; x.v += +v.valor || 0; x.q++; });
  const fluxo = V.fluxo || {}, fd = dias.reduce((s, d) => s + (fluxo[d] || 0), 0);
  return { mes, lm, V, loja, ls, r, pd, dias, cd, ano, o: oper(mes, idLoja), cob: cobertura(mes, jornMes(mes, idLoja)), atend: r.n + r.visitas + r.perdidas,
    sem: sem.map(x => ({ v: x.v, md: x.ds ? x.v / x.ds : 0, tk: x.q ? x.v / x.q : 0 })), fluxo, fluxoTot: fd || +lm.Fluxo || 0 };
}
/* Frases prontas com os números. As de uso interno só saem na versão interna */
function frases(D, int_) {
  const { r, o, ano, cd, sem } = D, out = [];
  if (!r.n) return ['Nenhuma venda lançada neste mês.'];
  const mo = contar(D.ls, 'motivo')[0], bw = sem.indexOf(sem.reduce((a, b) => (b.md > a.md ? b : a))), ph = Object.entries(somaPor(r.vendas, horaDe)).sort((a, b) => b[1] - a[1])[0], dy = ano.a - ano.b;
  const pior = o.q.filter(x => x.n).sort((a, b) => b.n / (b.s + b.n) - a.n / (a.s + a.n) || b.n - a.n)[0];
  out.push(`A auditoria registrou ${money(r.total)} em ${pl(r.n, 'venda')}, com valor médio de ${money(r.total / r.n)}.`);
  out.push(`De cada 100 clientes atendidos, ${Math.round(r.n / D.atend * 100)} compraram.${mo ? ` O principal motivo de venda perdida foi "${esc(mo[0])}", com ${pl(mo[1], 'caso')}.` : ''}`);
  out.push(`O melhor dia da semana foi ${DOW[bw]}, com média de ${money(sem[bw].md)}. O horário mais forte foi o das ${ph[0]}h.`);
  if (ano.n) out.push(`A venda declarada pela loja ficou ${pct(Math.abs(dy), ano.b)} ${dy < 0 ? 'abaixo' : 'acima'} do ano anterior${ano.manual ? '' : `, nos mesmos ${pl(ano.n, 'dia')}`}.`);
  if (o.s + o.n) out.push(`Nas perguntas sobre a operação, foram ${pl(o.s, 'resposta positiva', 'respostas positivas')} e ${pl(o.n, 'negativa')} (índice ${indice(o.s, o.n)}).${pior ? ` A que teve mais negativas: "${esc(pior.q)}"` : ''}`);
  if (int_ && cd.ndn) out.push(`Em ${pl(cd.ndn, 'dia')} a auditoria viu mais do que a loja declarou, somando ${money(cd.nd)} não declarados.`);
  if (int_ && r.sdN) out.push(`${pl(r.sdN, 'venda')} sem documento, no total de ${money(r.sdV)}.`);
  return out;
}
const rg = (lb, se, f, h = 14) => { const mx = Math.max(...se.reduce((a, s) => a.concat(s[1]), []), 1e-9); return `<div class="rb" style="height:${h}em">${lb.map((l, i) => `<div><span>${se.map(s => `<i style="height:${s[1][i] / mx * 100}%;background:${s[0]}"><b>${f(s[1][i])}</b></i>`).join('')}</span><small>${l}</small></div>`).join('')}</div>`; };
const rh = (a, t) => { const mx = Math.max(...a.map(x => x[1]), 1); return a.slice(0, 7).map(([n, v]) => `<div class="rh"><span>${esc(n)}</span><em><i style="width:${v / mx * 100}%"></i></em><b>${int(v)}${t ? ` <small>${Math.round(v / t * 100)}%</small>` : ''}</b></div>`).join('') || '<p>Nenhum caso no período.</p>'; };
const rt = (h, l, p) => `<table><thead><tr>${h.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${l.map(r => `<tr>${r.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody>${p ? `<tfoot><tr>${p.map(x => `<td>${x}</td>`).join('')}</tr></tfoot>` : ''}</table>`;
const kp = l => `<div class="kp ${l.length === 4 ? 'k2' : l.length === 3 ? 'k3' : ''}">${l.map(([t, b, s]) => `<div><small>${t}</small><b>${b}</b>${s ? `<small>${s}</small>` : ''}</div>`).join('')}</div>`;
const formaGrupo = f => (ehOnline(f) ? 2 : /pix|dinheiro|d[eé]bito/i.test(f) ? 0 : /cr[eé]dito/i.test(f) ? 1 : 3);

function relPaginas(D, int_) {
  const { mes, loja, r, pd, dias, cd, ano, o, cob, atend, sem, fluxo } = D, m2 = loja.m2, P = [], mesTx = mesNome(mes), T0 = ' style="margin-top:0"';
  const hoje = today(), ult = mes === hoje.slice(0, 7) ? +hoje.slice(8) : daysIn(mes), per = ult < daysIn(mes) ? `1 a ${ult} de ${mesTx} (parcial)` : maiusc(mesTx);
  const add = (t, h) => P.push([t, h]);

  add('Síntese de desempenho', `<div class="r2" style="grid-template-columns:1.05fr 1fr"><div class="cap"><h3>${esc(loja.nome)}</h3>${loja.seg ? `<p>Segmento: <b>${esc(loja.seg)}</b></p>` : ''}${loja.luc ? `<p>LUC: <b>${esc(loja.luc)}</b></p>` : ''}${m2 ? `<p>Área: <b>${dec(m2)} m²</b></p>` : ''}<p>Período auditado: <b>${per}</b></p></div>
    ${kp([['Vendas vistas pela auditoria', money(r.total), pl(r.n, 'venda')], ['Valor médio', r.n ? money(r.total / r.n) : '—', 'por venda'], ['Venda média por dia', money(r.total / dias.length), pl(dias.length, 'dia auditado', 'dias auditados')], m2 ? ['Venda por m²', money(r.total / m2), 'no período'] : ['Vendas perdidas', int(r.perdidas), 'no período'], ['Clientes que compraram', pct(r.n, atend), `${int(r.n)} de ${int(atend)} atendidos`], ['Índice da operação', indice(o.s, o.n), `${pl(o.s, 'positiva')} e ${pl(o.n, 'negativa')}`]])}</div>`);

  if (!int_) add('Sobre a AUDITEC', '<div class="ins"><p><b>AUDITEC: Gestão, Performance e Auditoria em Shopping Centers</b><br>Onde o compliance encontra a inteligência estratégica.</p><p>Com 40 anos de trajetória, a <b>AUDITEC</b> é protagonista na participação da administração e consultoria de centros comerciais. Sob a liderança de <b>Aureliano Pereira Carneiro</b>, a consultoria é referência em estruturação de equipes, indicadores de performance e tecnologias de auditagem, expertise aplicada em projetos como o <b>Teresópolis Shopping</b>.</p><p>Priorizamos o respeito e o equilíbrio na relação entre administração e lojistas, fundamental para o sucesso do empreendimento.</p></div>');

  const fatos = String(D.lm.Fatos || '').split('\n').filter(x => x.trim());
  // a letra diminui até o texto caber na página (cabem umas 19 linhas de 52 letras)
  let fz = 1; while (fz > .4 && fatos.reduce((s, x) => s + Math.ceil(x.length * fz / 52) + .5, 0) * fz > 19) fz -= .05;
  add('Fatos relevantes', `<div class="r2"><div><h4>Observações da auditoria</h4><ul style="font-size:${fz.toFixed(2)}em">${fatos.map(x => `<li>${esc(x)}</li>`).join('') || '<li>Sem observações neste mês.</li>'}</ul></div><div><h4>O que os números mostram</h4><ul>${frases(D, int_).map(x => `<li>${x}</li>`).join('')}</ul></div></div>`);

  if (o.g.length) {
    // interna: uma coluna por auditor (até 4) e o total; lojista: só o total
    const as = int_ && o.auds.length <= 4 ? o.auds : [], un = x => (x && x[0] + x[1] ? `<span><span class="si">${x[0]}</span> / <span class="${x[1] ? 'no' : 'ze'}">${x[1]}</span></span>` : '<span>—</span>');
    const col = `style="grid-template-columns:1fr repeat(${int_ ? as.length + 1 : 2},3.5em)"`, cab = int_ ? as.map(a => `<span>${esc(nome1(a[1]))}</span>`).join('') + '<span>Total</span>' : '<span>Sim</span><span>Não</span>';
    const gr = o.g.map(g => `<div class="qg"><div ${col}><b>${esc(g.t)}: ${indice(g.s, g.n)}</b>${cab}</div>${g.q.map(x => `<div ${col}><span>${esc(x.q)}</span>${int_ ? as.map(a => un(x.por[a[0]])).join('') + un([x.s, x.n]) : x.s + x.n ? `<span class="si">${x.s}</span><span class="${x.n ? 'no' : 'ze'}">${x.n}</span>` : '<span>—</span><span>—</span>'}</div>`).join('')}</div>`);
    // divide os grupos em duas colunas de altura parecida; lista grande encolhe para caber na página
    const alt = g => g.q.length + 2, tot = o.g.reduce((s, g) => s + alt(g), 0); let ac = 0;
    const esq = [], dir = []; o.g.forEach((g, i) => { (ac < tot / 2 ? esq : dir).push(gr[i]); ac += alt(g); });
    const maior = Math.max(...[esq, dir].map(l => l.reduce((s, h) => s + alt(o.g[gr.indexOf(h)]), 0) + (l === dir ? 5 : 0)));
    add('Aspectos operacionais', `<div class="r2"${maior > 19 ? ` style="font-size:${(19 / maior).toFixed(2)}em"` : ''}><div>${esq.join('')}</div><div>${dir.join('')}${kp([['Positivas', o.s], ['Negativas', o.n], ['Índice', indice(o.s, o.n)]])}<p class="nt">${int_ ? 'Cada coluna mostra quantas vezes a resposta foi Sim / Não. ' : 'Os números são quantas vezes cada resposta foi marcada no mês. '}O índice vai de −100 (tudo "Não") a +100 (tudo "Sim"): é a porcentagem de positivas menos a de negativas. "—" é não se aplica ou sem resposta.</p></div></div>`);
  }

  const gen = contar(D.ls, 'genero'), fx = contar(D.ls, 'faixa').sort((a, b) => (a[0] < b[0] ? -1 : 1)), st = a => a.reduce((s, x) => s + x[1], 0);
  add('Clientes e vendas perdidas', `<div class="r2"><div>${kp([['Público atendido', int(atend)], ['Compraram', int(r.n), pct(r.n, atend)], ['Só visitaram', int(r.visitas), pct(r.visitas, atend)], ['Vendas perdidas', int(r.perdidas), pct(r.perdidas, atend)]])}<h4>Por que não levaram</h4>${rh(contar(D.ls, 'motivo'), r.perdidas)}</div><div><h4${T0}>Gênero</h4>${rh(gen, st(gen))}<h4>Faixa etária</h4>${rh(fx, st(fx))}</div></div>`);

  const dk = dias.map(d => { const q = r.vendas.filter(l => l.data === d).length; return [d, q ? pd[d] / q : 0]; }).filter(x => x[1]).sort((a, b) => b[1] - a[1]), tk = a => `<ol>${a.map(x => `<li>${diaTx(x[0])}: <b>${money(x[1])}</b></li>`).join('')}</ol>`;
  add('Vendas por dia da semana', `<div class="r2"><div><h4${T0}>Total no período (R$)</h4>${rg(SEM, [[GRA, sem.map(x => x.v)]], int, 17)}</div><div><h4${T0}>Média por dia (R$)</h4>${rg(SEM, [[GRA, sem.map(x => x.md)]], int, 17)}</div></div><div class="r2" style="grid-template-columns:1.4fr 1fr 1fr;margin-top:1.6em"><div><h4${T0}>Valor médio por venda (R$)</h4>${rg(SEM, [[GRA, sem.map(x => x.tk)]], int, 10)}</div><div><h4${T0}>Melhores valores médios</h4>${tk(dk.slice(0, 3))}</div><div><h4${T0}>Piores valores médios</h4>${tk(dk.slice(-3).reverse())}</div></div>`);

  if (ano.n) {
    const mq = z => z.map(x => (x[1] ? x[0] / x[1] / (m2 || 1) : 0)), dy = ano.a - ano.b, y = ano.y;
    add('Comparação com o ano anterior', `${ano.manual ? '' : `<div class="lg"><span><i style="background:${GRA}"></i>${y}</span><span><i style="background:${AMA}"></i>${y - 1}</span></div><h4${T0}>${m2 ? 'Venda por m²' : 'Venda'} em cada dia da semana (R$, média)</h4>${rg(SEM, [[GRA, mq(ano.wa)], [AMA, mq(ano.wb)]], m2 ? dec : int, 16)}`}
      <div class="r2" style="margin-top:1.6em;align-items:center">${kp([['Venda declarada em ' + y, money(ano.a)], ['Venda declarada em ' + (y - 1), money(ano.b)]])}<p class="fr">A loja vendeu <b>${pct(Math.abs(dy), ano.b)} ${dy < 0 ? 'a menos' : 'a mais'}</b> do que no ano anterior.</p></div><p class="nt">Compara a venda declarada pelo lojista nos dois anos, ${ano.manual ? 'no total do mês' : `nos mesmos ${pl(ano.n, 'dia')} do mês`}.</p>`);
  }

  // faixas de 3 horas a partir da abertura; o que foi vendido antes de abrir ou depois de fechar entra na primeira ou na última
  const [ab, fe] = horarioLoja(mes).map((h, i) => (i ? Math.ceil(hmMin(h) / 60) : Math.floor(hmMin(h) / 60))), fa = [];
  for (let a = ab; a < fe; a += 3) fa.push([a, Math.min(a + 3, fe)]);
  const li = (n, v) => { const s = g => dec(v.filter(l => formaGrupo(l.forma) === g).reduce((a, l) => a + (+l.valor || 0), 0)), t = v.reduce((a, l) => a + (+l.valor || 0), 0); return [n, s(0), s(1), s(2), s(3), v.length, v.length ? dec(t / v.length) : '—', `<b>${dec(t)}</b>`]; };
  const meio = Math.round((ab + fe) / 2), an = r.vendas.filter(l => horaDe(l) < meio).reduce((a, l) => a + (+l.valor || 0), 0), ph = Object.entries(somaPor(r.vendas, horaDe)), po = ph.slice().sort((a, b) => b[1] - a[1]), pi = po[po.length - 1];
  add('Vendas por horário', `${rt(['Horário', 'À vista', 'Crédito', 'Online', 'Outros', 'Vendas', 'Valor médio', 'Total'], fa.map(([a, b], i) => li(`${a}h às ${b}h`, r.vendas.filter(l => (!i || horaDe(l) >= a) && (i === fa.length - 1 || horaDe(l) < b)))), li('Total', r.vendas))}<p class="nt">À vista: Pix, dinheiro e débito. Outros: retirada, troco, a prazo e troca.</p>
    <div class="r2" style="grid-template-columns:1.5fr 1fr;margin-top:1.2em"><div><h4${T0}>Venda por hora (R$)</h4>${rg(ph.map(x => x[0] + 'h'), [[GRA, ph.map(x => x[1])]], int, 14)}</div>${kp([[`Das ${ab}h às ${meio}h`, pct(an, r.total), money(an)], [`Das ${meio}h às ${fe}h`, pct(r.total - an, r.total), money(r.total - an)], ['Melhor hora' + (m2 ? ' por m²' : ''), po[0][0] + 'h', money(po[0][1] / (m2 || 1))], ['Pior hora' + (m2 ? ' por m²' : ''), pi[0] + 'h', money(pi[1] / (m2 || 1))]])}</div>`);

  const ds = Array.from({ length: ult }, (_, i) => mes + '-' + pad(i + 1)), F = ds.map(d => fluxo[d] || 0), fm = Math.max(...F), VV = ds.map(d => pd[d] || 0), vm = Math.max(...VV, 1e-9), pt = ds.map((d, i) => (F[i] ? `${((i + .5) / ds.length * 1000).toFixed(1)},${(200 - F[i] / fm * 190).toFixed(1)}` : '')).filter(Boolean).join(' ');
  add(D.fluxoTot ? 'Vendas e fluxo do shopping' : 'Vendas por dia', `${fm ? `<h4${T0}>Pessoas que entraram no shopping, por dia</h4><div class="ln"><svg viewBox="0 0 1000 200" preserveAspectRatio="none"><polyline points="${pt}" fill="none" stroke="#c98a00" stroke-width="3" vector-effect="non-scaling-stroke"/></svg></div><p class="nt">Maior movimento: ${int(fm)} pessoas em ${ddmm(ds[F.indexOf(fm)])}.</p>` : ''}
    <h4${fm ? '' : T0}>Venda da loja, por dia</h4><div class="rb rd" style="height:${fm ? 11 : 20}em">${VV.map((v, i) => `<div><span><i style="height:${v / vm * 100}%;background:${GRA}"></i></span><small>${i + 1}</small></div>`).join('')}</div><p class="nt">Maior venda: ${money(vm)} em ${ddmm(ds[VV.indexOf(vm)])}. Dias sem barra não foram auditados.</p>
    ${D.fluxoTot ? kp([['Pessoas no shopping', int(D.fluxoTot), 'nos dias auditados'], ['Compras na loja', int(r.n)], ['A cada 1.000 pessoas', (r.n / D.fluxoTot * 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 }), 'compraram na loja']]) : ''}`);

  if (int_) {
    const nd = cd.dias.filter(x => x.dec != null && x.aud > x.dec).sort((a, b) => (b.aud - b.dec) - (a.aud - a.dec)), sd = r.vendas.filter(l => l.tipo === SD).sort((a, b) => b.valor - a.valor), mais = a => (a.length > 10 ? `<p class="nt">e mais ${a.length - 10}, na lista do app.</p>` : '');
    add('Conferência interna', `${kp([['Vendas não declaradas', money(cd.nd), 'em ' + pl(cd.ndn, 'dia')], ['Sem documento', money(r.sdV), pl(r.sdN, 'venda')], ['Cupons pulados', int(r.pulados), 'na sequência de ' + int(r.cfN)], ['Loja sem auditor', minToH(cob.descoberto), pct(cob.descoberto, cob.aberto) + ' do tempo aberta']])}
      <div class="r2" style="grid-template-columns:1.35fr 1fr 1fr;margin-top:1.4em"><div><h4${T0}>Dias com venda não declarada</h4>${rt(['Dia', 'Auditoria', 'Lojista', 'Diferença'], nd.slice(0, 10).map(x => [ddmm(x.dia), dec(x.aud), dec(x.dec), `<b>${dec(x.aud - x.dec)}</b>`]))}${mais(nd)}</div><div><h4${T0}>Maiores sem documento</h4>${rt(['Dia', 'Hora', 'Valor'], sd.slice(0, 10).map(l => [ddmm(l.data), l.hora.slice(11, 16), dec(l.valor)]))}${mais(sd)}</div><div><h4${T0}>Cupons pulados</h4>${rt(['Dia', 'Números'], r.pul.slice(0, 10).map(x => [ddmm(x.data), x.nums.length > 4 ? x.nums[0] + ' a ' + x.nums[x.nums.length - 1] : x.nums.join(', ')]))}${mais(r.pul)}</div></div>`);
  }
  return P.map(([t, h], i) => `<section class="pg"><div class="pgi"><header><img src="icons/rel-auditec.png" alt="AUDITEC"><h2>${t}</h2></header><div class="pc">${h}</div><footer><span>${esc(loja.nome)} · ${per}${int_ ? ' · uso interno, não enviar ao lojista' : ''}</span><span>${i + 1} de ${P.length}</span><img src="icons/rel-shopping.png" alt="Teresópolis Shopping"></footer></div></section>`).join('');
}
VIEWS.rel = () => {
  const { mes, idLoja } = estado(), int_ = S.ui.rv === 'int', t = 'Relatório do mês';
  ensureMes(mes); carregarRel(mes, idLoja);
  const D = relDados(mes, idLoja), k = D.V, cab = `<div style="margin:14px 0 8px">${seg('rv', S.ui.rv, [['int', 'Interno'], ['loj', 'Do lojista']])}</div>
    <p class="sub">${int_ ? 'Completo, só para a administração: tem vendas não declaradas, sem documento, cupons pulados e a resposta de cada auditor.' : 'Para entregar à loja: não mostra vendas não declaradas, sem documento, cupons pulados nem o nome dos auditores.'}</p>`;
  if (S.loadingMes === mes || k.carregando) return casca({ t, fixo: barraMes(), c: chipsLoja() + cab + carregando() });
  if (!D.r.n) return casca({ t, fixo: barraMes(), c: chipsLoja() + cab + `<p class="muted" style="margin-top:18px">Nenhuma venda lançada em ${mesNome(mes)}.</p>` });
  const falta = [D.ano.n ? '' : 'a comparação com o ano anterior', D.fluxoTot ? '' : 'o fluxo do shopping'].filter(Boolean).join(' e ');
  return casca({ t, fixo: barraMes(), c: `<div class="nopr">${chipsLoja()}${cab}
    ${k.aviso || falta ? `<div class="aviso warn" style="margin-top:10px">${k.aviso ? esc(k.aviso) : ''}${falta ? ` Sem ${falta}: digite em Fatos relevantes, se quiser que apareça.` : ''}${k.falhou || k.aviso ? '<button data-act="relDeNovo">Tentar ler de novo</button>' : ''}</div>` : ''}
    <div class="box" style="margin-top:12px">${linha('Fatos relevantes', esc(String(D.lm.Fatos || '').split('\n')[0] || 'Nada escrito ainda'), '', 'fatos')}</div>
    <div class="g2" style="margin:12px 0 16px"><button class="btn" data-act="zoom">${S.ui.zoom ? 'Ver a página inteira' : 'Ampliar as páginas'}</button><button class="btn p" data-act="pdf">Gerar PDF</button></div></div>
    <div class="pgs ${S.ui.zoom ? 'zoom' : ''}">${relPaginas(D, int_)}</div>` });
};
VIEWS.fatos = () => {
  const { mes, idLoja, loja } = estado(); carregarRel(mes, idLoja);
  const D = relDados(mes, idLoja), semAno = !D.ano.n || D.ano.manual, semFlx = !Object.keys(D.fluxo).length;
  if (!lojaMesItem(mes) || lojaMesItem(mes).IdLoja !== idLoja) return casca({ t: 'Fatos relevantes', c: `<div class="aviso warn" style="margin-top:14px">${loja ? esc(loja.NomeFantasia) + ' não é a loja escolhida' : 'Nenhuma loja escolhida'} em ${mesNome(mes)}. Escolha em Conta &gt; Loja do mês.</div>` });
  return casca({ form: !D.V.carregando, t: 'Fatos relevantes', s: maiusc(mesNome(mes)) + ' · ' + loja.NomeFantasia, c: D.V.carregando ? carregando() : `<div class="campos">${cp('ft', 'O que merece destaque neste mês?', `<textarea class="in" id="ft" rows="9" maxlength="1500">${esc(D.lm.Fatos || '')}</textarea>`, 'Um fato por linha. Sai nas duas versões do relatório, então não escreva aqui o que o lojista não deve ler.')}
    ${semAno ? cp('ftAno', `Venda declarada em ${mesNome(addMonth(mes, -12))}`, `<input class="in num" id="ftAno" inputmode="numeric" placeholder="R$ 0,00" value="${D.lm.AnoAnterior ? money(D.lm.AnoAnterior) : ''}">`, 'O app de Vendas não tem esse dado. Digite o total do mês para o relatório mostrar a comparação.') : ''}
    ${semFlx ? cp('ftFlx', 'Pessoas que entraram no shopping nos dias auditados', `<input class="in num" id="ftFlx" inputmode="numeric" value="${D.lm.Fluxo || ''}">`, 'O app de Vendas não tem o fluxo deste mês.') : ''}
    <div class="cp"><b>Frases que o app escreve sozinho</b><div class="box">${(() => { const loj = frases(D, false); return frases(D, true).map(x => `<div class="row"><span>${x}${loj.includes(x) ? '' : '<small>só na versão interna</small>'}</span></div>`).join(''); })()}</div></div><div id="ftErr"></div></div>`,
    pe: D.V.carregando ? '' : peSalvar('saveFatos', `data-mes="${mes}"`) });
};
function gerarPdf() {
  const { mes, loja } = estado(), t = document.title;
  document.title = 'Auditoria ' + (loja ? loja.NomeFantasia : '') + ' ' + mes + (S.ui.rv === 'int' ? ' (interno)' : '');   // vira o nome do arquivo
  window.addEventListener('afterprint', () => { document.title = t; }, { once: true });
  window.print();
}

/* ============================ Envios que a planilha não aceitou (master) ============================ */
VIEWS.recusados = () => {
  const ls = ((S.data && S.data.recusados) || []).slice().reverse();
  return casca({ t: 'Envios não aceitos', c: `<p class="sub" style="margin-top:14px">Nada some: o que a planilha recusou fica aqui até você decidir. "Lançar mesmo assim" grava em nome de quem fez. "Arquivar" tira da lista.</p><div id="recErr"></div>
    ${ls.map(x => `<div class="box" style="margin-top:12px"><div class="row"><span><b class="t">${esc(x.Resumo)}</b><small>${esc(x.Auditor)}${x.HoraDoItem ? ' · feito em ' + esc(dtBR(x.HoraDoItem)) : ''} · recebido em ${esc(dtBR(x.Recebido))}</small><small class="down">${esc(x.Motivo)}</small></span></div><div class="g2" style="padding:12px 14px"><button class="btn" data-act="resolverRec" data-id="${esc(x.Id)}" data-ok="0">${S.confirmArq === x.Id ? 'Toque de novo para arquivar' : 'Arquivar'}</button><button class="btn p" data-act="resolverRec" data-id="${esc(x.Id)}" data-ok="1">Lançar mesmo assim</button></div></div>`).join('') || `<div class="box" style="margin-top:12px">${vz('Nenhum envio recusado.')}</div>`}` });
};
async function resolverRecusado(id, aceitar) {
  if (!online()) return toast('Precisa de internet.');
  if (!aceitar && S.confirmArq !== id) { S.confirmArq = id; render(); setTimeout(() => { S.confirmArq = ''; if (cur().v === 'recusados') refresh(); }, 5000); return; }
  $$('[data-act="resolverRec"]').forEach(b => { b.disabled = true; });
  try {
    const r = await api('resolverRecusado', { id, aceitar });
    S.data.recusados = r.recusados || [];
    if (r.row) guardarLanc(rowsToLancs(r.cols, [r.row])[0]);
    if (r.jornada) guardarJorn(r.jornada);
    if (r.declarados) S.data.declarados = r.declarados;
    if (r.solicitacao) guardarSolic(r.solicitacao);
    if (r.resposta) guardarResp(r.resposta);
    S.confirmArq = ''; S.ver++; await persist();
    toast(aceitar ? 'Lançado.' : 'Arquivado.'); render();
  } catch (e) {
    $$('[data-act="resolverRec"]').forEach(b => { b.disabled = false; });
    alerta('#recErr', e.message);
  }
}

/* ============================ Excel ============================ */
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Não foi possível carregar o gerador de Excel')); document.head.appendChild(s); }); }
async function baixarExcel(mes, idLoja) {
  try {
    toast('Preparando o Excel…');
    if (!window.XLSX) await loadScript('xlsx.full.min.js');
    const X = window.XLSX, loja = lojaById(idLoja) || { NomeFantasia: 'Loja' };
    const lst = doMes(mes, idLoja).slice().reverse(), r = resumo(lst);
    const wb = X.utils.book_new();
    const a1 = [['Data', 'Hora', 'Auditor', 'Loja', 'Lançamento', 'Documento', 'Número', 'Forma de pagamento', 'Valor', 'Gênero', 'Faixa etária', 'Motivo', 'Observação', 'Origem']]
      .concat(lst.map(l => [dBR(l.data), l.hora.slice(11, 19), l.auditor, l.loja, l.cat, l.tipo, l.num === '' ? null : l.num, l.forma, l.valor === '' ? null : +l.valor, l.genero, l.faixa, l.motivo, l.obs, l.origem === COLETA ? 'Informada pelo lojista' : '']));
    const w1 = X.utils.aoa_to_sheet(a1); w1['!cols'] = [10, 9, 16, 20, 14, 15, 9, 20, 11, 11, 11, 16, 50, 22].map(wch => ({ wch }));
    X.utils.book_append_sheet(wb, w1, 'Lançamentos');
    const m = matriz(r.vendas);
    const a2 = [['Hora'].concat(m.formas.map(f => f || '(sem forma)'), ['Total', 'Qtd de vendas'])]
      .concat(m.horas.map(h => [pad(h) + 'h'].concat(m.formas.map(f => m.cel[h + '|' + f] || 0), [m.lin[h], m.qt[h]])))
      .concat([['Total'].concat(m.formas.map(f => m.col[f]), [r.total, r.n])]);
    const r2 = v => (typeof v === 'number' ? Math.round(v * 100) / 100 : v);
    const w2 = X.utils.aoa_to_sheet(a2.map(l => l.map(r2))); w2['!cols'] = a2[0].map(() => ({ wch: 16 }));
    X.utils.book_append_sheet(wb, w2, 'Hora x pagamento');
    const cd = compDias(mes, idLoja, lst), decDe = {}; cd.dias.forEach(x => { decDe[x.dia] = x.dec; });
    const dias = cd.dias.map(x => x.dia).sort();
    const a3 = [['Data', 'Dia', 'Vendas auditadas (R$)', 'Informado pelo lojista (R$)', 'Diferença (R$)', 'Qtd de vendas', 'CF / NF (R$)', 'Sem documento (R$)', 'Qtd sem documento', 'Visitas', 'Vendas perdidas', 'Cupons pulados', 'Números pulados']]
      .concat(dias.map(d => { const x = resumo(lst.filter(l => l.data === d)), dc = decDe[d]; return [dBR(d), DOW[new Date(d + 'T12:00:00').getDay()], x.total, dc == null ? null : dc, dc == null ? null : x.total - dc, x.n, x.cfV, x.sdV, x.sdN, x.visitas, x.perdidas, x.pulados, x.pul.reduce((a, p) => a.concat(p.nums), []).join(', ')]; }))
      .concat([['Total', '', r.total, cd.n ? cd.dec : null, cd.n ? cd.aud - cd.dec : null, r.n, r.cfV, r.sdV, r.sdN, r.visitas, r.perdidas, r.pulados]]);
    if (cd.n) a3.push([], ['A diferença do total considera só os ' + cd.n + ' dia(s) com valor informado pelo lojista (auditado nesses dias: ' + dec(cd.aud) + ').']);
    const w3 = X.utils.aoa_to_sheet(a3.map(l => l.map(r2))); w3['!cols'] = a3[0].map(() => ({ wch: 19 }));
    X.utils.book_append_sheet(wb, w3, 'Por dia');
    const js = jornMes(mes, idLoja).slice().reverse();
    const a4 = [['Data', 'Dia', 'Auditor', 'Entrada', 'Encerramento', 'Qtd de saídas', 'Tempo fora da loja', 'Tempo na loja', 'Saídas']]
      .concat(js.map(j => { const t = jornTrab(j); return [dBR(j.Data), DOW[new Date(j.Data + 'T12:00:00').getDay()], j.Auditor, j.Chegada, j.Encerramento, saidasDia(j).length, minToH(jornFora(j)), t == null ? '' : minToH(t), saidasTxt(j)]; }));
    const w4 = X.utils.aoa_to_sheet(a4); w4['!cols'] = [10, 10, 20, 10, 13, 13, 17, 13, 70].map(wch => ({ wch }));
    X.utils.book_append_sheet(wb, w4, 'Ponto');
    X.writeFile(wb, 'Auditoria ' + loja.NomeFantasia.replace(/[\\/:*?"<>|]/g, '') + ' ' + mes + '.xlsx');
  } catch (e) { toast(e.message); }
}

/* ============================ Conta e cadastros ============================ */
VIEWS.conta = () => {
  const u = S.user || {}, fila = S.queue, lm = lojaDoMes(today().slice(0, 7)), nr = (S.data && S.data.recusados || []).length;
  const itemFila = q => {
    const t = q.type === 'lanc' ? (q.lanc.Categoria === 'Venda' ? 'Venda de ' + money(q.lanc.Valor) : q.lanc.Categoria) + ' · ' + dtBR(q.lanc.HoraRegistro)
      : q.type === 'decl' ? 'Venda do lojista em ' + dBR(q.decl.Data) + (q.decl.Valor === '' ? ' (remover)' : ' · ' + money(q.decl.Valor))
      : q.type === 'ponto' ? 'Ponto: ' + JEV_NOME[q.ponto.Evento] + ' · ' + dtBR(q.ponto.Hora)
      : q.type === 'resp' ? 'Perguntas da semana de ' + ddmm(q.resp.Semana)
      : 'Pedido de ' + q.solic.Tipo.toLowerCase();
    return `<div class="row"><span><b class="t">${esc(t)}</b><small class="${q.error ? 'down' : ''}">${q.error ? 'Não aceito: ' + esc(q.error) : 'Aguardando envio'}</small></span><span style="display:grid;gap:6px">${q.error ? `<button class="btn" data-act="retry" data-qid="${q.qid}">Tentar de novo</button>` : ''}${isMaster() && q.trocaPlanilha ? `<button class="btn d" data-act="descartar" data-qid="${q.qid}">Descartar</button>` : ''}</span></div>`;
  };
  return casca({ t: 'Conta', c: `<div class="box" style="margin-top:14px"><div class="row"><span><b class="t" style="font-size:17px">${esc(u.nome)}</b><small>${u.perfil === 'Master' ? 'Master' : 'Auditor'}</small></span></div><div style="padding:12px 14px">${fotoBloco(eu())}</div></div>
    ${isMaster() ? `<h2>Auditoria</h2><div class="box">${linha('Loja do mês', lm ? maiusc(MESES[new Date().getMonth()]) + ': ' + esc(lm.NomeFantasia) : 'Nenhuma loja escolhida para este mês', '', 'lojaMes')}${linha('Lojas', lojas().length + ' cadastradas', '', 'lojas')}${linha('Relatório do mês', 'PDF interno e do lojista', '', 'rel')}${linha('Auditorias já feitas', 'Comparar as lojas auditadas', '', 'audits')}${linha('Envios não aceitos', 'O que a planilha recusou dos aparelhos', nr ? `<span class="tag bad">${nr}</span>` : '', 'recusados')}</div>
      <h2>Equipe e cadastro</h2><div class="box">${linha('Auditores e senhas', 'Cadastrar, trocar senha, desconectar aparelhos', '', 'auditores')}${linha('Listas do formulário', 'Pagamento, motivos, faixas etárias', '', 'listas')}${linha('Perguntas da semana', perguntas().length + ' perguntas, toda quinta-feira', '', 'pergLista')}${linha('Histórico', 'Alterações e acessos', '', 'historico')}</div>` : ''}
    ${fila.length ? `<h2>Ainda não enviados<span>${fila.length}</span></h2><div class="box">${fila.map(itemFila).join('')}</div><p class="sub">${online() ? 'O envio é automático. ' : 'Sem internet: o envio acontece quando a conexão voltar. '}Nada é apagado: o que a planilha não aceitar vai para o master revisar.</p>`
      : isMaster() ? '' : '<h2>Envios</h2><div class="box"><div class="row"><span><b class="t">Tudo enviado</b><small>Sem internet, o que você lançar fica guardado aqui e sobe sozinho.</small></span><span class="tag ok">em dia</span></div></div>'}
    <h2>Aparência</h2>${seg('tema', temaAtual(), [['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']])}
    ${S.installEvt ? '<button class="btn" style="margin-top:24px;width:100%" data-act="install">Instalar o app neste aparelho</button>' : ''}
    <div class="g2" style="margin-top:${S.installEvt ? 8 : 24}px"><button class="btn" data-act="sync">${ICON.sync}Sincronizar</button><button class="btn d" data-act="logout">Sair</button></div>
    <p class="sub">Versão ${APP_VERSION}${S.data ? ' · servidor ' + esc(S.data.version) : ''}${S.lastSync ? ' · sincronizado ' + new Date(S.lastSync).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''}${S.syncErr ? ' · ' + esc(S.syncErr) : ''}</p>` });
};

async function adminSave(btnSel, errSel, fn, okMsg) {
  if (!online()) return alerta(errSel, 'Precisa de internet.');
  const btn = $(btnSel); btn.disabled = true;
  try { await fn(); await persist(); toast(okMsg); back(); }
  catch (e) { alerta(errSel, e.message); btn.disabled = false; if (e.auth) logout(true); }
}
const botaoNovo = (act, t) => `<button class="ic" data-act="${act}" aria-label="${t}">${ICON.plus}</button>`;
const areaTxt = id => $('#' + id).value.split('\n').map(x => x.trim()).filter(Boolean);

VIEWS.lojaMes = () => {
  const hoje = today().slice(0, 7), ms = []; for (let i = 1; i >= -16; i--) ms.push(addMonth(hoje, i));
  return casca({ t: 'Loja do mês', s: 'Uma loja auditada por mês', c: `<div class="box" style="margin-top:14px">${ms.map(m => { const x = lojaMesItem(m); return linha(maiusc(mesNome(m)), x ? esc((lojaById(x.IdLoja) || {}).NomeFantasia || x.Loja) : m >= hoje ? 'ainda não escolhida' : 'sem auditoria', m === hoje && x ? '<span class="tag az">mês atual</span>' : !x && m >= hoje ? '<span class="tag wa">escolher</span>' : '', 'lojaMesForm', `data-v="${m}"`); }).join('')}</div>` });
};
VIEWS.lojaMesForm = p => {
  const x = lojaMesItem(p.mes) || {}, ativas = lojas().filter(l => l['Situação'] !== 'Inativo' || l.IdLoja === x.IdLoja).sort((a, b) => a.NomeFantasia.localeCompare(b.NomeFantasia));
  return casca({ form: true, t: 'Loja de ' + mesNome(p.mes), c: `<div class="campos">${cp('mLoja', 'Loja auditada', `<select class="in" id="mLoja"><option value="">Escolha a loja…</option>${ativas.map(l => `<option value="${esc(l.IdLoja)}" ${l.IdLoja === x.IdLoja ? 'selected' : ''}>${esc(l.NomeFantasia)}</option>`).join('')}</select>`, 'Não encontrou? Cadastre em Conta &gt; Lojas.')}
    <div class="g2">${cp('mAbre', 'Abre às', `<input class="in" id="mAbre" type="time" value="${esc(x.Abre || '10:00')}">`)}${cp('mFecha', 'Fecha às', `<input class="in" id="mFecha" type="time" value="${esc(x.Fecha || '22:00')}">`)}</div><p class="sub" style="margin:0">O horário serve para calcular quanto tempo a loja ficou com auditor.</p><div id="mErr"></div></div>`, pe: peSalvar('saveLojaMes', `data-mes="${p.mes}"`) });
};
VIEWS.lojas = () => casca({ t: 'Lojas', acao: botaoNovo('lojaForm', 'Nova loja'), c: `<div class="box" style="margin-top:14px">${lojas().slice().sort((a, b) => a.NomeFantasia.localeCompare(b.NomeFantasia)).map(l => linha(esc(l.NomeFantasia), (l.Contrato ? 'Contrato ' + esc(l.Contrato) : 'Sem número de contrato') + (l.LUC ? ' · LUC ' + esc(l.LUC) : ''), l['Situação'] === 'Inativo' ? '<span class="tag na">inativa</span>' : '', 'lojaForm', `data-v="${esc(l.IdLoja)}"`)).join('') || vz('Nenhuma loja cadastrada.')}</div>` });
VIEWS.lojaForm = p => {
  const l = p.id ? lojaById(p.id) || {} : {};
  return casca({ form: true, t: p.id ? l.NomeFantasia || 'Loja' : 'Nova loja', c: `<div class="campos">${cp('lNome', 'Nome fantasia', `<input class="in" id="lNome" maxlength="80" value="${esc(l.NomeFantasia || '')}">`)}
    ${cp('lContrato', 'Número do contrato', `<input class="in" id="lContrato" maxlength="30" value="${esc(l.Contrato || '')}">`, 'Tem que ser igual ao do app de Vendas. É por ele que o segmento, o LUC, a área, a venda do ano anterior e o fluxo chegam ao relatório.')}
    <div class="filtro" style="margin:0">Deixe os três campos abaixo em branco para o relatório usar o que está no app de Vendas.</div>
    ${cp('lSeg', 'Segmento', `<input class="in" id="lSeg" maxlength="60" value="${esc(l.Segmento || '')}">`)}<div class="g2">${cp('lLuc', 'LUC', `<input class="in" id="lLuc" maxlength="30" value="${esc(l.LUC || '')}">`)}${cp('lArea', 'Área em m²', `<input class="in" id="lArea" inputmode="decimal" value="${l.Area ? dec(l.Area) : ''}">`)}</div>
    ${op('sit', 'Situação', ['Ativo', 'Inativo'], l['Situação'] || 'Ativo')}<div id="lErr"></div></div>`, pe: peSalvar('saveLoja', `data-id="${esc(p.id || '')}"`) });
};

async function carregarAuditores() {
  try { const r = await api('listarAuditores'); S.audList = r.auditores; S.audErr = ''; loadFotos(); }
  catch (e) { S.audErr = e.message; }
  if (cur().v === 'auditores') render();
}
VIEWS.auditores = () => {
  if (!S.audList && !S.audErr) carregarAuditores();
  return casca({ t: 'Auditores e senhas', acao: botaoNovo('audForm', 'Cadastrar auditor'), c: S.audErr ? `<div class="aviso bad" style="margin-top:14px">${esc(S.audErr)}</div>` : !S.audList ? carregando() : `<div class="box" style="margin-top:14px">${S.audList.map(a => `<button class="row" style="grid-template-columns:auto minmax(0,1fr) auto" data-act="audForm" data-v="${esc(a.id)}">${avatar(a)}<span><b class="t">${esc(a.nome)}</b><small>${a.aparelhos ? pl(a.aparelhos, 'aparelho conectado', 'aparelhos conectados') : 'Nenhum aparelho conectado'}${a.senhaCurta ? ' · <b class="warn">senha curta</b>' : ''}</small></span><span class="tag ${a.situacao !== 'Inativo' && a.perfil === 'Master' ? 'az' : 'na'}">${a.situacao === 'Inativo' ? 'inativo' : a.perfil.toLowerCase()}</span></button>`).join('')}</div><p class="sub">Ninguém consegue ler as senhas, nem o master. Se alguém esquecer, defina uma nova.</p>` });
};
VIEWS.audForm = p => {
  const a = p.id ? (S.audList || []).find(x => x.id === p.id) || {} : {};
  return casca({ form: true, t: p.id ? a.nome || 'Auditor' : 'Cadastrar auditor', s: p.id ? a.perfil : '', c: `<div class="campos">${p.id ? `<div class="cp"><b>Foto</b>${fotoBloco({ id: p.id, nome: a.nome || '', foto: a.foto || '' })}</div>` : ''}
    ${cp('aNome', 'Nome', `<input class="in" id="aNome" maxlength="60" value="${esc(a.nome || '')}">`)}${op('perfil', 'Perfil', ['Auditor', 'Master'], a.perfil || 'Auditor')}
    ${cp('aSenha', p.id ? 'Nova senha' : 'Senha', `<input class="in" id="aSenha" type="text" autocomplete="off" autocapitalize="off" placeholder="${p.id ? 'Deixe em branco para não trocar' : 'Pelo menos 6 caracteres'}">`, p.id ? 'Trocar a senha desconecta os aparelhos dessa pessoa.' : 'Informe a senha à pessoa pessoalmente, não por grupo.')}
    ${op('sit', 'Situação', ['Ativo', 'Inativo'], a.situacao || 'Ativo')}
    ${p.id ? `<div class="box"><div class="row"><span><b class="t">${a.aparelhos ? pl(a.aparelhos, 'aparelho conectado', 'aparelhos conectados') : 'Nenhum aparelho conectado'}</b><small>Use se o celular for perdido ou a pessoa sair.</small></span><button class="btn d" data-act="desconectar" data-id="${esc(p.id)}"><span>Desconectar</span></button></div></div>` : ''}<div id="audErr"></div></div>`, pe: peSalvar('saveAud', `data-id="${esc(p.id || '')}"`) });
};
async function desconectarAparelhos(id) {
  if (!online()) return alerta('#audErr', 'Precisa de internet.');
  const btn = $('[data-act="desconectar"]');
  if (!S.confirmDesc) { S.confirmDesc = true; btn.firstElementChild.textContent = 'Toque de novo'; setTimeout(() => { S.confirmDesc = false; }, 5000); return; }
  S.confirmDesc = false; btn.disabled = true;
  try {
    const r = await api('desconectarAparelhos', { id });
    const a = (S.audList || []).find(x => x.id === id); if (a) a.aparelhos = id === S.user.id ? 1 : 0;
    toast(r.desconectados ? pl(r.desconectados, 'aparelho desconectado', 'aparelhos desconectados') + '.' : 'Nenhum aparelho estava conectado.');
    btn.firstElementChild.textContent = 'Desconectado';
  } catch (e) { alerta('#audErr', e.message); btn.disabled = false; }
}

const LISTAS_INFO = [['formas', 'Formas de pagamento', 'A forma "Online" dispensa gênero e faixa etária. "Troca zerada" aceita valor zero.'], ['motivos', 'Motivos de venda perdida', ''], ['faixas', 'Faixas etárias', ''], ['generos', 'Gêneros', '']];
VIEWS.listas = () => casca({ form: true, t: 'Listas do formulário', c: `<div class="campos"><p class="sub" style="margin:0">Um item por linha, na ordem em que deve aparecer. Tirar um item não muda os lançamentos antigos.</p>${LISTAS_INFO.map(([k, t, h]) => cp('ls_' + k, t, `<textarea class="in" id="ls_${k}" rows="${lista(k).length + 1}">${esc(lista(k).join('\n'))}</textarea>`, h)).join('')}<div id="lsErr"></div></div>`, pe: peSalvar('saveListas') });
VIEWS.pergLista = () => casca({ form: true, t: 'Perguntas da semana', c: `<div class="campos"><p class="sub" style="margin:0">Uma pergunta por linha. Pergunte um fato que dá para ver, não uma opinião, e escreva de um jeito que "Sim" seja sempre bom: o índice conta "Sim" como positiva e "Não" como negativa. As respostas antigas ficam guardadas com a pergunta da época.</p>
  ${porGrupo(perguntas()).map(([g, l], i) => cp('pl' + i, esc(g), `<textarea class="in jsPerg" data-g="${esc(g)}" id="pl${i}" rows="${Math.min(24, l.length * 2)}">${esc(l.map(x => x[1]).join('\n'))}</textarea>`)).join('') || '<div class="aviso warn">As perguntas aparecem depois que o Apps Script for atualizado para a versão 1.8.0.</div>'}<div id="plErr"></div></div>`, pe: peSalvar('savePerg') });

VIEWS.historico = () => {
  const alt = (S.data && S.data.alteracoes) || [], ac = (S.data && S.data.acessos) || [], grupos = [];
  // junta as linhas (uma por campo) da mesma alteração
  alt.forEach(a => { const g = grupos[grupos.length - 1]; if (g && g.Data === a.Data && g.Registro === a.Registro && g.Usuario === a.Usuario) g.campos.push(a); else grupos.push(Object.assign({}, a, { campos: [a] })); });
  return casca({ t: 'Histórico', fixo: abas('haba', S.ui.histAba, [['alt', 'Alterações'], ['ac', 'Acessos']]), c: `<div class="box" style="margin-top:14px">${S.ui.histAba === 'alt'
    ? grupos.map(g => linha(esc(g.Descricao), esc(dtBR(g.Data) + ' · ' + g.Usuario + (g.Origem && g.Origem !== 'Edição direta' ? ' · ' + g.Origem : '')) + g.campos.filter(c => c.Campo).map(c => `<br>${esc(c.Campo)}: ${esc(c.Antes || '(vazio)')} → ${esc(c.Depois || '(vazio)')}`).join(''), ' ')).join('') || vz('Nenhuma alteração registrada.')
    : ac.map(a => linha(esc(a.auditor), esc(dtBR(a.data)), `<span class="tag ${/Bloqueio/.test(a.tipo) ? 'bad' : a.tipo === 'Login' ? 'ok' : 'na'}">${esc(a.tipo)}</span>`)).join('') || vz('Nenhum acesso registrado.')}</div><p class="sub">O histórico completo fica na planilha.</p>` });
};

/* ============================ Login ============================ */
async function loadAuditores() {
  try {
    const r = await api('auditores', {}, { auth: false });
    if (JSON.stringify(r.auditores) === JSON.stringify(S.auditoresLogin)) { loadFotos(); return; }
    S.auditoresLogin = r.auditores;
    await KV.set('auditores', r.auditores);
    loadFotos();
  } catch (e) {
    const c = await KV.get('auditores');
    if (c) S.auditoresLogin = c;
    else { const b = $('#loginErr'); if (b) b.innerHTML = `<div class="aviso bad">${esc(e.message)}</div>`; return; }
  }
  if (cur().v === 'login') { const senha = $('#senha') ? $('#senha').value : ''; render(); if (senha && $('#senha')) $('#senha').value = senha; }
}
function nomeAparelho() {
  const ua = navigator.userAgent || '';
  const so = /iPhone|iPad/.test(ua) ? 'iPhone/iPad' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /Mac/.test(ua) ? 'Mac' : 'Outro';
  const nav = /CriOS|Chrome/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : /Firefox/.test(ua) ? 'Firefox' : 'navegador';
  return so + ' · ' + nav + (window.matchMedia && matchMedia('(display-mode: standalone)').matches ? ' · app instalado' : '');
}
const inicioPerfil = () => (isMaster() ? 'painel' : 'inicio');
async function doLogin() {
  const nome = S.ui.loginMaster ? ($('#loginNome').value || '').trim() : S.ui.loginSel, senha = ($('#senha').value || '').trim();
  const err = $('#loginErr');
  if (!nome) { err.innerHTML = `<div class="aviso bad">${S.ui.loginMaster ? 'Digite o seu nome.' : 'Escolha seu nome.'}</div>`; return; }
  if (!senha) { err.innerHTML = '<div class="aviso bad">Digite a senha.</div>'; return; }
  const btn = $('[data-act="loginGo"]'); btn.disabled = true; btn.textContent = 'Entrando…';
  try {
    const r = await api('login', { auth: { nome, senha }, aparelho: nomeAparelho() }, { auth: false });
    S.user = { id: r.user.id, nome: r.user.nome, perfil: r.user.perfil || 'Auditor', token: r.user.token };
    S.ui.loginMaster = false; S.ui.loginSel = '';
    await persist();
    S.stack = [{ v: inicioPerfil(), p: {} }];
    render();
    toast('Olá, ' + S.user.nome.split(' ')[0] + '!');
    await sync({ full: true, quiet: false, forcar: true });
  } catch (e) {
    err.innerHTML = `<div class="aviso bad">${esc(e.auth && !e.bloq && /incorretos/.test(e.message) ? 'Senha incorreta.' + (e.message.match(/\(.*\)/) ? ' ' + e.message.match(/\(.*\)/)[0] : '') : e.message)}</div>`;
    btn.disabled = false; btn.textContent = 'Entrar';
  }
}
async function logout(silent) {
  if (!silent && S.queue.length) {
    if (!S.confirmLogout) { S.confirmLogout = true; toast('Há ' + S.queue.length + ' item(ns) não enviados. Toque em Sair de novo para sair mesmo assim.'); setTimeout(() => { S.confirmLogout = false; }, 5000); return; }
  }
  if (!silent) { try { await api('logout'); } catch (e) { /* sem internet: segue */ } }
  // os dados guardados no aparelho saem junto com a pessoa; a fila não enviada fica para o próximo login
  S.user = null; S.confirmLogout = false; S.data = null; S.lmap = new Map(); S.mesFetched = new Set(); S.audList = null; S.auds = null; S.respOld = {}; S.rel = {}; S.ver++;
  await persist();
  S.stack = [{ v: 'login', p: {} }];
  render(); loadAuditores();
}

/* ============================ Render ============================ */
let current = null;
function render() {
  const c = cur(), fn = VIEWS[c.v] || VIEWS.inicio;
  current = fn(c.p) || {};
  const ch = $('.chips') ? $('.chips').scrollLeft : 0;
  $('#app').innerHTML = current.html;
  if ($('.chips')) $('.chips').scrollLeft = ch;
  $$('details[data-k]').forEach(d => { d.ontoggle = () => { S.ui.ab[d.dataset.k] = d.open; }; });
  if (current.mount) current.mount();
}
/* Redesenha só se ninguém estiver preenchendo um formulário ou digitando (para não perder o que foi escrito) */
const ocupado = () => (current && current.form) || (document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName));
function refresh(soft) {
  if (ocupado()) { updateChrome(); return; }
  clearTimeout(refreshT);
  refreshT = setTimeout(() => {
    if (ocupado()) return updateChrome();
    const y = window.scrollY; render(); window.scrollTo(0, y);
  }, soft ? 250 : 0);
}
function updateChrome() {
  const b = $('#syncBtn'); if (!b) return;
  b.classList.toggle('spin', S.syncing);
  b.innerHTML = (!online() ? ICON.cloudOff : ICON.sync) + (S.queue.length ? `<b class="pt">${S.queue.length}</b>` : '');
}
const listaRefaz = () => { const { mes } = estado(), dia = S.ui.listaDia.startsWith(mes) ? S.ui.listaDia : '', h = dia ? S.ui.listaHora : null; $('#lst').innerHTML = listaHtml((dia ? doDia(dia) : doMes(mes)).filter(l => h == null || horaDe(l) === h)); };
const verListaCom = o => { Object.assign(S.ui, { listaAba: 'lanc', listaDia: '', listaHora: null, listaFiltro: 'todos', busca: '', listaLim: 0 }, o); tab('lista'); };

/* ============================ Eventos ============================ */
const ACOES = {
  back: () => back(),
  tab: d => { if (d.v === 'lista' && cur().v !== 'lista') S.ui.listaLim = 0; tab(d.v); },
  sync: () => sync({ full: true, quiet: false, forcar: true }),
  doUpdate: () => doUpdate(),
  barra: (d, b) => { const g = b.closest('.graf'); $$('.on', g).forEach(x => x.classList.remove('on')); b.classList.add('on'); $('.tip', g).textContent = d.t; },
  // mês e loja (valem para Calendário, Lançamentos, Painel e Relatório)
  mes: d => { Object.assign(S.ui, { mes: d.v, dia: '', listaDia: '', listaHora: null, listaLim: 0 }); render(); },
  loja: d => { S.ui.loja = d.v; render(); },
  // lançar
  novo: d => go('form', { cat: d.v }),
  saveForm: () => saveForm(false),
  saveNova: () => saveForm(true),
  dupOk: () => { S.dupOk = true; saveForm(S.dupOutra); },
  op: (d, b) => {
    const era = b.getAttribute('aria-pressed') === 'true', fixa = !['genero', 'faixa'].includes(d.grp);
    $$('button', b.parentNode).forEach(x => x.setAttribute('aria-pressed', 'false'));
    b.setAttribute('aria-pressed', String(!era || fixa));
    fieldErr(d.grp, '');
    if (d.grp === 'pq') $('#cp_ppV').hidden = d.v !== 'Saída';
    if (cur().v !== 'form') return;
    if (d.grp === 'tipo' && d.v === CF && !era) setTimeout(() => { const n = $('#fNum'); if (n && !n.value) n.focus(); }, 0);
    limpaDup(); formSync();
  },
  lanc: d => go('lanc', { id: d.v }),
  editar: d => go('form', { edit: d.id }),
  pedirAlt: d => go('form', { pedido: d.id }),
  excluir: d => go('excluir', { id: d.id }),
  confExcluir: d => confExcluir(d.id),
  resolver: d => resolver(d.id, d.ok === '1'),
  retry: d => { const q = S.queue.find(x => x.qid === d.qid); if (q) { q.retry = true; q.error = ''; q.trocaPlanilha = false; } sync({ full: false, quiet: false }); },
  descartar: d => {
    const alvo = S.queue.find(q => q.qid === d.qid);
    if (!isMaster() || !alvo || !alvo.trocaPlanilha) return;       // o auditor não descarta nada
    if (S.confirmDescartar !== d.qid) { S.confirmDescartar = d.qid; toast('Toque em Descartar de novo para apagar este item sem enviar.'); setTimeout(() => { S.confirmDescartar = ''; }, 5000); return; }
    S.queue = S.queue.filter(q => q.qid !== d.qid); S.ver++; persist(); toast('Item descartado.');
    render();
  },
  // ponto
  ponto: d => {
    // a hora é lida no instante do toque, antes de qualquer outra coisa
    const agora = new Date(), hora = ymdOf(agora) + ' ' + pad(agora.getHours()) + ':' + pad(agora.getMinutes()) + ':' + pad(agora.getSeconds());
    if (d.ev === 'Encerramento' && !S.confirmEnc) {
      S.confirmEnc = true; render();
      clearTimeout(S.confirmEncT); S.confirmEncT = setTimeout(() => { S.confirmEnc = false; if (cur().v === 'inicio') render(); }, 5000);
      return;
    }
    S.confirmEnc = false; clearTimeout(S.confirmEncT);
    const fora = d.ev === 'Encerramento' && jornAberta(jornAll().find(x => x.Data === hora.slice(0, 10) && x.IdAuditor === S.user.id) || {});
    const ponto = { Evento: d.ev, Hora: hora };
    if (d.ev === 'Saida') ponto.Id = uid();
    try { navigator.vibrate && navigator.vibrate(40); } catch (e) { /* sem vibração */ }
    enqueue({ type: 'ponto', ponto });
    render();
    toast((fora ? 'Dia encerrado. Valeu a sua saída das ' + fora.Saida : JEV_NOME[d.ev] + ' às ' + hora.slice(11, 16)) + (online() ? '.' : '. Sem internet: fica guardado e é enviado depois.'));
  },
  pedPonto: () => go('pedPonto'),
  enviarPedPonto: () => enviarPedPonto(),
  jornForm: d => go('jornForm', { dia: d.dia || today(), aud: d.aud || '' }),
  addPar: () => $('#jPares').insertAdjacentHTML('beforeend', parLinha('', '')),
  saveJorn: d => {
    const idAud = d.aud || $('#jAud').value, dia = d.dia || $('#jData').value, o = lerPares();
    if (!idAud) return fieldErr('jAud', 'Escolha o auditor.');
    if (typeof o === 'string') return fieldErr('jPares', o);
    adminSave('[data-act="saveJorn"]', '#jErr', async () => { const r = await api('salvarJornada', { jornada: Object.assign({ Data: dia, IdAuditor: idAud }, o) }); S.data.jornadas = r.jornadas; S.ver++; }, 'Ponto salvo.');
  },
  // perguntas da semana
  perg: () => go('perg'),
  resp: (d, b) => marcarResp(d, b),
  enviarResp: () => enviarResp(),
  verResp: d => go('resp', { id: d.v }),
  pergLista: () => go('pergLista'),
  savePerg: () => {
    const l = $$('.jsPerg').reduce((a, t) => a.concat(areaTxt(t.id).map(q => [t.dataset.g, q])), []);
    adminSave('[data-act="savePerg"]', '#plErr', async () => { const r = await api('salvarPerguntas', { perguntas: l }); S.data.perguntas = r.perguntas; S.ver++; }, 'Perguntas salvas.');
  },
  // venda do lojista
  declForm: d => go('declForm', { dia: d.v }),
  saveDecl: d => {
    const v = parseMoney($('#dValor').value), lj = lojaDoMes(d.dia.slice(0, 7)), atual = lj ? declDia(d.dia, lj.IdLoja) : null;
    if (v == null && !(isMaster() && atual)) return fieldErr('dValor', 'Informe o valor.');
    if (atual && v === atual.valor) return back();
    enqueue({ type: 'decl', decl: { Data: d.dia, Valor: v == null ? '' : v } });
    toast(v == null ? 'Valor removido.' : 'Venda do lojista em ' + ddmm(d.dia) + ': ' + money(v) + '.');
    back();
  },
  // calendário e listas
  dia: d => { S.ui.dia = d.v; refresh(); },
  verDia: d => { Object.assign(S.ui, { mes: d.v.slice(0, 7), dia: d.v, loja: '' }); tab('cal'); },
  verLista: d => verListaCom({ listaDia: d.v }),
  verHora: d => verListaCom({ listaDia: d.dia, listaHora: +d.v, listaFiltro: 'v' }),
  verSd: () => verListaCom({ listaFiltro: 'sd' }),
  lTodos: () => { S.ui.listaDia = ''; S.ui.listaHora = null; S.ui.listaLim = 0; render(); },
  lMais: () => { S.ui.listaLim = (S.ui.listaLim || 60) + 120; listaRefaz(); },
  lfiltro: d => { S.ui.listaFiltro = d.v; S.ui.listaLim = 0; render(); },
  laba: d => { S.ui.listaAba = d.v; render(); window.scrollTo(0, 0); },
  irPed: d => { S.ui.listaAba = 'ped'; if (d.v) S.ui.ab['ped' + d.v] = true; tab('lista'); },
  // painel e relatório
  paba: d => { S.ui.pAba = d.v; render(); window.scrollTo(0, 0); },
  graf: d => { S.ui.graf = d.v; refresh(); },
  excel: () => { const e = estado(); baixarExcel(e.mes, e.idLoja); },
  pulados: () => go('pulados'),
  audits: () => { S.auds = null; S.audsErr = ''; go('audits'); carregarAuds(); },
  am: d => { S.ui.am = d.v; render(); },
  rel: () => { if (cur().v !== 'painel') Object.assign(S.ui, { mes: '', loja: '' }); go('rel'); },
  rv: d => { S.ui.rv = d.v; refresh(); },
  zoom: () => { S.ui.zoom = !S.ui.zoom; refresh(); },
  relDeNovo: () => { const e = estado(); delete S.rel[e.mes + '|' + e.idLoja]; render(); },
  pdf: () => gerarPdf(),
  fatos: () => go('fatos'),
  saveFatos: d => {
    const item = { Mes: d.mes, Fatos: $('#ft').value.trim() };
    if ($('#ftAno')) item.AnoAnterior = parseMoney($('#ftAno').value) || '';
    if ($('#ftFlx')) item.Fluxo = $('#ftFlx').value.replace(/\D/g, '');
    adminSave('[data-act="saveFatos"]', '#ftErr', async () => { const r = await api('salvarRelatorio', { item }); S.data.lojaMes = r.lojaMes; S.ver++; }, 'Fatos relevantes salvos.');
  },
  // conta e cadastros
  recusados: () => go('recusados'),
  resolverRec: d => resolverRecusado(d.id, d.ok === '1'),
  logout: () => logout(false),
  install: () => { if (S.installEvt) { S.installEvt.prompt(); S.installEvt = null; } },
  setupGo: () => {
    const u = $('#setUrl').value.trim();
    if (!/^https:\/\/script\.google(usercontent)?\.com\/.+/.test(u)) return alerta('#setErr', 'O endereço deve começar com https://script.google.com/');
    S.apiUrl = u; persist().then(() => { S.stack = [{ v: 'login', p: {} }]; render(); loadAuditores(); });
  },
  loginGo: () => doLogin(),
  souMaster: () => { S.ui.loginMaster = true; S.ui.loginSel = ''; render(); $('#loginNome').focus(); },
  who: d => {
    if (S.ui.loginMaster) { S.ui.loginMaster = false; S.ui.loginSel = d.who; render(); }
    else { S.ui.loginSel = d.who; $$('[data-who]').forEach(b => b.setAttribute('aria-pressed', b.dataset.who === d.who)); }
    $('#senha').focus();
  },
  fotoRemover: d => salvarFoto(d.id, null),
  tema: d => { setTema(d.v); $$('[data-act="tema"]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === d.v)); },
  lojaMes: () => go('lojaMes'),
  lojaMesForm: d => go('lojaMesForm', { mes: d.v }),
  saveLojaMes: d => {
    const idLoja = $('#mLoja').value;
    if (!idLoja) return fieldErr('mLoja', 'Escolha a loja.');
    adminSave('[data-act="saveLojaMes"]', '#mErr', async () => { const r = await api('salvarLojaMes', { item: { Mes: d.mes, IdLoja: idLoja, Abre: $('#mAbre').value || '', Fecha: $('#mFecha').value || '' } }); S.data.lojaMes = r.lojaMes; S.ver++; }, 'Loja do mês salva.');
  },
  lojas: () => go('lojas'),
  lojaForm: d => go('lojaForm', { id: d.v }),
  saveLoja: d => {
    const nome = $('#lNome').value.trim(), area = $('#lArea').value.trim();
    if (!nome) return fieldErr('lNome', 'Informe o nome fantasia.');
    if (area && !/^\d{1,3}(\.?\d{3})*(,\d{1,2})?$/.test(area)) return fieldErr('lArea', 'Escreva como 62,30.');
    const loja = { IdLoja: d.id || '', NomeFantasia: nome, Contrato: $('#lContrato').value.trim(), 'Situação': grpVal('sit') || 'Ativo', Segmento: $('#lSeg').value.trim(), LUC: $('#lLuc').value.trim(), Area: area ? +area.replace(/\./g, '').replace(',', '.') : '' };
    adminSave('[data-act="saveLoja"]', '#lErr', async () => { const r = await api('salvarLoja', { loja }); const i = S.data.lojas.findIndex(l => l.IdLoja === r.loja.IdLoja); if (i >= 0) S.data.lojas[i] = r.loja; else S.data.lojas.push(r.loja); S.rel = {}; S.ver++; }, 'Loja salva.');
  },
  auditores: () => { S.audList = null; S.audErr = ''; go('auditores'); },
  audForm: d => go('audForm', { id: d.v }),
  saveAud: d => {
    const nome = $('#aNome').value.trim(), senha = $('#aSenha').value.trim();
    if (!nome) return fieldErr('aNome', 'Informe o nome.');
    if (!d.id && !senha) return fieldErr('aSenha', 'Defina uma senha.');
    if (senha && senha.length < 6) return fieldErr('aSenha', 'A senha precisa ter pelo menos 6 caracteres.');
    adminSave('[data-act="saveAud"]', '#audErr', async () => {
      const r = await api('salvarAuditor', { auditor: { id: d.id || '', nome, senha, perfil: grpVal('perfil'), situacao: grpVal('sit') } });
      const i = (S.audList || []).findIndex(a => a.id === r.auditor.id);
      if (i >= 0) S.audList[i] = r.auditor; else (S.audList = S.audList || []).push(r.auditor);
    }, 'Auditor salvo.');
  },
  desconectar: d => desconectarAparelhos(d.id),
  listas: () => go('listas'),
  saveListas: () => {
    const valores = {};
    LISTAS_INFO.forEach(([k]) => { valores[k] = areaTxt('ls_' + k); });
    adminSave('[data-act="saveListas"]', '#lsErr', async () => { const r = await api('salvarListas', { valores }); S.data.config = r.config; S.ver++; }, 'Listas salvas.');
  },
  historico: () => { go('historico'); sync({ full: true, forcar: true }); },
  haba: d => { S.ui.histAba = d.v; render(); window.scrollTo(0, 0); }
};
function limpaDup() { S.dupOk = false; const db = $('#dupBox'); if (db) db.innerHTML = ''; }

document.addEventListener('click', e => {
  const t = e.target.closest('[data-act]');
  if (!t || t.disabled) return;
  const f = ACOES[t.dataset.act]; if (f) f(t.dataset, t);
});
document.addEventListener('mouseover', e => { const b = e.target.closest && e.target.closest('.bars button'); if (b) $('.tip', b.closest('.graf')).textContent = b.dataset.t; });
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'senha') doLogin(); });
document.addEventListener('input', e => {
  const el = e.target, id = el.id;
  const c = el.closest && el.closest('.cp.invalid'); if (c) fieldErr(c.id.slice(3), '');
  if (id === 'fValor' || id === 'dValor' || id === 'ftAno') { const v = parseMoney(el.value); el.value = v == null ? '' : money(v); }   // digita os centavos, como em maquininha
  if (id === 'fNum') { const x = el.value.replace(/\D/g, '').slice(0, 12); if (x !== el.value) el.value = x; limpaDup(); }
  if (id === 'busca') { S.ui.busca = el.value; S.ui.listaLim = 0; clearTimeout(S.buscaT); S.buscaT = setTimeout(listaRefaz, 180); }
  if (el.dataset && el.dataset.resp) S.ui.resp[el.dataset.resp] = el.value;
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.id === 'swCol' || el.id === 'swQd') formSync();
  if (el.id === 'listaDia') { S.ui.listaDia = el.value || ''; S.ui.listaHora = null; S.ui.listaLim = 0; render(); }
  if (el.classList && el.classList.contains('foto-in')) { const f = el.files && el.files[0]; if (f) salvarFoto(el.dataset.id, f); el.value = ''; return; }
  if (el.id === 'dData' && el.value) { cur().p.dia = el.value; render(); }
});

window.addEventListener('online', () => { updateChrome(); sync({ full: true }); });
window.addEventListener('offline', updateChrome);
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); S.installEvt = e; });
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  checkUpdate();
  if (S.user && Date.now() - S.lastSync > 3 * 60e3) sync({ full: true });
});
setInterval(() => { if (S.user && S.queue.length) sync({ full: false }); }, 60e3);
setInterval(() => { if (S.user && document.visibilityState === 'visible' && Date.now() - S.lastSync > 5 * 60e3) sync({ full: true }); }, 60e3);

/* ============================ Início ============================ */
(async function start() {
  aplicarTema(temaAtual());
  setTimeout(() => { const sp = document.getElementById('splash'); if (sp) { sp.classList.add('out'); setTimeout(() => sp.remove(), 450); } }, 350);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    try { navigator.serviceWorker.register('sw.js'); } catch (e) { /* sem modo offline */ }
    // pede ao celular para não apagar os dados do app quando faltar espaço
    try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) { /* opcional */ }
  }
  let st = null;
  try { st = await KV.get('state'); } catch (e) { /* vazio */ }
  checkUpdate();
  if (st) { S.apiUrl = st.apiUrl || ''; S.user = st.user || null; S.data = st.data || null; S.queue = st.queue || []; S.lastSync = st.lastSync || 0; }
  try { const q = await KV.get('queue'); if (Array.isArray(q)) S.queue = q; } catch (e) { /* usa a fila do estado */ }
  const urlAntes = S.apiUrl;
  if (CFG.apiUrl) S.apiUrl = CFG.apiUrl;
  if (urlAntes && S.apiUrl && urlAntes !== S.apiUrl) {
    // o app passou a usar outra planilha: pede login de novo e não reenvia a fila sozinho
    S.user = null; S.data = null; S.lastSync = 0;
    S.queue.forEach(q => { q.error = 'Feito antes da troca de planilha. O master decide se envia ou descarta.'; q.retry = false; q.trocaPlanilha = true; });
    await KV.set('auditores', null); await persist();
  }
  rebuildFromData();
  if (!S.apiUrl) { S.stack = [{ v: 'setup', p: {} }]; return render(); }
  try { S.fotos = (await KV.get('fotos')) || {}; S.loginExtras = (await KV.get('loginExtras')) || []; S.rasc = (await KV.get('rasc')) || null; } catch (e) { /* sem cache */ }
  if (!S.user) { S.stack = [{ v: 'login', p: {} }]; render(); return loadAuditores(); }
  S.stack = [{ v: inicioPerfil(), p: {} }];
  render();
  sync({ full: true });
})();

