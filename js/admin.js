/**
 * admin.js — Painel administrativo
 * Dashboard KPIs, gráficos, tabela de pedidos, catálogo, formulário de produto
 * Depende de: db.js, store.js (CATS, ICONS, renderProducts, showPage)
 */

/* ── Dados de gráficos (estáticos — substituir por cálculo real se necessário) ── */
const salesData = [
  { day: 'Seg', val: 380 }, { day: 'Ter', val: 520 }, { day: 'Qua', val: 310 },
  { day: 'Qui', val: 690 }, { day: 'Sex', val: 840 }, { day: 'Sáb', val: 1120 }, { day: 'Dom', val: 430 },
];

const catData = [
  { cat: 'Cães',         pct: 38, color: '#E8610A' },
  { cat: 'Gatos',        pct: 22, color: '#f59e0b' },
  { cat: 'Medicamentos', pct: 20, color: '#3b82f6' },
  { cat: 'Higiene',      pct: 11, color: '#10b981' },
  { cat: 'Agro',         pct:  6, color: '#8b5cf6' },
  { cat: 'Pássaros',     pct:  3, color: '#ec4899' },
];

/* ── Estado da aba de produtos ── */
let selectedIcon      = ICONS[0]; // ICONS vem de store.js
let selectedImageData = null;
let pendingDeleteId   = null;
let editingStockId    = null;

/* ═══════════════════════════════════════════════
   NAVEGAÇÃO DO PAINEL
   ═══════════════════════════════════════════════ */

/** Troca a aba ativa no painel admin e renderiza o conteúdo correspondente. */
function switchAdminTab(name, el) {
  ['dashboard', 'products', 'orders'].forEach(t => {
    document.getElementById('tab-' + t).style.display = 'none';
  });
  document.querySelectorAll('.admin-tab').forEach(t => t.classList.remove('admin-tab--active'));
  document.getElementById('tab-' + name).style.display = 'block';
  el.classList.add('admin-tab--active');
  if (name === 'orders') renderOrdersTable();
}

/* ═══════════════════════════════════════════════
   INICIALIZAÇÃO DO PAINEL
   ═══════════════════════════════════════════════ */

/** Carrega todos os KPIs, gráficos e listas ao entrar no painel. */
function initAdmin() {
  const allOrders   = dbGetOrders();
  const allProducts = dbGetProducts();
  const paidOrders  = allOrders.filter(o => o.status === 'Pago');
  const totalRev    = paidOrders.reduce((s, o) => s + o.total, 0);

  document.getElementById('kpi-revenue').textContent  = 'R$ ' + totalRev.toFixed(2).replace('.', ',');
  document.getElementById('kpi-orders').textContent   = allOrders.length;
  document.getElementById('kpi-products').textContent = allProducts.length;
  document.getElementById('kpi-ticket').textContent   = 'R$ ' + (totalRev / Math.max(paidOrders.length, 1)).toFixed(2).replace('.', ',');

  _updateStorageBar();
  renderBarChart();
  renderDonut();
  renderOrdersBody();
  renderAdminProducts();
  buildIconPicker();
}

/** Atualiza a barra de uso do localStorage no header do admin. */
function _updateStorageBar() {
  const bar = document.getElementById('dbStorageBar');
  if (!bar) return;
  const kb  = parseFloat(dbStorageUsage());
  const pct = Math.min(100, (kb / 5000) * 100);
  bar.style.width = pct + '%';
  document.getElementById('dbStorageKb').textContent = kb + ' KB / ~5 MB';
}

/* ═══════════════════════════════════════════════
   DASHBOARD — gráficos
   ═══════════════════════════════════════════════ */

/** Renderiza o gráfico de barras de vendas dos últimos 7 dias. */
function renderBarChart() {
  const max = Math.max(...salesData.map(d => d.val));
  document.getElementById('salesBarChart').innerHTML = salesData.map(d => `
    <div class="bar-wrap">
      <div class="bar__val">R$${d.val}</div>
      <div style="flex:1;display:flex;align-items:flex-end;width:100%">
        <div class="bar" style="height:${Math.round((d.val / max) * 100)}%"></div>
      </div>
      <div class="bar__label">${d.day}</div>
    </div>`).join('');
}

/** Renderiza o gráfico de rosca de vendas por categoria. */
function renderDonut() {
  const svg = document.getElementById('donutSvg');
  const leg = document.getElementById('donutLegend');
  const cx = 55, cy = 55, r = 40;
  let start = -Math.PI / 2;
  let paths = '';

  catData.forEach(d => {
    const angle = (d.pct / 100) * 2 * Math.PI;
    const x1 = cx + r * Math.cos(start), y1 = cy + r * Math.sin(start);
    const x2 = cx + r * Math.cos(start + angle), y2 = cy + r * Math.sin(start + angle);
    paths += `<path d="M${cx},${cy} L${x1},${y1} A${r},${r} 0 ${angle > Math.PI ? 1 : 0},1 ${x2},${y2} Z" fill="${d.color}" opacity=".85"/>`;
    start += angle;
  });

  svg.innerHTML  = paths + `<circle cx="${cx}" cy="${cy}" r="22" fill="#fff"/>`;
  leg.innerHTML  = catData.map(d => `
    <div class="legend-item">
      <div class="legend-dot" style="background:${d.color}"></div>
      <span>${d.cat} <b>${d.pct}%</b></span>
    </div>`).join('');
}

/* ═══════════════════════════════════════════════
   PEDIDOS — tabelas
   ═══════════════════════════════════════════════ */

/** Renderiza os 10 pedidos mais recentes no dashboard. */
function renderOrdersBody() {
  const allOrders = dbGetOrders();
  document.getElementById('ordersBody').innerHTML = allOrders.slice(0, 10).map(o => `
    <tr>
      <td style="font-weight:600;color:#E8610A">${o.id}</td>
      <td>${o.client}</td>
      <td style="color:#666;font-size:12px">${o.items}</td>
      <td style="font-weight:600">R$ ${o.total.toFixed(2).replace('.', ',')}</td>
      <td style="color:#888">${o.date}</td>
      <td><span class="badge badge--${o.status.toLowerCase()}">${o.status}</span></td>
    </tr>`).join('');
}

/** Renderiza a tabela completa de pedidos na aba "Pedidos" com filtro por status. */
function renderOrdersTable() {
  const filter    = document.getElementById('orderFilter').value;
  const allOrders = dbGetOrders();
  const filtered  = filter === 'todos' ? allOrders : allOrders.filter(o => o.status === filter);

  document.getElementById('allOrdersBody').innerHTML = filtered.map(o => `
    <tr>
      <td style="font-weight:600;color:#E8610A">${o.id}</td>
      <td>${o.client}</td>
      <td style="font-size:12px;color:#888">${o.phone}</td>
      <td style="color:#666;font-size:12px">${o.items}</td>
      <td style="font-weight:600">R$ ${o.total.toFixed(2).replace('.', ',')}</td>
      <td style="color:#888">${o.date}</td>
      <td>
        <select onchange="updateOrderStatus('${o.id}', this.value)"
          style="border:1px solid #ddd;border-radius:6px;padding:4px 8px;font-size:12px;font-family:'Sora',sans-serif;cursor:pointer;outline:none">
          <option value="Pendente" ${o.status === 'Pendente' ? 'selected' : ''}>Pendente</option>
          <option value="Pago"     ${o.status === 'Pago'     ? 'selected' : ''}>Pago</option>
          <option value="Cancelado"${o.status === 'Cancelado'? 'selected' : ''}>Cancelado</option>
        </select>
      </td>
      <td>
        <a href="https://wa.me/55${o.phone.replace(/\D/g, '')}" target="_blank"
          style="font-size:12px;color:#25D366;text-decoration:none;font-weight:600">💬 WA</a>
      </td>
    </tr>`).join('');
}

/** Persiste a alteração de status no DB e atualiza o dashboard. */
function updateOrderStatus(id, status) {
  dbUpdateOrderStatus(id, status);
  renderOrdersBody();
}

/* ═══════════════════════════════════════════════
   CATÁLOGO — listagem admin
   ═══════════════════════════════════════════════ */

/** Renderiza os cards de produto no painel admin com filtro de busca. */
function renderAdminProducts() {
  const q           = (document.getElementById('adminSearch') || {}).value || '';
  const allProducts = dbGetProducts();
  const filtered    = allProducts.filter(p => !q || p.name.toLowerCase().includes(q.toLowerCase()));

  document.getElementById('adminProdCount').textContent = allProducts.length;

  document.getElementById('adminProductsGrid').innerHTML = filtered.map(p => {
    const sc = p.stock === 0 ? 'stock-out' : p.stock < 5 ? 'stock-low' : 'stock-ok';
    const sl = p.stock === 0 ? 'Sem estoque' : p.stock < 5 ? `Baixo (${p.stock})` : `Em estoque (${p.stock})`;
    const imgHtml = p.image
      ? `<img src="${p.image}" alt="${p.name}" style="width:100%;height:100px;object-fit:contain;border-radius:6px">`
      : `<span style="font-size:36px">${p.icon}</span>`;

    return `
      <div class="admin-product-card">
        <div class="admin-product-card__image" style="overflow:hidden;padding:${p.image ? '4px' : '0'}">${imgHtml}</div>
        <span style="font-size:11px;color:#712B13;background:#faece7;border-radius:20px;padding:2px 9px;display:inline-block;margin-bottom:6px">${CATS[p.cat] || p.cat}</span>
        <div style="font-size:14px;font-weight:600;margin:4px 0">${p.name}</div>
        <div style="font-size:16px;font-weight:700;color:#E8610A;margin:4px 0">R$ ${p.price.toFixed(2).replace('.', ',')}</div>
        <div class="prod-stock ${sc}">${sl}</div>
        <div class="prod-actions">
          <button class="btn btn--gray" style="flex:1;font-size:12px;padding:6px" onclick="editStock(${p.id})">📦 Gerenciar estoque</button>
          <button class="btn btn--danger" style="padding:6px 10px" onclick="deleteProduct(${p.id})">🗑 Excluir</button>
        </div>
      </div>`;
  }).join('');
}

/* ═══════════════════════════════════════════════
   MODAL — EXCLUIR PRODUTO
   ═══════════════════════════════════════════════ */

/** Abre o modal de confirmação de exclusão para o produto com o id informado. */
function deleteProduct(id) {
  const p = dbGetProducts().find(x => x.id === id);
  if (!p) return;
  pendingDeleteId = id;
  document.getElementById('delModalText').textContent =
    `Você está prestes a excluir "${p.name}" do catálogo. Esta ação não pode ser desfeita e o produto será removido da vitrine imediatamente.`;
  document.getElementById('delModalOverlay').classList.add('modal-overlay--show');
}

function closeDelModal() {
  pendingDeleteId = null;
  document.getElementById('delModalOverlay').classList.remove('modal-overlay--show');
}

/** Executa a exclusão após confirmação do modal. */
function confirmDelete() {
  if (!pendingDeleteId) return;
  dbDeleteProduct(pendingDeleteId);
  closeDelModal();
  renderAdminProducts();
  renderProducts(); // atualiza a vitrine
  document.getElementById('kpi-products').textContent = dbGetProducts().length;
}

/* ═══════════════════════════════════════════════
   MODAL — GERENCIAR ESTOQUE
   ═══════════════════════════════════════════════ */

/** Abre o modal de estoque preenchido com os dados atuais do produto. */
function editStock(id) {
  const p = dbGetProducts().find(x => x.id === id);
  if (!p) return;
  editingStockId = id;

  const color = p.stock === 0 ? '#dc2626' : p.stock < 5 ? '#d97706' : '#16a34a';
  const label = p.stock === 0 ? 'Sem estoque' : p.stock < 5 ? 'Estoque baixo' : 'Normal';

  document.getElementById('stockModalTitle').textContent = 'Gerenciar Estoque';
  document.getElementById('stockModalSub').textContent   = p.name;
  document.getElementById('stockModalStats').innerHTML   = `
    <div class="stock-stat">
      <span style="color:#555">Estoque atual</span>
      <span style="font-weight:700;font-size:22px;color:${color}">${p.stock} un.</span>
    </div>
    <div class="stock-stat">
      <span style="color:#555">Status</span>
      <span style="font-weight:600;color:${color}">${label}</span>
    </div>
    <div class="stock-stat">
      <span style="color:#555">Categoria</span>
      <span style="color:#888">${CATS[p.cat] || p.cat}</span>
    </div>
    <div class="stock-stat">
      <span style="color:#555">Preço unitário</span>
      <span style="color:#E8610A;font-weight:600">R$ ${p.price.toFixed(2).replace('.', ',')}</span>
    </div>`;
  document.getElementById('stockNewVal').value = p.stock;
  document.getElementById('stockModalOverlay').classList.add('modal-overlay--show');
  setTimeout(() => document.getElementById('stockNewVal').focus(), 100);
}

function closeStockModal() {
  editingStockId = null;
  document.getElementById('stockModalOverlay').classList.remove('modal-overlay--show');
}

/** Persiste o novo valor de estoque no DB e atualiza vitrine e catálogo admin. */
function saveStock() {
  const p = dbGetProducts().find(x => x.id === editingStockId);
  if (!p) return;
  const v = parseInt(document.getElementById('stockNewVal').value);
  if (isNaN(v) || v < 0) {
    document.getElementById('stockNewVal').style.borderColor = '#dc2626';
    return;
  }
  dbUpdateProduct({ id: p.id, stock: v });
  closeStockModal();
  renderAdminProducts();
  renderProducts();
}

// Fecha modais com ESC
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { closeStockModal(); closeDelModal(); }
});

/* ═══════════════════════════════════════════════
   FORMULÁRIO — ADICIONAR PRODUTO
   ═══════════════════════════════════════════════ */

/** Constrói o seletor de ícones emoji. */
function buildIconPicker() {
  document.getElementById('iconPicker').innerHTML = ICONS.map((ic, i) => `
    <div class="icon-opt${i === 0 ? ' selected' : ''}" onclick="selectIcon('${ic}', this)">${ic}</div>`).join('');
}

/** Marca o ícone selecionado visualmente e atualiza o estado. */
function selectIcon(ic, el) {
  selectedIcon = ic;
  document.querySelectorAll('.icon-opt').forEach(e => e.classList.remove('selected'));
  el.classList.add('selected');
}

/** Lê o arquivo de imagem escolhido e exibe preview. */
function previewImage(input) {
  if (!input.files || !input.files[0]) return;
  const file = input.files[0];
  if (file.size > 5 * 1024 * 1024) {
    alert('Imagem muito grande. Máximo 5 MB.');
    input.value = '';
    return;
  }
  const reader = new FileReader();
  reader.onload = e => {
    selectedImageData = e.target.result;
    document.getElementById('imgPreview').src          = selectedImageData;
    document.getElementById('imgPreview').style.display = 'block';
    document.getElementById('imgUploadPlaceholder').style.display = 'none';
    document.getElementById('imgUploadArea').classList.add('img-upload-area--filled');
    document.getElementById('clearImgBtn').style.display = 'inline-block';
  };
  reader.readAsDataURL(file);
}

/** Remove a imagem selecionada e limpa o preview. */
function clearImage() {
  selectedImageData = null;
  document.getElementById('f-img').value                          = '';
  document.getElementById('imgPreview').style.display             = 'none';
  document.getElementById('imgPreview').src                       = '';
  document.getElementById('imgUploadPlaceholder').style.display   = 'flex';
  document.getElementById('imgUploadArea').classList.remove('img-upload-area--filled');
  document.getElementById('clearImgBtn').style.display            = 'none';
}

/** Valida o formulário, salva o produto no DB e atualiza o catálogo. */
function addProduct() {
  const name  = document.getElementById('f-name').value.trim();
  const cat   = document.getElementById('f-cat').value;
  const price = parseFloat(document.getElementById('f-price').value);
  const stock = parseInt(document.getElementById('f-stock').value) || 0;
  const desc  = document.getElementById('f-desc').value.trim();

  if (!name)                   { alert('Informe o nome.'); return; }
  if (!cat)                    { alert('Selecione a categoria.'); return; }
  if (isNaN(price) || price <= 0) { alert('Informe um preço válido.'); return; }

  const newProduct = {
    id:      dbNextId(),
    name, cat, price, stock, desc,
    rating:  0,
    reviews: 0,
    icon:    selectedIcon,
    image:   selectedImageData || null,
  };

  dbAddProduct(newProduct);
  renderProducts();
  renderAdminProducts();
  document.getElementById('kpi-products').textContent = dbGetProducts().length;
  clearForm();

  const suc = document.getElementById('formSuccess');
  suc.style.display = 'block';
  setTimeout(() => { suc.style.display = 'none'; }, 3000);
}

/** Limpa todos os campos do formulário de produto. */
function clearForm() {
  ['f-name', 'f-price', 'f-desc'].forEach(id => { document.getElementById(id).value = ''; });
  document.getElementById('f-cat').value   = '';
  document.getElementById('f-stock').value = '10';
  selectedIcon      = ICONS[0];
  selectedImageData = null;
  buildIconPicker();
  clearImage();
}
