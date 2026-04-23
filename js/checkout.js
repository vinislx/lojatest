/**
 * checkout.js — Fluxo de checkout em 3 passos
 * Endereço → Pagamento (Pix / Cartão / Boleto / WhatsApp) → Confirmação
 * Depende de: db.js, store.js (cart, clearCart, showPage)
 */

/* ── Estado do checkout ── */
let currentStep  = 1;
let payMethod    = 'pix';
let pixInterval  = null;

/* ═══════════════════════════════════════════════
   ENTRADA NO CHECKOUT
   ═══════════════════════════════════════════════ */

/** Inicializa e exibe a página de checkout a partir do carrinho atual. */
function goToCheckout() {
  if (Object.keys(cart).length === 0) {
    alert('Adicione produtos ao carrinho primeiro.');
    return;
  }
  renderCheckoutSidebar();
  renderCheckoutSteps(1);
  showPage('checkoutPage');
  window.scrollTo(0, 0);
}

/* ═══════════════════════════════════════════════
   SIDEBAR — Resumo do pedido
   ═══════════════════════════════════════════════ */

/** Renderiza os itens do carrinho na coluna lateral do checkout. */
function renderCheckoutSidebar() {
  const items = Object.values(cart);
  const total = items.reduce((s, i) => s + i.price * i.qty, 0);

  const imgFor = i => i.image
    ? `<img src="${i.image}" alt="${i.name}" style="width:100%;height:100%;object-fit:contain;">`
    : i.icon;

  document.getElementById('ckSidebarItems').innerHTML = items.map(i => `
    <div class="ck-sidebar-item">
      <div class="ck-sidebar-item__icon">${imgFor(i)}</div>
      <div class="ck-sidebar-item__info"><p>${i.name}</p><span>Qtd: ${i.qty}</span></div>
      <div class="ck-sidebar-item__price">R$ ${(i.price * i.qty).toFixed(2).replace('.', ',')}</div>
    </div>`).join('');

  const t = total.toFixed(2).replace('.', ',');
  document.getElementById('ckSubtotal').textContent = 'R$ ' + t;
  document.getElementById('ckTotal').textContent    = 'R$ ' + t;
}

/* ═══════════════════════════════════════════════
   PROGRESSO — Steps 1 / 2 / 3
   ═══════════════════════════════════════════════ */

/**
 * Exibe o passo correto e atualiza a barra de progresso.
 * @param {1|2|3} active — número do passo a exibir
 */
function renderCheckoutSteps(active) {
  currentStep = active;

  const steps = [
    { n: 1, label: 'Endereço' },
    { n: 2, label: 'Pagamento' },
    { n: 3, label: 'Confirmação' },
  ];

  document.getElementById('checkoutStepsBar').innerHTML = steps.map((s, i) => `
    ${i > 0 ? `<div class="ck-dot-line${active > s.n ? ' ck-dot-line--done' : ''}"></div>` : ''}
    <div style="display:flex;flex-direction:column;align-items:center;gap:2px">
      <div class="ck-dot${active === s.n ? ' ck-dot--active' : active > s.n ? ' ck-dot--done' : ''}">${active > s.n ? '✓' : s.n}</div>
      <div class="ck-dot-label">${s.label}</div>
    </div>`).join('');

  ['ck-step1', 'ck-step2', 'ck-step3'].forEach((id, i) => {
    document.getElementById(id).style.display = (active === i + 1) ? 'block' : 'none';
  });

  if (active === 2) startPixTimer();
  if (active === 3) renderOrderConfirm();

  window.scrollTo(0, 0);
}

/**
 * Avança para o próximo passo após validação.
 * @param {1|2|3} n — passo de destino
 */
function goStep(n) {
  if (n === 2 && !validateAddress()) return;
  if (n === 3 && !validatePayment()) return;
  renderCheckoutSteps(n);
}

/* ═══════════════════════════════════════════════
   VALIDAÇÕES
   ═══════════════════════════════════════════════ */

/** Valida os campos obrigatórios do formulário de endereço. */
function validateAddress() {
  const requiredIds = ['ck-name', 'ck-cpf', 'ck-cep', 'ck-rua', 'ck-num', 'ck-bairro', 'ck-cidade', 'ck-tel'];
  let ok = true;

  requiredIds.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const empty = !el.value.trim();
    el.classList.toggle('ck-field--error', empty);
    if (empty) ok = false;
  });

  const estado = document.getElementById('ck-estado');
  if (!estado.value) { estado.style.borderColor = '#dc2626'; ok = false; }
  else estado.style.borderColor = '';

  if (!ok) alert('Preencha todos os campos obrigatórios.');
  return ok;
}

/** Valida os dados do cartão de crédito se esse método estiver selecionado. */
function validatePayment() {
  if (payMethod === 'pix' || payMethod === 'boleto' || payMethod === 'whatsapp') return true;

  const num  = document.getElementById('cc-num').value.replace(/\s/g, '');
  const name = document.getElementById('cc-name').value.trim();
  const exp  = document.getElementById('cc-exp').value;
  const cvv  = document.getElementById('cc-cvv').value;

  if (num.length < 16 || !name || exp.length < 5 || cvv.length < 3) {
    alert('Preencha todos os dados do cartão corretamente.');
    return false;
  }
  return true;
}

/* ═══════════════════════════════════════════════
   CONFIRMAÇÃO DO PEDIDO
   ═══════════════════════════════════════════════ */

/** Renderiza a tela de confirmação e registra o pedido no banco de dados. */
function renderOrderConfirm() {
  if (pixInterval) { clearInterval(pixInterval); pixInterval = null; }

  const items = Object.values(cart);
  const total = items.reduce((s, i) => s + i.price * i.qty, 0);
  const num   = '#' + Math.floor(1000 + Math.random() * 9000);
  const now   = new Date();

  document.getElementById('orderNumber').textContent  = num;
  document.getElementById('orderDateTxt').textContent =
    now.toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' }) +
    ' às ' + now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  const imgFor = i => i.image
    ? `<img src="${i.image}" alt="${i.name}" style="width:100%;height:100%;object-fit:contain;">`
    : i.icon;

  document.getElementById('orderSummaryBox').innerHTML = `
    <div style="font-size:13px;font-weight:600;margin-bottom:10px;color:#555">Itens do pedido</div>
    ${items.map(i => `
      <div class="ck-sidebar-item">
        <div class="ck-sidebar-item__icon">${imgFor(i)}</div>
        <div class="ck-sidebar-item__info"><p>${i.name}</p><span>Qtd: ${i.qty}</span></div>
        <div class="ck-sidebar-item__price">R$ ${(i.price * i.qty).toFixed(2).replace('.', ',')}</div>
      </div>`).join('')}
    <div style="display:flex;justify-content:space-between;padding-top:12px;margin-top:8px;border-top:1px solid #eee;font-weight:700;font-size:15px">
      <span>Total pago</span>
      <span style="color:#E8610A">R$ ${total.toFixed(2).replace('.', ',')}</span>
    </div>`;

  const labels = {
    pix:       'Pix — pagamento instantâneo',
    card:      'Cartão de crédito',
    boleto:    'Boleto bancário — vence em 3 dias úteis',
    whatsapp:  'WhatsApp — pagamento a combinar',
  };
  const icons = { pix: '🟢', card: '💳', boleto: '🧾', whatsapp: '💬' };

  document.getElementById('payMethodConfirm').innerHTML = `
    <div style="background:#fff;border:1px solid #eee;border-radius:10px;padding:14px;display:flex;align-items:center;gap:10px;font-size:14px">
      <span style="font-size:22px">${icons[payMethod]}</span>
      <div>
        <div style="font-weight:600">${labels[payMethod]}</div>
        <div style="font-size:12px;color:#888">Forma de pagamento escolhida</div>
      </div>
    </div>`;

  // ── Registra pedido no banco ──
  const client = document.getElementById('ck-name').value || 'Cliente';
  const phone  = document.getElementById('ck-tel').value  || '—';
  dbAddOrder({
    id: num,
    client,
    phone,
    items: items.map(i => i.name).join(', '),
    total,
    date:   now.toLocaleDateString('pt-BR'),
    status: 'Pendente',
  });
}

/* ═══════════════════════════════════════════════
   MÉTODOS DE PAGAMENTO
   ═══════════════════════════════════════════════ */

/**
 * Troca a aba de pagamento visível e atualiza o botão de confirmação.
 * @param {'pix'|'card'|'boleto'|'whatsapp'} m
 */
function selectPayMethod(m) {
  payMethod = m;
  ['pix', 'card', 'boleto', 'whatsapp'].forEach(p => {
    const el = document.getElementById('ptab-' + p);
    if (el) {
      el.classList.remove('pay-tab--active', 'pay-tab--whatsapp-active');
      if (p === m) {
        el.classList.add(m === 'whatsapp' ? 'pay-tab--whatsapp-active' : 'pay-tab--active');
      }
    }
    const payEl = document.getElementById('pay-'  + p);
    if (payEl) payEl.style.display = (p === m) ? 'block' : 'none';
  });

  if (m === 'pix') {
    startPixTimer();
  } else if (pixInterval) {
    clearInterval(pixInterval);
    pixInterval = null;
  }

  const btn = document.getElementById('confirmBtn');
  if (btn) {
    btn.style.background = m === 'whatsapp' ? '#25D366' : '#E8610A';
    btn.textContent = m === 'whatsapp'
      ? '💬 Enviar pedido pelo WhatsApp →'
      : 'Confirmar pedido →';
  }
}

/**
 * Decide como confirmar o pedido com base no método selecionado.
 * WhatsApp: monta mensagem e abre o app. Outros: avança para passo 3.
 */
function handleConfirm() {
  if (!validatePayment()) return;

  if (payMethod === 'whatsapp') {
    const get = id => document.getElementById(id)?.value || '';
    const items = Object.values(cart);
    const total = items.reduce((s, i) => s + i.price * i.qty, 0);

    const itemsText = items
      .map(i => `  • ${i.name} x${i.qty} = R$ ${(i.price * i.qty).toFixed(2).replace('.', ',')}`)
      .join('\n');

    const msg =
      `Olá! Gostaria de fazer um pedido no JM Pet 🐾\n\n` +
      `👤 *Nome:* ${get('ck-name')}\n` +
      `📱 *Telefone:* ${get('ck-tel')}\n\n` +
      `📦 *Itens do pedido:*\n${itemsText}\n\n` +
      `💰 *Total: R$ ${total.toFixed(2).replace('.', ',')}*\n\n` +
      `📍 *Endereço de entrega:*\n` +
      `${get('ck-rua')}, ${get('ck-num')} — ${get('ck-bairro')}\n` +
      `${get('ck-cidade')}/${get('ck-estado')} — CEP: ${get('ck-cep')}\n\n` +
      `Aguardo confirmação e forma de pagamento. Obrigado!`;

    goStep(3);
    setTimeout(() => {
      window.open('https://wa.me/5574988226804?text=' + encodeURIComponent(msg), '_blank');
    }, 600);
  } else {
    goStep(3);
  }
}

/* ═══════════════════════════════════════════════
   PIX — Countdown e cópia de chave
   ═══════════════════════════════════════════════ */

/** Inicia o contador regressivo de 10 minutos do Pix. */
function startPixTimer() {
  if (pixInterval) clearInterval(pixInterval);
  let secs = 600;

  function tick() {
    const m  = Math.floor(secs / 60);
    const s  = secs % 60;
    const el = document.getElementById('pixCountdown');
    if (el) el.textContent = (m < 10 ? '0' + m : m) + ':' + (s < 10 ? '0' + s : s);
    if (secs <= 0) { clearInterval(pixInterval); if (el) el.textContent = 'Expirado'; }
    secs--;
  }

  tick();
  pixInterval = setInterval(tick, 1000);
}

/** Copia a chave Pix para a área de transferência com feedback visual. */
function copyPix() {
  const key = document.getElementById('pixKey').textContent;
  const btn = document.getElementById('copyPixBtn');

  navigator.clipboard.writeText(key)
    .catch(() => {}) // silencia erro em contextos sem permissão
    .finally(() => {
      btn.textContent       = 'Copiado ✓';
      btn.style.background  = '#16a34a';
      setTimeout(() => {
        btn.textContent      = 'Copiar';
        btn.style.background = '#E8610A';
      }, 2000);
    });
}

/* ═══════════════════════════════════════════════
   MÁSCARAS DE INPUT
   ═══════════════════════════════════════════════ */

/** Formata número de cartão (grupos de 4) e atualiza o preview. */
function maskCard(el) {
  const v = el.value.replace(/\D/g, '').substring(0, 16);
  el.value = v.replace(/(.{4})/g, '$1 ').trim();

  const brand = v[0] === '4' ? 'Visa'
    : v[0] === '5' ? 'Master'
    : v.startsWith('34') || v.startsWith('37') ? 'Amex'
    : '💳';

  document.getElementById('cardBrandIcon').textContent  = brand === '💳' ? brand : '💳 ' + brand;
  document.getElementById('cardNumDisplay').textContent =
    (v + '•'.repeat(Math.max(0, 16 - v.length))).replace(/(.{4})/g, '$1 ').trim() || '•••• •••• •••• ••••';
}

/** Formata validade MM/AA e atualiza o preview. */
function maskExp(el) {
  let v = el.value.replace(/\D/g, '');
  if (v.length >= 2) v = v.substring(0, 2) + '/' + v.substring(2, 4);
  el.value = v;
  document.getElementById('cardExpDisplay').textContent = v || 'MM/AA';
}

/** Formata CPF: 000.000.000-00 */
function maskCPF(el) {
  let v = el.value.replace(/\D/g, '').substring(0, 11);
  v = v
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d)/, '$1.$2')
    .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  el.value = v;
}

/** Formata CEP: 00000-000 */
function maskCEP(el) {
  let v = el.value.replace(/\D/g, '').substring(0, 8);
  if (v.length > 5) v = v.substring(0, 5) + '-' + v.substring(5);
  el.value = v;
}

/** Formata telefone: (XX) XXXXX-XXXX */
function maskPhone(el) {
  let v = el.value.replace(/\D/g, '').substring(0, 11);
  if (v.length > 10)     v = v.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
  else if (v.length > 6) v = v.replace(/(\d{2})(\d{4})(\d+)/, '($1) $2-$3');
  else if (v.length > 2) v = v.replace(/(\d{2})(\d+)/, '($1) $2');
  el.value = v;
}

/* ═══════════════════════════════════════════════
   BUSCA DE CEP (ViaCEP)
   ═══════════════════════════════════════════════ */

/**
 * Consulta a API ViaCEP ao sair do campo CEP e preenche endereço automaticamente.
 * Falha silenciosa em caso de erro ou CEP inválido.
 */
function fetchCEP() {
  const cep = document.getElementById('ck-cep').value.replace(/\D/g, '');
  if (cep.length !== 8) return;

  fetch(`https://viacep.com.br/ws/${cep}/json/`)
    .then(r => r.json())
    .then(d => {
      if (d.erro) return;
      const set = (id, val) => {
        const el = document.getElementById(id);
        if (el && val) el.value = val;
      };
      set('ck-rua',    d.logradouro);
      set('ck-bairro', d.bairro);
      set('ck-cidade', d.localidade);
      if (d.uf) document.getElementById('ck-estado').value = d.uf;
    })
    .catch(() => {});
}
