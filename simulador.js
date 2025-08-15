// simulador.js - Código base do simulador de arrancada 201m
// 100% client-side, sem backend próprio

// Utilidades para localStorage
function salvarVeiculos(veiculos) {
  localStorage.setItem('veiculos201m', JSON.stringify(veiculos));
}
function carregarVeiculos() {
  return JSON.parse(localStorage.getItem('veiculos201m') || '[]');
}

// Estado global simples
let veiculos = carregarVeiculos();
let editandoIdx = null;
let selecionados = [];
let replayData = null;

// --- UI: Tabs ---
function mostrarTab(tab) {
  document.getElementById('main-garagem').style.display = tab === 'garagem' ? '' : 'none';
  document.getElementById('main-simulador').style.display = tab === 'simulador' ? '' : 'none';
  document.getElementById('main-config').style.display = tab === 'config' ? '' : 'none';
  document.getElementById('tab-garagem').classList.toggle('active', tab === 'garagem');
  document.getElementById('tab-simulador').classList.toggle('active', tab === 'simulador');
  document.getElementById('tab-config').classList.toggle('active', tab === 'config');
  if(tab === 'simulador') renderSimuladorSelecao();
}
document.getElementById('tab-garagem').onclick = () => mostrarTab('garagem');
document.getElementById('tab-simulador').onclick = () => mostrarTab('simulador');
document.getElementById('tab-config').onclick = () => mostrarTab('config');

// --- Garagem: CRUD ---
function renderGaragem() {
  const tbody = document.getElementById('tabela-veiculos');
  tbody.innerHTML = '';
  veiculos.forEach((v, i) => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${v.imagem ? `<img src="${v.imagem}" class="car-img-preview"/>` : ''}</td>
      <td>${v.nome}</td>
      <td>${v.potencia}</td>
      <td>${v.peso}</td>
      <td>${v.arrasto}</td>
      <td>${v.aderencia}</td>
      <td>
        <button class="btn btn-sm btn-primary me-1" onclick="editarVeiculo(${i})">Editar</button>
        <button class="btn btn-sm btn-danger" onclick="removerVeiculo(${i})">Excluir</button>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function editarVeiculo(idx) {
  const v = veiculos[idx];
  // Carregar tipo e pressão do pneu
  if (document.getElementById('input-tipo-pneu'))
    document.getElementById('input-tipo-pneu').value = v.tipoPneu || 'rua';
  if (document.getElementById('input-pressao-pneu'))
    document.getElementById('input-pressao-pneu').value = v.pressaoPneu || 32;
  editandoIdx = idx;
  document.getElementById('input-categoria').value = v.categoria || '';
  document.getElementById('input-nome').value = v.nome;
  document.getElementById('input-potencia').value = v.potencia;
  document.getElementById('input-peso').value = v.peso;
  document.getElementById('input-cd').value = v.cd !== undefined ? v.cd : '';
  document.getElementById('input-area').value = v.area !== undefined ? v.area : '';
  document.getElementById('input-aderencia').value = v.aderencia;
  if(v.imagem) {
    document.getElementById('preview-imagem').src = v.imagem;
    document.getElementById('preview-imagem').style.display = '';
  } else {
    document.getElementById('preview-imagem').style.display = 'none';
  }
  // Carregar marchas do veículo se houver
  if (v.marchas && Array.isArray(v.marchas)) {
    marchasEditor = JSON.parse(JSON.stringify(v.marchas));
  } else {
    marchasEditor = [
      { rel: 3.2, maxRpm: 7000 },
      { rel: 2.0, maxRpm: 7000 },
      { rel: 1.3, maxRpm: 7000 }
    ];
  }
  renderMarchasEditor();
  new bootstrap.Modal(document.getElementById('modalVeiculo')).show();
}

function removerVeiculo(idx) {
  if(confirm('Remover este veículo?')) {
    veiculos.splice(idx,1);
    salvarVeiculos(veiculos);
    renderGaragem();
    renderSimuladorSelecao();
  }
}

// --- Modal de cadastro ---
// --- Curva de Potência x RPM ---
let curvaPotencia = [
  { rpm: 1000, pot: 20 },
  { rpm: 2000, pot: 40 },
  { rpm: 3000, pot: 60 },
  { rpm: 4000, pot: 80 },
  { rpm: 5000, pot: 100 },
  { rpm: 6000, pot: 90 },
  { rpm: 7000, pot: 70 }
];

// --- Editor de Marchas ---
let marchasEditor = [
  { rel: 3.2, maxRpm: 7000 },
  { rel: 2.0, maxRpm: 7000 },
  { rel: 1.3, maxRpm: 7000 }
];

// Categorias de veículo e defaults
const categoriasVeiculo = {
  hatch:    { cd: 0.32, area: 2.1, aderencia: 0.95 },
  sedan:    { cd: 0.28, area: 2.2, aderencia: 0.95 },
  suv:      { cd: 0.36, area: 2.6, aderencia: 0.90 },
  competicao: { cd: 0.23, area: 2.0, aderencia: 1.60 },
  dragster: { cd: 0.31, area: 1.3, aderencia: 2.10 }
};

// Tabelas de referência para pneus
const MU_BASE = {
  asfalto_frio:   { rua: 0.90, semi_slick: 1.10, drag_radial: 1.30, slick: 1.30 },
  asfalto_quente: { rua: 0.95, semi_slick: 1.20, drag_radial: 1.50, slick: 1.50 },
  pista_regular:  { rua: 1.00, semi_slick: 1.30, drag_radial: 1.80, slick: 1.60 },
  pista_tratada:  { rua: 1.10, semi_slick: 1.40, drag_radial: 2.00, slick: 2.10 }
};
const TIRE_TYPES = {
  rua:        { nome: 'Rua (radial)', Topt: '30–60°C', slip: '6–10%', PoptPsi: 32, kp: 0.01, muCaps: [0.40, 2.00] },
  semi_slick: { nome: 'Semi-slick',   Topt: '40–80°C', slip: '6–9%',  PoptPsi: 28, kp: 0.01, muCaps: [0.40, 2.10] },
  drag_radial:{ nome: 'Drag radial',  Topt: '55–100°C', slip: '8–12%', PoptPsi: 18, kp: 0.012, muCaps: [0.40, 2.20] },
  slick:      { nome: 'Slick',        Topt: '60–110°C', slip: '10–14%',PoptPsi: 13, kp: 0.012, muCaps: [0.40, 2.20] }
};

function sugerirMu(piso, tipoPneu) {
  return MU_BASE[piso]?.[tipoPneu] ?? 1.0;
}
function fPress(Psi, PoptPsi, kp, min=0.90, max=1.12){
  const f = 1 + kp * (PoptPsi - Psi);
  return Math.max(min, Math.min(max, f));
}

function atualizarDicasPneu() {
  const tipo = document.getElementById('input-tipo-pneu').value;
  const t = TIRE_TYPES[tipo];
  if (!t) return;
  document.getElementById('dica-tipo-pneu').innerText = `T óptima: ${t.Topt}, slip ótimo: ${t.slip}`;
  document.getElementById('dica-pressao-pneu').innerText = `Ótima: ${t.PoptPsi} psi`;
}

function sugerirMuUI() {
  const tipo = document.getElementById('input-tipo-pneu').value;
  const piso = document.getElementById('input-piso') ? document.getElementById('input-piso').value : 'asfalto_quente';
  const mu = sugerirMu(piso, tipo);
  document.getElementById('dica-mu-pneu').innerText = `Sugestão para piso: ${mu}`;
  const ader = document.getElementById('input-aderencia');
  if (ader && (!ader.value || ader.value === '0')) ader.value = mu;
}

if (document.getElementById('input-tipo-pneu')) {
  document.getElementById('input-tipo-pneu').addEventListener('change', function(){
    atualizarDicasPneu();
    sugerirMuUI();
  });
}
if (document.getElementById('input-pressao-pneu')) {
  document.getElementById('input-pressao-pneu').addEventListener('input', function(){
    atualizarDicasPneu();
  });
}
if (document.getElementById('input-piso')) {
  document.getElementById('input-piso').addEventListener('change', function(){
    sugerirMuUI();
  });
}
if (document.getElementById('modalVeiculo')) {
  document.getElementById('modalVeiculo').addEventListener('show.bs.modal', function(){
    setTimeout(()=>{
      atualizarDicasPneu();
      sugerirMuUI();
    }, 100);
  });
}

// Preencher Cd, A e µ ao selecionar categoria
if (document.getElementById('input-categoria')) {
  document.getElementById('input-categoria').addEventListener('change', function() {
    if (this.value === 'personalizado' || this.value === '') {
      // Não preenche nada, deixa para o usuário
      document.getElementById('input-cd').value = '';
      document.getElementById('input-area').value = '';
      document.getElementById('input-aderencia').value = '';
    } else {
      const cat = categoriasVeiculo[this.value];
      if (cat) {
        document.getElementById('input-cd').value = cat.cd;
        document.getElementById('input-area').value = cat.area;
        document.getElementById('input-aderencia').value = cat.aderencia;
      }
    }
  });
}

// Função para calcular diâmetro total da roda a partir da string do pneu
function calcularDiametroRoda(pneuStr) {
  // Aceita formatos como 205/55R16, 235/35ZR19, 195/65R15
  if (!pneuStr) return 0.62; // valor padrão
  const regex = /^(\d{3})\/(\d{2})\s*[A-Z]*R(\d{2})/i;
  const match = pneuStr.replace(/\s+/g,'').match(regex);
  if (!match) return 0.62;
  const largura = parseInt(match[1],10); // mm
  const perfil = parseInt(match[2],10); // ex: 55
  const aro = parseInt(match[3],10); // polegadas
  // Altura do flanco (mm)
  const alturaFlanco = largura * (perfil / 100);
  // Altura total dos flancos (mm)
  const alturaTotalFlancos = alturaFlanco * 2;
  // Altura do aro (mm)
  const alturaAro = aro * 25.4;
  // Diâmetro total (mm)
  const diametroTotal = alturaTotalFlancos + alturaAro;
  // Diâmetro total (mm)
  return Math.round(diametroTotal); // Retorna em mm para exibição, mas converte para metros nos cálculos
}

// Atualizar info de diâmetro ao digitar pneu (se campo existir)
if (document.getElementById('input-pneu')) {
  document.getElementById('input-pneu').addEventListener('input', function() {
    const diam = calcularDiametroRoda(this.value);
    if (document.getElementById('diametro-roda-info')) {
      document.getElementById('diametro-roda-info').innerText = diam ? `Diâmetro total: ${(diam/10).toFixed(1)} cm` : '';
    }
  });
}

function renderMarchasEditor() {
  const area = document.getElementById('marchas-editor');
  if (!area) return;
  area.innerHTML = '';
  // Obter valores atuais de diferencial, pneu e diâmetro
  let diferencial = 3.5;
  let diametroRoda = 62; // padrão em cm
  try {
    const difEl = document.getElementById('input-diferencial');
    if (difEl) diferencial = Number(difEl.value);
    const pneuEl = document.getElementById('input-pneu');
    if (pneuEl) diametroRoda = calcularDiametroRoda(pneuEl.value); // em mm
  } catch(e) {}
  // Converter para metros para os cálculos
  let diametroRodaM = diametroRoda / 1000;
  // Forçar atualização do diametroRoda ao mudar o campo de pneu
  if (document.getElementById('input-pneu')) {
    document.getElementById('input-pneu').oninput = renderMarchasEditor;
  }

  let velocidades = [];
  marchasEditor.forEach((m, i) => {
    // v_max (km/h) = (pi * diametro_roda_m * rpm_max) / (rel_marcha * rel_dif * 60) * 3.6
    let v = 0;
    if (m.rel > 0 && diferencial > 0 && diametroRoda > 0) {
      let diametroRodaM = diametroRoda / 1000; // mm para metros
      v = (Math.PI * diametroRodaM * m.maxRpm) / (m.rel * diferencial * 60) * 3.6;
    }
    velocidades.push(v);
    const row = document.createElement('div');
    row.className = 'd-flex align-items-center mb-1';
    row.innerHTML = `
      <span class="me-1">${i+1}ª</span>
      <input type="number" class="form-control form-control-sm me-1" style="width:100px" min="0.5" step="0.0001" value="${m.rel.toFixed(4)}" data-idx="${i}" data-type="rel">
      <input type="number" class="form-control form-control-sm me-1" style="width:90px" min="1000" step="100" value="${m.maxRpm}" data-idx="${i}" data-type="maxRpm">
      <span class="badge bg-info text-dark ms-1" style="min-width:90px">${v>0?v.toFixed(1)+' km/h':'-'}</span>
      <button type="button" class="btn btn-sm btn-danger ms-1" data-idx="${i}" data-type="del">X</button>
    `;
    area.appendChild(row);
  });
  // Atualizar info geral de velocidades
  if (document.getElementById('marchas-velocidades-info')) {
    document.getElementById('marchas-velocidades-info').innerText =
      velocidades.length ? 'Velocidade máxima teórica por marcha: ' + velocidades.map((v,i)=>`${i+1}ª: ${v>0?v.toFixed(1)+' km/h':'-'}`).join(' | ') : '';
  }
  // Eventos
  area.querySelectorAll('input').forEach(inp => {
    inp.onchange = function() {
      const idx = Number(this.dataset.idx);
  if (this.dataset.type === 'rel') marchasEditor[idx].rel = parseFloat(Number(this.value).toFixed(4));
      if (this.dataset.type === 'maxRpm') marchasEditor[idx].maxRpm = Number(this.value);
      renderMarchasEditor();
    };
  });
  // Atualizar ao vivo ao mudar diferencial ou pneu
  if (document.getElementById('input-diferencial')) {
    document.getElementById('input-diferencial').oninput = renderMarchasEditor;
  }
  if (document.getElementById('input-pneu')) {
    document.getElementById('input-pneu').oninput = renderMarchasEditor;
  }
  area.querySelectorAll('button[data-type="del"]').forEach(btn => {
    btn.onclick = function() {
      const idx = Number(this.dataset.idx);
      if (marchasEditor.length > 1) {
        marchasEditor.splice(idx, 1);
        renderMarchasEditor();
      }
    };
  });
}

document.getElementById('btn-add-marcha').onclick = function() {
  let last = marchasEditor[marchasEditor.length-1];
  marchasEditor.push({ rel: last ? (last.rel*0.7).toFixed(2)*1 : 1.0, maxRpm: last ? last.maxRpm : 7000 });
  renderMarchasEditor();
};

function renderCurvaPotenciaEditor() {
  const area = document.getElementById('curva-potencia-editor');
  area.innerHTML = '';
  curvaPotencia.sort((a,b)=>a.rpm-b.rpm);
  curvaPotencia.forEach((p,i)=>{
    const row = document.createElement('div');
    row.className = 'd-flex align-items-center mb-1';
    row.innerHTML = `
      <input type="number" class="form-control form-control-sm me-1" style="width:90px" min="500" step="100" value="${p.rpm}" data-idx="${i}" data-type="rpm">
      <input type="number" class="form-control form-control-sm me-1" style="width:90px" min="0" value="${p.pot}" data-idx="${i}" data-type="pot">
      <button type="button" class="btn btn-sm btn-danger" data-idx="${i}" data-type="del">X</button>
    `;
    area.appendChild(row);
  });
  // Eventos
  area.querySelectorAll('input').forEach(inp=>{
    inp.onchange = function(){
      const idx = Number(this.dataset.idx);
      if(this.dataset.type==='rpm') curvaPotencia[idx].rpm = Number(this.value);
      if(this.dataset.type==='pot') curvaPotencia[idx].pot = Number(this.value);
      renderCurvaPotenciaEditor();
    };
  });
  area.querySelectorAll('button[data-type="del"]').forEach(btn=>{
    btn.onclick = function(){
      const idx = Number(this.dataset.idx);
      curvaPotencia.splice(idx,1);
      renderCurvaPotenciaEditor();
    };
  });
}

document.getElementById('btn-add-ponto').onclick = function() {
  let last = curvaPotencia[curvaPotencia.length-1];
  curvaPotencia.push({ rpm: (last ? last.rpm+500 : 1000), pot: (last ? last.pot : 10) });
  renderCurvaPotenciaEditor();
};

document.getElementById('input-imagem').onchange = function(e) {
  const file = e.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = function(ev) {
    document.getElementById('preview-imagem').src = ev.target.result;
    document.getElementById('preview-imagem').style.display = '';
    document.getElementById('preview-imagem').dataset.base64 = ev.target.result;
  };
  reader.readAsDataURL(file);
};

document.getElementById('form-veiculo').onsubmit = function(e) {
  e.preventDefault();
  const pneuStr = document.getElementById('input-pneu').value;
  const diametroRoda = calcularDiametroRoda(pneuStr);
  const v = {
    categoria: document.getElementById('input-categoria').value,
    nome: document.getElementById('input-nome').value,
    potencia: Number(document.getElementById('input-potencia').value),
    peso: Number(document.getElementById('input-peso').value),
    cd: Number(document.getElementById('input-cd').value),
    area: Number(document.getElementById('input-area').value),
    arrasto: Number(document.getElementById('input-cd').value) * Number(document.getElementById('input-area').value),
    aderencia: Number(document.getElementById('input-aderencia').value),
    tipoPneu: document.getElementById('input-tipo-pneu') ? document.getElementById('input-tipo-pneu').value : 'rua',
    pressaoPneu: document.getElementById('input-pressao-pneu') ? Number(document.getElementById('input-pressao-pneu').value) : 32,
    imagem: document.getElementById('preview-imagem').style.display !== 'none' ? document.getElementById('preview-imagem').src : '',
    potenciaRPM: JSON.parse(JSON.stringify(curvaPotencia)),
    marchas: JSON.parse(JSON.stringify(marchasEditor)),
    diferencial: Number(document.getElementById('input-diferencial').value),
    pneu: pneuStr,
    diametroRoda: diametroRoda
  };
  if(editandoIdx !== null) {
    veiculos[editandoIdx] = v;
    editandoIdx = null;
  } else {
    veiculos.push(v);
  }
  salvarVeiculos(veiculos);
  renderGaragem();
  renderSimuladorSelecao();
  bootstrap.Modal.getInstance(document.getElementById('modalVeiculo')).hide();
  this.reset();
  document.getElementById('preview-imagem').style.display = 'none';
  curvaPotencia = [
    { rpm: 1000, pot: 20 },
    { rpm: 2000, pot: 40 },
    { rpm: 3000, pot: 60 },
    { rpm: 4000, pot: 80 },
    { rpm: 5000, pot: 100 },
    { rpm: 6000, pot: 90 },
    { rpm: 7000, pot: 70 }
  ];
  renderCurvaPotenciaEditor();
};

document.getElementById('modalVeiculo').addEventListener('show.bs.modal', function(){
  // Se for edição, carrega curva do veículo
  if(editandoIdx!==null && veiculos[editandoIdx].potenciaRPM) {
    curvaPotencia = JSON.parse(JSON.stringify(veiculos[editandoIdx].potenciaRPM));
  } else {
    curvaPotencia = [
      { rpm: 1000, pot: 20 },
      { rpm: 2000, pot: 40 },
      { rpm: 3000, pot: 60 },
      { rpm: 4000, pot: 80 },
      { rpm: 5000, pot: 100 },
      { rpm: 6000, pot: 90 },
      { rpm: 7000, pot: 70 }
    ];
  }
  renderCurvaPotenciaEditor();

  // Carregar marchas do veículo se houver
  if(editandoIdx!==null && veiculos[editandoIdx].marchas) {
    marchasEditor = JSON.parse(JSON.stringify(veiculos[editandoIdx].marchas));
  } else {
    marchasEditor = [
      { rel: 3.2, maxRpm: 7000 },
      { rel: 2.0, maxRpm: 7000 },
      { rel: 1.3, maxRpm: 7000 }
    ];
  }
  renderMarchasEditor();
});

document.getElementById('modalVeiculo').addEventListener('hidden.bs.modal', function(){
  editandoIdx = null;
  document.getElementById('form-veiculo').reset();
  document.getElementById('preview-imagem').style.display = 'none';
});

// --- GPT Placeholder ---
document.getElementById('btn-gpt').onclick = function() {
  alert('Integração GPT não implementada neste exemplo.');
};

// --- Simulador: Seleção de veículos ---
function renderSimuladorSelecao() {
  const area = document.getElementById('simulador-veiculos');
  area.innerHTML = '';
  veiculos.forEach((v, i) => {
    const div = document.createElement('div');
    div.className = 'col-md-3 mb-2';
    div.innerHTML = `
      <div class="card car-row ${selecionados.includes(i) ? 'selected' : ''}" style="cursor:pointer;" onclick="toggleSelecionado(${i})">
        ${v.imagem ? `<img src="${v.imagem}" class="card-img-top" style="object-fit:cover;height:40px;"/>` : ''}
        <div class="card-body p-2">
          <h6 class="card-title mb-1">${v.nome}</h6>
          <small>${v.potencia} cv, ${v.peso} kg</small>
        </div>
      </div>
    `;
    area.appendChild(div);
  });
}

window.toggleSelecionado = function(idx) {
  if(selecionados.includes(idx)) {
    selecionados = selecionados.filter(i => i !== idx);
  } else if(selecionados.length < 4) {
    selecionados.push(idx);
  }
  renderSimuladorSelecao();
};

// --- Simulação: Física e Canvas ---
function iniciarCorrida() {
  if(selecionados.length === 0) {
    alert('Selecione pelo menos um veículo.');
    return;
  }
  // Parâmetros do ambiente
  const temp = Number(document.getElementById('input-temp').value);
  const vento = Number(document.getElementById('input-vento').value);
  const piso = document.getElementById('input-piso').value;
  // Densidade do ar simplificada
  const rho = 1.225 * (273/(273+temp));
  // Coeficiente de atrito do piso (mantido para compatibilidade, mas agora usamos µ dinâmico)
  const pisoGrip = {asfalto_frio:0.85, asfalto_quente:1.0, pista_tratada:1.2}[piso] || 1.0;
  // Dados dos carros
  const carros = selecionados.map(i => ({...veiculos[i]}));
  // Corrigir aderência de cada carro usando tipoPneu e pressaoPneu
  carros.forEach(c => {
    // µ base sugerido para o tipo de pneu e piso
    const tipo = c.tipoPneu || 'rua';
    const press = c.pressaoPneu || 32;
    const tRef = TIRE_TYPES[tipo] || TIRE_TYPES['rua'];
    const muBase = MU_BASE[piso]?.[tipo] || 1.0;
    // Correção por pressão
    const fPressao = fPress(press, tRef.PoptPsi, tRef.kp);
    c.aderencia = +(muBase * fPressao).toFixed(3);
  });
  // Estado da simulação
  let t = 0, dt = 0.01, fim = false;
  const pos = carros.map(_=>0), vel = carros.map(_=>0), tempos = carros.map(_=>({rt:0,t60:0,t100:0,tf:0,vf:0}));
  // Estado de física avançada
  const vRoda = carros.map(_=>0); // velocidade angular da roda (m/s)
  const tempPneu = carros.map(_=>25); // temperatura inicial do pneu (°C)
  // Marchas: usar as customizadas do veículo, ou padrão se não houver
  const marchasArr = carros.map(c => (c.marchas && Array.isArray(c.marchas) && c.marchas.length > 0)
    ? c.marchas
    : [
        { rel: 3.2, maxRpm: 7000 },
        { rel: 2.0, maxRpm: 7000 },
        { rel: 1.3, maxRpm: 7000 }
      ]
  );
  const diferenciais = carros.map(c => c.diferencial !== undefined ? c.diferencial : 3.5);
  // Sempre recalcular o diâmetro do pneu a partir da string do campo, para garantir fidelidade
  const diametrosRoda = carros.map((c, idx) => {
    // Se o campo de pneu existe e está visível, usa o valor do input
    let diam = c.diametroRoda;
    if (document.getElementById('input-pneu') && idx === 0) {
      diam = calcularDiametroRoda(document.getElementById('input-pneu').value);
    } else if (c.pneu) {
      diam = calcularDiametroRoda(c.pneu);
    }
    // Converter para metros para os cálculos
    return diam !== undefined ? (diam/1000) : 0.62;
  });
  // Estado de marcha e rpm para cada carro
  const marchaAtual = carros.map(_=>0);
  const rpmAtual = carros.map(_=>1000);
  // RT aleatório (0.2~0.5s)
  carros.forEach((c,i)=>{ tempos[i].rt = +(0.2+Math.random()*0.3).toFixed(3); });
  // Canvas
  const canvas = document.getElementById('pista-canvas');
  const ctx = canvas.getContext('2d');
  // Imagens
  const imgs = carros.map(c=>{
    if(!c.imagem) return null;
    const img = new window.Image();
    img.src = c.imagem;
    return img;
  });

  // Função para interpolar potência pela curva
  function potenciaPorRpm(curva, rpm) {
    if(!curva || curva.length===0) return 0;
    curva = curva.slice().sort((a,b)=>a.rpm-b.rpm);
    if(rpm <= curva[0].rpm) return curva[0].pot;
    if(rpm >= curva[curva.length-1].rpm) return curva[curva.length-1].pot;
    for(let i=1;i<curva.length;i++) {
      if(rpm < curva[i].rpm) {
        const x0 = curva[i-1].rpm, y0 = curva[i-1].pot;
        const x1 = curva[i].rpm, y1 = curva[i].pot;
        return y0 + (y1-y0)*(rpm-x0)/(x1-x0);
      }
    }
    return curva[curva.length-1].pot;
  }

  // Simulação
  function frame() {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    // Desenha pista
    ctx.fillStyle = '#444';
    ctx.fillRect(40,20,620,180);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.strokeRect(40,20,620,180);
    // Marcas
    [18.288,100,201].forEach(m=>{
      const x = 40 + m/201*620;
      ctx.beginPath(); ctx.moveTo(x,20); ctx.lineTo(x,200); ctx.stroke();
    });
    // Carros
    carros.forEach((c,i)=>{
      // Só anda após RT
      if(t>=tempos[i].rt && pos[i]<201) {
        // Física detalhada de arrancada
        const m = c.peso;
        const v = vel[i];
        const g = 9.81;
        const mu = c.aderencia;
        const marchas = marchasArr[i];
        const relFinal = diferenciais[i];
        const diametroRoda = diametrosRoda[i];
        const rel = marchas[marchaAtual[i]].rel * relFinal;
        // 1. Calcular rpm e torque na roda
        // vRoda[i] = velocidade da roda motriz (m/s), pode ser > v se houver slip
        // rpm roda = vRoda/(pi*d)*60
        let rpmRoda = vRoda[i]/(Math.PI*diametroRoda)*60;
        // rpm motor = rpm roda * rel
        let rpm = rpmRoda * rel;
        rpm = Math.max(1000, Math.min(rpm, marchas[marchaAtual[i]].maxRpm));
        rpmAtual[i] = rpm;
        // Potência e torque instantâneo do motor
        const P = potenciaPorRpm(c.potenciaRPM||[], rpm)*735.5; // cv->W
        const Tmotor = P/(rpm/60*2*Math.PI+1e-6); // torque motor (Nm)
        // Torque na roda (após transmissão)
        const Ttrans = Tmotor * rel * 0.92; // eficiência transmissão aumentada (0.92)
        // Força disponível na roda motriz
        const Fw = Ttrans/(diametroRoda/2);
        // 2. Transferência de carga para eixo motriz (ajustada)
        // dW = m*a*hCG/L, hCG=0.46m, L=2.40m (ligeiro ajuste)
        const hCG = 0.46, L = 2.40;
        let a_est = (typeof frame.lastA !== 'undefined') ? frame.lastA : 0.7;
        const Wstatic = m*g*0.65; // peso estático eixo motriz (dianteiro: 65%)
        const dW = m*a_est*hCG/L;
        const Wz = Wstatic + dW;
        // 3. Força máxima de tração (aderência)
        let muStart = mu;
        if (pos[i] < 7) muStart *= 1.40; // 40% a mais nos primeiros 7m
        const Fmax = muStart * Wz;
        // 4. Slip: se Fw > Fmax, ocorre patinagem
        let slip = 0;
        let Ftrac = Fw;
        if(Fw > Fmax) {
          slip = Math.min(1, (Fw-Fmax)/Fmax);
          let penal = (pos[i] < 7) ? 0.02 : 0.18;
          Ftrac = Fmax * (1-penal*slip);
          vRoda[i] += (Fw-Fmax)/m*dt*0.6;
        } else {
          // Alinhar vRoda ao RPM do motor e relação de transmissão
          vRoda[i] = (rpm / (rel * 60)) * (Math.PI * diametroRoda);
        }
        // 5. Resistências
        const Fdrag = 0.5*rho*c.arrasto*v*v;
        const Frol = 0.015*m*g;
        // 6. Aceleração
        const a = (Ftrac-Fdrag-Frol)/m;
        frame.lastA = a;
        vel[i] += a*dt;
        if(vel[i]<0) vel[i]=0;
        pos[i] += vel[i]*dt;
        // 7. Troca de marcha
        if(rpm >= marchas[marchaAtual[i]].maxRpm && marchaAtual[i]<marchas.length-1) {
          marchaAtual[i]++;
          // Queda momentânea de aceleração
          vel[i] *= 0.98;
        }
        // 8. Tempos parciais
        if(!tempos[i].t60 && pos[i]>=18.288) tempos[i].t60 = +(t-tempos[i].rt).toFixed(3);
        if(!tempos[i].t100 && pos[i]>=100) tempos[i].t100 = +(t-tempos[i].rt).toFixed(3);
        if(!tempos[i].tf && pos[i]>=201) {
          tempos[i].tf = +(t-tempos[i].rt).toFixed(3);
          tempos[i].vf = +(vel[i]*3.6).toFixed(1);
        }
      }
      // Desenha carro
      const y = 40 + i*40;
      const x = 40 + Math.min(pos[i],201)/201*620;
      if(imgs[i]) ctx.drawImage(imgs[i],x-20,y-10,40,20);
      else {
        ctx.fillStyle = ['#f00','#0f0','#00f','#ff0'][i%4];
        ctx.fillRect(x-20,y-10,40,20);
      }
      ctx.fillStyle = '#000000ff';
      ctx.font = '12px sans-serif';
      ctx.fillText(c.nome+` M${marchaAtual[i]+1} ${Math.round(rpmAtual[i])}rpm`,x-20,y-15);
    });
    // Telemetria
    let html = '';
    carros.forEach((c,i)=>{
      html += `<b>${c.nome}</b> | RT: ${tempos[i].rt}s | 60ft: ${tempos[i].t60||'-'} | 100m: ${tempos[i].t100||'-'} | 201m: ${tempos[i].tf||'-'} | Vfinal: ${tempos[i].vf||'-'} km/h | M: ${marchaAtual[i]+1} | RPM: ${Math.round(rpmAtual[i])}<br>`;
    });
    document.getElementById('painel-telemetria').innerHTML = html;
    // Fim?
    if(carros.every((c,i)=>pos[i]>=201)) {
      fim = true;
      document.getElementById('btn-replay').disabled = false;
      // Ranking local
      let ranking = JSON.parse(localStorage.getItem('ranking201m')||'[]');
      carros.forEach((c,i)=>{
        ranking.push({nome:c.nome, tempo:tempos[i].tf, data:Date.now()});
      });
      ranking = ranking.filter(r=>!!r.tempo).sort((a,b)=>a.tempo-b.tempo).slice(0,10);
      localStorage.setItem('ranking201m',JSON.stringify(ranking));
      return;
    }
    if(!fim) {
      t+=dt;
      requestAnimationFrame(frame);
    }
  }
  document.getElementById('btn-replay').disabled = true;
  frame();
}

document.getElementById('btn-iniciar').onclick = iniciarCorrida;
document.getElementById('btn-replay').onclick = iniciarCorrida;

// --- Configurações ---
document.getElementById('btn-reset').onclick = function() {
  if(confirm('Resetar todos os dados?')) {
    localStorage.clear();
    veiculos = [];
    renderGaragem();
    renderSimuladorSelecao();
    document.getElementById('painel-telemetria').innerHTML = '';
  }
};

document.getElementById('input-tema').onchange = function() {
  document.body.classList.toggle('bg-dark', this.value==='escuro');
  document.body.classList.toggle('text-light', this.value==='escuro');
};

document.getElementById('input-unidades').onchange = function() {
  alert('Conversão de unidades não implementada neste exemplo.');
};

// --- Inicialização ---
renderGaragem();
mostrarTab('garagem');
