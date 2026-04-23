/**
 * db.js — Camada de persistência (localStorage)
 * Tabelas: jmpet_products | jmpet_orders | jmpet_cart | jmpet_meta
 *
 * API pública:
 *   db.get / db.set / db.remove
 *   dbInit()
 *   dbGetProducts() / dbAddProduct() / dbUpdateProduct() / dbDeleteProduct()
 *   dbGetOrders()   / dbAddOrder()   / dbUpdateOrderStatus()
 *   dbGetCart()     / dbSaveCart()
 *   dbNextId()
 *   dbStorageUsage() / dbShowStorageWarning()
 */

/* ── Chaves das tabelas ── */
const DB_PRODUCTS = 'jmpet_products';
const DB_ORDERS   = 'jmpet_orders';
const DB_CART     = 'jmpet_cart';
const DB_META     = 'jmpet_meta';

/* ── Dados padrão (seed na primeira abertura) ── */
const DEFAULT_PRODUCTS = [
  {id:1,  name:'Areia Maz Cat',          cat:'gatos',       price:35.90,  rating:4.5, reviews:12, icon:'🪨', stock:45, desc:'Areia higiênica para gatos.',                image:null},
  {id:2,  name:'Ração Billy Dog 15kg',   cat:'caes',        price:84.90,  rating:4.8, reviews:47, icon:'🥣', stock:23, desc:'Ração premium para cães adultos.',            image:null},
  {id:3,  name:'Ração Bistedog 10kg',    cat:'caes',        price:79.90,  rating:4.6, reviews:31, icon:'🥣', stock:18, desc:'Ração balanceada para todas as raças.',       image:null},
  {id:4,  name:'Cama Pet M',             cat:'caes',        price:99.90,  rating:4.7, reviews:23, icon:'🛏', stock:8,  desc:'Cama confortável tamanho médio.',             image:null},
  {id:5,  name:'Shampoo Neutro Pet',     cat:'higiene',     price:24.90,  rating:4.4, reviews:18, icon:'🧴', stock:52, desc:'Shampoo neutro para cães e gatos.',           image:null},
  {id:6,  name:'Antipulgas Frontline',   cat:'medicamentos',price:49.90,  rating:4.9, reviews:62, icon:'💊', stock:3,  desc:'Antipulgas até 3 meses.',                    image:null},
  {id:7,  name:'Gaiola Pássaro P',       cat:'passaros',    price:129.90, rating:4.3, reviews:9,  icon:'🏠', stock:11, desc:'Gaiola com porta dupla.',                    image:null},
  {id:8,  name:'Ração para Pintinho',    cat:'agro',        price:42.50,  rating:4.6, reviews:15, icon:'🌾', stock:30, desc:'Ração inicial 0-4 semanas.',                 image:null},
  {id:9,  name:'Coleira Antipulgas',     cat:'caes',        price:39.90,  rating:4.5, reviews:28, icon:'📿', stock:19, desc:'Proteção de 7 meses.',                       image:null},
  {id:10, name:'Vermífugo Gatos',        cat:'medicamentos',price:32.90,  rating:4.7, reviews:34, icon:'💊', stock:0,  desc:'Vermífugo oral.',                            image:null},
  {id:11, name:'Bebedouro Automático',   cat:'caes',        price:89.90,  rating:4.4, reviews:19, icon:'💧', stock:6,  desc:'Com filtragem de água.',                     image:null},
  {id:12, name:'Comedouro Pássaro',      cat:'passaros',    price:18.90,  rating:4.2, reviews:7,  icon:'🫙', stock:27, desc:'Acrílico transparente.',                     image:null},
];

const DEFAULT_ORDERS = [
  {id:'#1047', client:'Maria Oliveira',  phone:'74 9 9812-3456', items:'Ração Billy Dog, Coleira',      total:124.80, date:'16/04/2025', status:'Pago'},
  {id:'#1046', client:'João Ferreira',   phone:'74 9 9823-7788', items:'Antipulgas x2',                 total:99.80,  date:'15/04/2025', status:'Pago'},
  {id:'#1045', client:'Ana Costa',       phone:'74 9 9744-1122', items:'Areia Maz Cat, Shampoo',        total:60.80,  date:'15/04/2025', status:'Pendente'},
  {id:'#1044', client:'Carlos Lima',     phone:'74 9 9655-3344', items:'Bebedouro Automático',          total:89.90,  date:'14/04/2025', status:'Pago'},
  {id:'#1043', client:'Fernanda Souza',  phone:'74 9 9566-5566', items:'Ração Bistedog 10kg',           total:79.90,  date:'14/04/2025', status:'Cancelado'},
  {id:'#1042', client:'Pedro Alves',     phone:'74 9 9477-7788', items:'Cama Pet M, Comedouro',         total:118.80, date:'13/04/2025', status:'Pago'},
  {id:'#1041', client:'Lucia Nunes',     phone:'74 9 9388-9900', items:'Gaiola Pássaro P',              total:129.90, date:'13/04/2025', status:'Pago'},
  {id:'#1040', client:'Roberto Dias',    phone:'74 9 9299-1122', items:'Vermífugo x3, Antipulgas',      total:148.60, date:'12/04/2025', status:'Pago'},
  {id:'#1039', client:'Camila Reis',     phone:'74 9 9200-3344', items:'Ração Pintinho 5kg',            total:42.50,  date:'12/04/2025', status:'Pendente'},
  {id:'#1038', client:'Diego Martins',   phone:'74 9 9111-5566', items:'Shampoo x2, Coleira',           total:104.70, date:'11/04/2025', status:'Pago'},
];

/* ═══════════════════════════════════════════════
   PRIMITIVOS — get / set / remove
   ═══════════════════════════════════════════════ */
const db = {
  /**
   * Recupera e desserializa um valor do localStorage.
   * @returns {*} valor ou null em caso de erro/ausência
   */
  get(key) {
    try { return JSON.parse(localStorage.getItem(key)); }
    catch { return null; }
  },

  /**
   * Serializa e salva um valor no localStorage.
   * Exibe aviso visual se a cota de armazenamento for excedida.
   * @returns {boolean} true se salvo com sucesso
   */
  set(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
      return true;
    } catch (e) {
      console.warn('[DB] Quota exceeded:', e);
      dbShowStorageWarning();
      return false;
    }
  },

  remove(key) { localStorage.removeItem(key); },
};

/* ═══════════════════════════════════════════════
   SEED — Inicializa dados padrão na primeira abertura
   ═══════════════════════════════════════════════ */
function dbInit() {
  if (!db.get(DB_PRODUCTS)) db.set(DB_PRODUCTS, DEFAULT_PRODUCTS);
  if (!db.get(DB_ORDERS))   db.set(DB_ORDERS,   DEFAULT_ORDERS);
  const meta = db.get(DB_META) || {};
  if (!meta.nextId) { meta.nextId = 13; db.set(DB_META, meta); }
}

/* ═══════════════════════════════════════════════
   META — Contador de IDs
   ═══════════════════════════════════════════════ */
function dbGetMeta() { return db.get(DB_META) || { nextId: 13 }; }

/** Retorna o próximo ID disponível e incrementa o contador. */
function dbNextId() {
  const meta = dbGetMeta();
  const id = meta.nextId || 13;
  meta.nextId = id + 1;
  db.set(DB_META, meta);
  return id;
}

/* ═══════════════════════════════════════════════
   PRODUTOS
   ═══════════════════════════════════════════════ */
function dbGetProducts()      { return db.get(DB_PRODUCTS) || DEFAULT_PRODUCTS; }
function dbSaveProducts(arr)  { db.set(DB_PRODUCTS, arr); }

/** Adiciona um produto no início do catálogo. */
function dbAddProduct(product) {
  const arr = dbGetProducts();
  arr.unshift(product);
  dbSaveProducts(arr);
}

/** Atualiza campos de um produto pelo id (merge parcial). */
function dbUpdateProduct(update) {
  const arr = dbGetProducts().map(p => p.id === update.id ? { ...p, ...update } : p);
  dbSaveProducts(arr);
}

/** Remove um produto pelo id. */
function dbDeleteProduct(id) {
  dbSaveProducts(dbGetProducts().filter(p => p.id !== id));
}

/* ═══════════════════════════════════════════════
   PEDIDOS
   ═══════════════════════════════════════════════ */
function dbGetOrders()       { return db.get(DB_ORDERS) || DEFAULT_ORDERS; }
function dbSaveOrders(arr)   { db.set(DB_ORDERS, arr); }

/** Adiciona um pedido no início da lista (mais recente primeiro). */
function dbAddOrder(order) {
  const arr = dbGetOrders();
  arr.unshift(order);
  dbSaveOrders(arr);
}

/** Atualiza o status de um pedido pelo id. */
function dbUpdateOrderStatus(id, status) {
  const arr = dbGetOrders().map(o => o.id === id ? { ...o, status } : o);
  dbSaveOrders(arr);
}

/* ═══════════════════════════════════════════════
   CARRINHO
   ═══════════════════════════════════════════════ */
function dbGetCart()        { return db.get(DB_CART) || {}; }
function dbSaveCart(cart)   { db.set(DB_CART, cart); }

/* ═══════════════════════════════════════════════
   UTILITÁRIOS DE ARMAZENAMENTO
   ═══════════════════════════════════════════════ */

/** Retorna o uso total das 4 tabelas em KB. */
function dbStorageUsage() {
  try {
    const bytes = [DB_PRODUCTS, DB_ORDERS, DB_CART, DB_META]
      .reduce((sum, k) => sum + (localStorage.getItem(k) || '').length, 0);
    return (bytes / 1024).toFixed(1);
  } catch { return '—'; }
}

/** Exibe o toast de aviso de armazenamento cheio por 5 segundos. */
function dbShowStorageWarning() {
  const el = document.getElementById('dbWarning');
  if (!el) return;
  el.classList.add('db-toast--show');
  setTimeout(() => el.classList.remove('db-toast--show'), 5000);
}

/** Limpa todas as tabelas e recarrega a página. */
function resetDB() {
  [DB_PRODUCTS, DB_ORDERS, DB_CART, DB_META].forEach(k => db.remove(k));
  document.getElementById('resetDbOverlay').classList.remove('modal-overlay--show');
  location.reload();
}

function confirmResetDB() {
  document.getElementById('resetDbOverlay').classList.add('modal-overlay--show');
}
