/**
 * store.js — Loja: catálogo, carrinho, navegação, login, hamburger
 * Depende de: db.js
 */

/* ═══════════════════════════════════════════════
   CONSTANTES COMPARTILHADAS
   ═══════════════════════════════════════════════ */
const CATS = {
  caes: 'Cães',
  gatos: 'Gatos',
  passaros: 'Pássaros',
  medicamentos: 'Medicamentos',
  higiene: 'Higiene',
  agro: 'Agro',
};

const ICONS = ['🥣','🧴','💊','🛏','📿','💧','🌾','🏠','🪨','🫙','🦴','🐾','⚕️','🧸','🔮','🧪','🌡️','🪺'];

/* ═══════════════════════════════════════════════
   ESTADO GLOBAL
   ═══════════════════════════════════════════════ */
let activeCategory = 'todos';
let searchTerm     = '';
let cart           = {};
let loggedUser     = null;
let currentLoginType = 'cliente';

/* ═══════════════════════════════════════════════
   NAVEGAÇÃO ENTRE PÁGINAS
   ═══════════════════════════════════════════════ */

/**
 * Exibe apenas a página com o id fornecido.
 * @param {'storePage'|'loginPage'|'adminPage'|'checkoutPage'} id
 */
function showPage(id) {
  ['storePage', 'loginPage', 'adminPage', 'checkoutPage'].forEach(p => {
    const el = document.getElementById(p);
    if (!el) return;
    el.style.display = (p === id)
      ? (p === 'loginPage' ? 'flex' : 'block')
      : 'none';
  });
}

function goToStore()  { showPage('storePage'); }
function goToLogin()  {
  showPage('loginPage');
  document.getElementById('loginStep1').style.display = 'block';
  document.getElementById('loginStep2').style.display = 'none';
}
function exitAdmin()  { goToStore(); }

/* ═══════════════════════════════════════════════
   HAMBURGER MENU (mobile)
   ═══════════════════════════════════════════════ */
function toggleDrawer() {
  const hb = document.getElementById('hamburger');
  const dr = document.getElementById('navDrawer');
  const ov = document.getElementById('drawerOverlay');
  hb.classList.toggle('hamburger--open');
  dr.classList.toggle('nav-drawer--open');
  ov.classList.toggle('drawer-overlay--open');
}

function closeDrawer() {
  document.getElementById('hamburger').classList.remove('hamburger--open');
  document.getElementById('navDrawer').classList.remove('nav-drawer--open');
  document.getElementById('drawerOverlay').classList.remove('drawer-overlay--open');
}

/* ═══════════════════════════════════════════════
   NAVEGAÇÃO POR CATEGORIA
   ═══════════════════════════════════════════════ */
function setCategory(cat) {
  activeCategory = cat;
  renderProducts();
}

function setNavActive(cat) {
  document.querySelectorAll('.main-nav__item').forEach(n => n.classList.remove('main-nav__item--active'));
  const el = document.getElementById('ni-' + cat);
  if (el) el.classList.add('main-nav__item--active');
}

function setDrawerActive(cat) {
  document.querySelectorAll('.nav-drawer__item').forEach(n => n.classList.remove('nav-drawer__item--active'));
  const el = document.getElementById('di-' + cat);
  if (el) el.classList.add('nav-drawer__item--active');
  setNavActive(cat);
}

/* ═══════════════════════════════════════════════
   PRODUTOS — renderização
   ═══════════════════════════════════════════════ */

/** Gera ★★★★☆ a partir de um rating numérico. */
function stars(r) {
  let s = '';
  for (let i = 0; i < 5; i++) s += i < Math.floor(r) ? '★' : '☆';
  return s;
}

/** Sincroniza o campo de busca desktop e mobile antes de re-renderizar. */
function filterProducts() {
  searchTerm =
    document.getElementById('searchInput')?.value ||
    document.getElementById('mobileSearch')?.value || '';
  renderProducts();
}

/**
 * Renderiza todos os cards de produtos filtrados por categoria e busca.
 * Cada card exibe imagem (se houver) ou emoji icon.
 */
function renderProducts() {
  const grid = document.getElementById('productsGrid');
  const all  = dbGetProducts();

  const filtered = all.filter(p => {
    const matchCat    = activeCategory === 'todos' || p.cat === activeCategory;
    const matchSearch = !searchTerm
      || p.name.toLowerCase().includes(searchTerm.toLowerCase())
      || (CATS[p.cat] || '').toLowerCase().includes(searchTerm.toLowerCase());
    return matchCat && matchSearch;
  });

  document.getElementById('productCount').textContent =
    filtered.length + ' produto' + (filtered.length !== 1 ? 's' : '');

  if (!filtered.length) {
    grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:40px;color:#aaa;font-size:14px">Nenhum produto encontrado.</div>';
    return;
  }

  grid.innerHTML = filtered.map(p => {
    const imgHtml = p.image
      ? `<img src="${p.image}" alt="${p.name}" style="width:100%;height:100%;object-fit:contain;border-radius:6px">`
      : `<span style="font-size:44px">${p.icon}</span>`;

    return `
      <div class="product-card" id="card-${p.id}">
        <div class="product-card__image" style="${p.image ? 'padding:4px;overflow:hidden' : ''}">${imgHtml}</div>
        <span class="product-card__cat">${CATS[p.cat] || p.cat}</span>
        <div class="product-card__name">${p.name}</div>
        <div class="product-card__stars">${stars(p.rating)} <span style="color:#999;font-size:11px">(${p.reviews})</span></div>
        <div class="product-card__price">R$ ${p.price.toFixed(2).replace('.', ',')}</div>
        ${p.stock === 0 ? '<div class="product-card__no-stock">Sem estoque</div>' : ''}
        <button class="btn btn--primary" style="width:100%;font-size:13px;padding:9px"
          ${p.stock === 0 ? 'disabled style="opacity:.4;cursor:not-allowed;width:100%;font-size:13px;padding:9px"' : ''}
          onclick="addToCart(${p.id})">+ Adicionar</button>
        <div class="product-card__added" id="added-${p.id}">✓ Adicionado!</div>
      </div>`;
  }).join('');
}

/* ═══════════════════════════════════════════════
   CARRINHO — operações
   ═══════════════════════════════════════════════ */

/** Adiciona 1 unidade de um produto ao carrinho e persiste no DB. */
function addToCart(id) {
  const p = dbGetProducts().find(x => x.id === id);
  if (!p || p.stock === 0) return;

  cart[id] = cart[id] || { ...p, qty: 0 };
  cart[id].qty++;
  dbSaveCart(cart);
  updateCartBadge();
  renderCart();

  // Feedback visual no card
  const el = document.getElementById('added-' + id);
  if (el) {
    el.style.display = 'block';
    setTimeout(() => { el.style.display = 'none'; }, 1500);
  }
}

/** Remove 1 unidade de um produto do carrinho (ou remove o item). */
function removeFromCart(id) {
  if (!cart[id]) return;
  cart[id].qty--;
  if (cart[id].qty <= 0) delete cart[id];
  dbSaveCart(cart);
  updateCartBadge();
  renderCart();
}

/** Limpa todo o carrinho. */
function clearCart() {
  cart = {};
  dbSaveCart(cart);
  updateCartBadge();
  renderCart();
}

/** Atualiza o contador no ícone do carrinho no header. */
function updateCartBadge() {
  const total = Object.values(cart).reduce((s, i) => s + i.qty, 0);
  document.getElementById('cartBadge').textContent = total;
}

/** Renderiza os itens do carrinho com controles de quantidade e total. */
function renderCart() {
  const items  = Object.values(cart);
  const el     = document.getElementById('cartItems');
  const footer = document.getElementById('cartFooter');

  if (!items.length) {
    el.innerHTML = '<div class="cart-empty">Seu carrinho está vazio. Adicione produtos acima!</div>';
    footer.style.display = 'none';
    return;
  }

  const total = items.reduce((s, i) => s + i.price * i.qty, 0);
  const imgFor = i => i.image
    ? `<img src="${i.image}" alt="${i.name}" style="width:100%;height:100%;object-fit:contain;border-radius:6px">`
    : i.icon;

  el.innerHTML = items.map(i => `
    <div class="cart-item">
      <div class="cart-item__image">${imgFor(i)}</div>
      <div class="cart-item__info">
        <p>${i.name}</p>
        <span>R$ ${i.price.toFixed(2).replace('.', ',')} cada</span>
      </div>
      <div style="display:flex;align-items:center;gap:10px">
        <div class="qty-control">
          <button class="qty-btn" onclick="removeFromCart(${i.id})">−</button>
          <span class="qty-btn__count">${i.qty}</span>
          <button class="qty-btn" onclick="addToCart(${i.id})">+</button>
        </div>
        <div class="cart-item__price">R$ ${(i.price * i.qty).toFixed(2).replace('.', ',')}</div>
      </div>
    </div>`).join('');

  document.getElementById('cartTotal').textContent = 'R$ ' + total.toFixed(2).replace('.', ',');
  footer.style.display = 'block';
}

function scrollToCart() {
  document.getElementById('cartSection').scrollIntoView({ behavior: 'smooth' });
}

/* ═══════════════════════════════════════════════
   LOGIN — fluxo de autenticação
   ═══════════════════════════════════════════════ */

/**
 * Configura o formulário de login para o tipo selecionado.
 * @param {'cliente'|'admin'} type
 */
function selectLoginType(type) {
  currentLoginType = type;
  document.getElementById('loginStep1').style.display = 'none';
  document.getElementById('loginStep2').style.display = 'block';

  document.getElementById('loginCardCliente').classList.toggle('login-type-card--selected', type === 'cliente');
  document.getElementById('loginCardAdmin').classList.toggle('login-type-card--selected', type === 'admin');

  const isAdmin = type === 'admin';
  document.getElementById('loginFormTitle').textContent   = isAdmin ? 'Entrar como Administrador' : 'Entrar como Cliente';
  document.getElementById('loginFormSub').textContent     = isAdmin ? 'Use suas credenciais de administrador' : 'Use seu e-mail e senha cadastrados';
  document.getElementById('loginUserLabel').textContent   = isAdmin ? 'Usuário' : 'E-mail';
  document.getElementById('loginUser').placeholder        = isAdmin ? 'admin' : 'seu@email.com';
  document.getElementById('loginHint').textContent        = isAdmin ? 'Usuário: admin  |  Senha: jmpet2025' : '';
  document.getElementById('loginDivider').style.display   = isAdmin ? 'none' : 'block';
  document.getElementById('loginRegisterLink').style.display = isAdmin ? 'none' : 'block';
  document.getElementById('loginError').classList.remove('login-error--show');
  document.getElementById('loginUser').value  = '';
  document.getElementById('loginPass').value  = '';
}

function backToStep1() {
  document.getElementById('loginStep1').style.display = 'block';
  document.getElementById('loginStep2').style.display = 'none';
}

/** Valida credenciais e redireciona para a página correta. */
function doLogin() {
  const u = document.getElementById('loginUser').value.trim();
  const p = document.getElementById('loginPass').value;
  document.getElementById('loginError').classList.remove('login-error--show');

  if (currentLoginType === 'admin') {
    if (u === 'admin' && p === 'jmpet2025') {
      loggedUser = { type: 'admin', name: 'Administrador' };
      updateUserChip();
      showPage('adminPage');
      initAdmin();
    } else {
      document.getElementById('loginError').classList.add('login-error--show');
    }
  } else {
    if (u && p.length >= 4) {
      loggedUser = { type: 'cliente', name: u.split('@')[0] };
      updateUserChip();
      showPage('storePage');
    } else {
      document.getElementById('loginError').textContent = 'Preencha e-mail e senha (mín. 4 caracteres).';
      document.getElementById('loginError').classList.add('login-error--show');
    }
  }
}

/** Atualiza o chip de usuário no header com iniciais ou ícone padrão. */
function updateUserChip() {
  const chip   = document.getElementById('userChip');
  const avatar = document.getElementById('userAvatar');
  const label  = document.getElementById('userLabel');

  if (loggedUser) {
    avatar.textContent  = loggedUser.name.substring(0, 2).toUpperCase();
    avatar.style.fontSize = '11px';
    label.textContent   = loggedUser.name.substring(0, 10);
    chip.title          = 'Sair';
    chip.onclick        = doLogout;
  } else {
    avatar.textContent    = '👤';
    avatar.style.fontSize = '';
    label.textContent     = 'Entrar';
    chip.onclick          = goToLogin;
  }
}

function doLogout() {
  loggedUser = null;
  updateUserChip();
  goToStore();
}
