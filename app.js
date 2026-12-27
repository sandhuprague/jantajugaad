/* JantaJugaad Store — Amazon-style single page shop (vanilla JS, no build step) */
const WA_NUMBER = '420792487976'; // business WhatsApp (+420 792 487 976)
const LS_CART = 'jantajugaad-cart-v1';
const DELIVERY_FEE = 79;
const FREE_OVER = 599;

const S = { products: [], byId: new Map(), sections: [], q: '', sec: 'all', max: null, limit: 48, cart: {}, sort: 'featured' };

const $ = (s) => document.querySelector(s);
const grid = $('#grid'), chips = $('#chips'), sheet = $('#sheet'), cartDlg = $('#cart'), info = $('#info');
let sheetQty = 1, sheetId = null;

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inr = (n) => '₹' + Number(n).toLocaleString('en-IN');
const offPct = (p) => (p.m ? Math.round((1 - p.p / p.m) * 100) : 0);

function loadCart() {
  try { S.cart = JSON.parse(localStorage.getItem(LS_CART) || '{}') || {}; } catch { S.cart = {}; }
}
function saveCart() { try { localStorage.setItem(LS_CART, JSON.stringify(S.cart)); } catch {} }

function cartQty() { return Object.values(S.cart).reduce((a, b) => a + b, 0); }
function cartLines() {
  const out = [];
  for (const [id, qty] of Object.entries(S.cart)) {
    const p = S.byId.get(Number(id));
    if (p && qty > 0) out.push({ p, qty });
  }
  return out;
}
function totals() {
  const lines = cartLines();
  const subtotal = lines.reduce((a, l) => a + l.p.p * l.qty, 0);
  const delivery = subtotal === 0 || subtotal >= FREE_OVER ? 0 : DELIVERY_FEE;
  return { lines, subtotal, delivery, total: subtotal + delivery };
}

function renderCount() { $('#cartCount').textContent = String(cartQty()); }

function renderChips() {
  const items = [{ slug: 'all', name: '☰ All' }, ...S.sections];
  chips.innerHTML = items.map((s) =>
    `<button class="chip${S.sec === s.slug && !S.max ? ' on' : ''}" data-chip="${s.slug}">${esc(s.name)}</button>`
  ).join('');
}

function filtered() {
  const q = S.q.trim().toLowerCase();
  const list = S.products.filter((p) => {
    if (S.sec !== 'all' && p.s !== S.sec) return false;
    if (S.max && p.p > S.max) return false;
    if (q && !p.t.toLowerCase().includes(q)) return false;
    return true;
  });
  if (S.sort === 'lo') list.sort((a, b) => a.p - b.p);
  else if (S.sort === 'hi') list.sort((a, b) => b.p - a.p);
  return list;
}

function cardHtml(p) {
  const off = offPct(p);
  return `<article class="card" data-id="${p.id}">
    <img src="${esc(p.i)}" alt="${esc(p.t)}" loading="lazy">
    <div class="cbody">
      <h3>${esc(p.t)}</h3>
      <div class="prow"><b>${inr(p.p)}</b>${p.m ? `<span class="mrp">M.R.P.: <s>${inr(p.m)}</s></span>${off > 0 ? `<span class="off">(-${off}%)</span>` : ''}` : ''}</div>
      <button class="add" data-add="${p.id}">Add to cart</button>
    </div>
  </article>`;
}

function resultsTitle() {
  const q = S.q.trim();
  if (q) return `Results for "${q}"`;
  if (S.max) return `Under ${inr(S.max)}`;
  if (S.sec !== 'all') return (S.sections.find((s) => s.slug === S.sec) || {}).name || 'Products';
  return 'All products';
}

function render() {
  const list = filtered();
  grid.innerHTML = list.slice(0, S.limit).map(cardHtml).join('');
  const shown = Math.min(S.limit, list.length);
  $('#meta').textContent = list.length ? `${shown} of ${list.length} products` : '';
  $('#resultsTitle').textContent = resultsTitle();
  $('#more').hidden = list.length <= S.limit;
  $('#empty').hidden = list.length > 0;
}

function buildTiles() {
  const defs = [
    { sec: 'kitchen', label: 'Kitchen & Cooking' },
    { sec: 'cleaning', label: 'Cleaning & Laundry' },
    { sec: 'storage', label: 'Storage & Organisation' },
    { max: 499, label: 'Under ₹499' }
  ];
  $('#tiles').innerHTML = defs.map((d) => {
    const p = S.products.find((x) => (d.sec ? x.s === d.sec : x.p <= d.max));
    const attr = d.sec ? `data-sec="${d.sec}"` : `data-max="${d.max}"`;
    return `<button class="a-tile" ${attr}>
      <h3>${esc(d.label)}</h3>
      ${p ? `<img src="${esc(p.i)}" alt="" loading="lazy">` : ''}
      <span>Shop now</span>
    </button>`;
  }).join('');
}

function buildRows() {
  const secs = ['kitchen', 'cleaning', 'storage', 'bathroom'];
  $('#rows').innerHTML = secs.map((sec) => {
    const secName = (S.sections.find((s) => s.slug === sec) || {}).name || sec;
    const items = S.products.filter((p) => p.s === sec).slice(0, 16);
    return `<section class="a-row">
      <div class="a-rowhead"><h2>${esc(secName)}</h2>
        <button class="a-seeall" data-sec="${sec}">See all →</button></div>
      <div class="a-rwrap">
        <button class="a-arrow a-left" data-scroll="-1" aria-label="Scroll left">‹</button>
        <div class="a-rowscroll">${items.map(cardHtml).join('')}</div>
        <button class="a-arrow a-right" data-scroll="1" aria-label="Scroll right">›</button>
      </div>
    </section>`;
  }).join('');
}

function fillSearchCat() {
  const sel = $('#searchCat');
  sel.innerHTML = '<option value="all">All</option>' +
    S.sections.map((s) => `<option value="${s.slug}">${esc(s.name)}</option>`).join('');
  sel.value = S.sec;
}

function applyFilter(sec, max) {
  S.sec = sec || 'all';
  S.max = max || null;
  const sel = $('#searchCat');
  if (sel) sel.value = S.sec;
  resetAndRender();
  renderChips();
  $('#results').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function openSheet(id) {
  const p = S.byId.get(Number(id));
  if (!p) return;
  sheetId = Number(id); sheetQty = 1;
  const imgs = (p.im && p.im.length ? p.im : [p.i]).join('|');
  const off = offPct(p);
  sheet.innerHTML = `
    <button class="closeX" data-close aria-label="Close">×</button>
    <div class="sheetImgs">${imgs.split('|').map((src) => `<img src="${esc(src)}" alt="">`).join('')}</div>
    <h2>${esc(p.t)}</h2>
    <div class="prow"><b>${inr(p.p)}</b>${p.m ? `<span class="mrp">M.R.P.: <s>${inr(p.m)}</s></span>${off > 0 ? `<span class="off">(-${off}%)</span>` : ''}` : ''}</div>
    <p class="dl">FREE delivery above ${inr(FREE_OVER)} · ${inr(DELIVERY_FEE)} below</p>
    <div class="qty">
      <button data-sq="-1" aria-label="Less">−</button><span id="sq">1</span><button data-sq="1" aria-label="More">+</button>
    </div>
    <button class="primary" data-sheetadd>Add to cart</button>
    <div class="desc">
      <p>${esc(p.d[0] || '')}</p>
      ${p.d.length > 1 ? `<ul>${p.d.slice(1).map((line) => `<li>${esc(line)}</li>`).join('')}</ul>` : ''}
    </div>
  `;
  sheet.showModal();
}

function openCart() {
  const { lines, subtotal, delivery, total } = totals();
  if (!lines.length) {
    cartDlg.innerHTML = `<button class="closeX" data-close aria-label="Close">×</button>
      <h2>Your cart</h2><p class="cartEmpty">Your cart is empty.</p>
      <button class="primary" data-close>Browse products</button>`;
  } else {
    cartDlg.innerHTML = `<button class="closeX" data-close aria-label="Close">×</button>
      <h2>Your cart</h2>
      ${lines.map(({ p, qty }) => `<div class="crow">
        <img src="${esc(p.i)}" alt="">
        <div class="ci"><h3>${esc(p.t)}</h3><small>${inr(p.p)} each</small>
          <div class="cqty">
            <button data-cq="-1" data-id="${p.id}" aria-label="Less">−</button><span>${qty}</span>
            <button data-cq="1" data-id="${p.id}" aria-label="More">+</button>
            <button class="crm" data-rm="${p.id}">remove</button>
          </div>
        </div>
        <b>${inr(p.p * qty)}</b>
      </div>`).join('')}
      <div class="sum">
        <div><span>Subtotal</span><b>${inr(subtotal)}</b></div>
        <div><span>Delivery</span><b>${delivery ? inr(delivery) : 'Free'}</b></div>
        <div class="tot"><span>Total</span><b>${inr(total)}</b></div>
      </div>
      <button class="primary" id="waBtn">Order on WhatsApp</button>
      <p class="note">We confirm stock, delivery time and payment on WhatsApp before shipping.</p>`;
    $('#waBtn').addEventListener('click', sendWhatsApp);
  }
  cartDlg.showModal();
}

function sendWhatsApp() {
  const { lines, subtotal, delivery, total } = totals();
  if (!lines.length) return;
  const rows = lines.map(({ p, qty }, i) => `${i + 1}) ${p.t} — ${qty} × ${inr(p.p)} = ${inr(p.p * qty)}`);
  const msg = [
    "Hi JantaJugaad! I'd like to order:",
    '',
    ...rows,
    '',
    `Subtotal: ${inr(subtotal)}`,
    `Delivery: ${delivery ? inr(delivery) : 'Free'}`,
    `Total: ${inr(total)}`,
    '',
    'Name:',
    'Address:',
    'PIN:'
  ].join('\n');
  window.open('https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(msg), '_blank', 'noopener');
}

function addToCart(id, n = 1) {
  S.cart[id] = (S.cart[id] || 0) + n;
  saveCart(); renderCount();
}

function changeQty(id, d) {
  const next = (S.cart[id] || 0) + d;
  if (next <= 0) delete S.cart[id]; else S.cart[id] = next;
  saveCart(); renderCount();
}

const INFO = {
  shipping: `<h2>Shipping &amp; delivery</h2>
    <p>Delivery is ${inr(DELIVERY_FEE)} for orders under ${inr(FREE_OVER)}, and free above ${inr(FREE_OVER)}.</p>
    <p>Orders go through WhatsApp. We confirm stock, delivery time and payment with you there before shipping. We deliver across India.</p>`,
  returns: `<h2>Returns</h2>
    <p>7-day replacement. If your item arrives damaged or is not what you ordered, send us a photo on WhatsApp within 7 days of delivery and we will replace it.</p>`,
  contact: `<h2>Contact</h2>
    <p>WhatsApp: <a href="https://wa.me/${WA_NUMBER}" target="_blank" rel="noopener">+420 792 487 976</a></p>
    <p>Message us for any question about an order or a product.</p>`,
  privacy: `<h2>Privacy policy</h2>
    <p>We only ask for what an order needs: your name, your WhatsApp number and your delivery address. We use them to confirm and deliver your order, nothing else.</p>
    <p>We share delivery details with our courier and supplier only. We do not sell your data and we store no card or bank details — payments are arranged on WhatsApp.</p>
    <p>Your cart stays in your own browser. Questions or deletion requests: WhatsApp +420 792 487 976.</p>`,
  terms: `<h2>Terms of sale</h2>
    <p>Prices are in INR and include all taxes. Delivery is ${inr(DELIVERY_FEE)} under ${inr(FREE_OVER)}, free above ${inr(FREE_OVER)}.</p>
    <p>We confirm every order on WhatsApp — stock, delivery time and payment — before shipping. If an item is out of stock we cancel it and refund in full.</p>
    <p>7-day replacement for damaged or wrong items. Delivery time depends on your PIN code.</p>`
};

function openInfo(kind) {
  info.innerHTML = `${INFO[kind] || ''}<button class="ghost" data-close style="margin-top:12px">Close</button>`;
  info.showModal();
}

function resetAndRender() {
  S.limit = 48;
  render();
}

function init() {
  loadCart();
  Promise.all([
    fetch('data/products.json').then((r) => r.json()),
    fetch('data/sections.json').then((r) => r.json())
  ]).then(([products, sections]) => {
    S.products = products;
    S.byId = new Map(products.map((p) => [Number(p.id), p]));
    S.sections = sections;
    // drop cart entries that no longer exist
    for (const id of Object.keys(S.cart)) if (!S.byId.has(Number(id))) delete S.cart[id];
    saveCart();
    fillSearchCat(); renderChips(); renderCount(); buildTiles(); buildRows(); render();
  }).catch(() => {
    grid.innerHTML = '<p style="padding:20px">Could not load products. Check your connection and reload.</p>';
  });

  $('#q').addEventListener('input', (e) => { S.q = e.target.value; resetAndRender(); });
  $('#searchCat').addEventListener('change', (e) => applyFilter(e.target.value, null));
  $('#searchGo').addEventListener('click', () => $('#results').scrollIntoView({ behavior: 'smooth', block: 'start' }));
  $('#sort').addEventListener('change', (e) => { S.sort = e.target.value; resetAndRender(); });

  chips.addEventListener('click', (e) => {
    const b = e.target.closest('[data-chip]');
    if (!b) return;
    applyFilter(b.dataset.chip, null);
  });

  document.addEventListener('click', (e) => {
    const f = e.target.closest('[data-sec],[data-max]');
    if (f) {
      applyFilter(f.dataset.sec || 'all', f.dataset.max ? Number(f.dataset.max) : null);
      return;
    }
    const ar = e.target.closest('[data-scroll]');
    if (ar) {
      const box = ar.closest('.a-rwrap').querySelector('.a-rowscroll');
      box.scrollBy({ left: Number(ar.dataset.scroll) * 420, behavior: 'smooth' });
      return;
    }
    const add = e.target.closest('[data-add]');
    if (add) {
      addToCart(add.dataset.add);
      add.textContent = 'Added ✓';
      setTimeout(() => { add.textContent = 'Add to cart'; }, 900);
      return;
    }
    const card = e.target.closest('.card');
    if (card) openSheet(card.dataset.id);
  });

  $('#more').addEventListener('click', () => { S.limit += 48; render(); });
  $('#clearFilters').addEventListener('click', () => { S.q = ''; $('#q').value = ''; applyFilter('all', null); });
  $('#brandHome').addEventListener('click', (e) => { e.preventDefault(); S.q = ''; $('#q').value = ''; applyFilter('all', null); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  $('#cartBtn').addEventListener('click', () => { openCart(); });
  $('#toTop').addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  sheet.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) { sheet.close(); return; }
    const sq = e.target.closest('[data-sq]');
    if (sq) { sheetQty = Math.max(1, sheetQty + Number(sq.dataset.sq)); $('#sq').textContent = sheetQty; return; }
    if (e.target.closest('[data-sheetadd]')) { addToCart(sheetId, sheetQty); sheet.close(); openCart(); }
  });

  cartDlg.addEventListener('click', (e) => {
    if (e.target.closest('[data-close]')) { cartDlg.close(); return; }
    const cq = e.target.closest('[data-cq]');
    if (cq) { changeQty(Number(cq.dataset.id), Number(cq.dataset.cq)); openCart(); return; }
    const rm = e.target.closest('[data-rm]');
    if (rm) { delete S.cart[rm.dataset.rm]; saveCart(); renderCount(); openCart(); }
  });

  document.querySelectorAll('[data-info]').forEach((b) => b.addEventListener('click', () => openInfo(b.dataset.info)));
  info.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) info.close(); });

  // close dialog when clicking the backdrop
  for (const dlg of [sheet, cartDlg, info]) {
    dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  }
}

init();
