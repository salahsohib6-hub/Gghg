import { api } from '../api.js';
import {
  esc, icon, fmtLYD, stockInfo, openModal, errorMessage, emptyState, setFormError,
} from '../ui.js';

export default async function renderProduct(root, { params, ctx }) {
  root.innerHTML = `<div class="page-loading"><div class="spinner"></div><p>جارٍ تحميل المنتج…</p></div>`;
  let product;
  try {
    product = (await api('GET', `/api/products/${params.id}`)).product;
  } catch (err) {
    root.innerHTML = `<a class="back-link" href="#/">${icon('back')} رجوع للمتجر</a>` + emptyState({
      iconName: 'box',
      title: 'المنتج غير متوفر',
      text: errorMessage(err, 'المنتج غير موجود أو غير متاح حاليًا'),
      actionHtml: '<a class="btn btn-primary" href="#/">تصفح المنتجات</a>',
    });
    return;
  }

  const isCode = product.fulfillment === 'code';
  const soldOut = isCode && (product.sold_out || Number(product.stock) <= 0);
  const maxQty = isCode ? Math.max(1, Math.min(10, Number(product.stock) || 1)) : 10;
  const st = stockInfo(product);
  let qty = 1;
  let playerId = '';

  root.innerHTML = `
    <a class="back-link" href="#/">${icon('back')} رجوع للمتجر</a>
    <article class="card pd-card">
      <div class="pd-media">
        <img src="${esc(product.image_url || '/img/gift.svg')}" alt="${esc(product.name)}">
        ${product.badge ? `<span class="p-badge">${esc(product.badge)}</span>` : ''}
      </div>
      <div class="pd-info">
        <div class="pd-top">
          <span class="pd-cat"><span aria-hidden="true">${esc(product.category_icon || '🎮')}</span> ${esc(product.category_name)}</span>
          <span class="pill pill-${st.tone}">${esc(st.text)}</span>
          ${isCode && !soldOut ? `<span class="pill pill-muted">المتوفر: ${esc(product.stock)}</span>` : ''}
        </div>
        <h1 class="pd-name">${esc(product.name)}</h1>
        <div class="pd-price-row">
          <span class="pd-price">${fmtLYD(product.price)}</span>
          <span class="muted small">سعر الوحدة • بالدينار الليبي</span>
        </div>
        <p class="pd-desc">${esc(product.description || '')}</p>

        <div class="buy-box">
          ${product.requires_player_id ? `
          <label class="field">
            <span class="field-label">${esc(product.player_id_label || 'آي دي اللاعب')} <span class="req">*</span></span>
            <input class="input input-ltr" id="player-id" type="text" maxlength="80" placeholder="مثال: 5123456789" autocomplete="off" value="${esc(playerId)}" ${soldOut ? 'disabled' : ''}>
            <span class="field-hint">تأكد من كتابة الآي دي بشكل صحيح — سيتم الشحن إلى هذا الحساب مباشرةً.</span>
          </label>` : ''}

          <div class="opt-row">
            <div class="field">
              <span class="field-label">الكمية</span>
              <div class="stepper" role="group" aria-label="الكمية">
                <button type="button" id="qty-minus" aria-label="تقليل الكمية" ${soldOut ? 'disabled' : ''}>${icon('minus')}</button>
                <output id="qty-val" aria-live="polite">1</output>
                <button type="button" id="qty-plus" aria-label="زيادة الكمية" ${soldOut ? 'disabled' : ''}>${icon('plus')}</button>
              </div>
            </div>
            <div class="field">
              <span class="field-label">الإجمالي</span>
              <span class="total" id="total" aria-live="polite">${fmtLYD(product.price)}</span>
            </div>
          </div>

          <div class="wallet-line" id="wallet-line"></div>
          <p class="form-error" id="buy-error" hidden></p>
          <button type="button" class="btn btn-primary btn-lg btn-block" id="buy-btn" ${soldOut ? 'disabled' : ''}>
            ${soldOut ? 'نفدت الكمية حاليًا' : `${icon('bolt')} اشترِ الآن`}
          </button>
          <p class="small muted" style="text-align:center">
            بالضغط على الشراء ستوافق على <button type="button" class="link-btn" id="show-terms">الشروط والأحكام</button> ويتم الخصم تلقائيًا من محفظتك.
          </p>
        </div>
      </div>
    </article>
  `;

  const qtyVal = root.querySelector('#qty-val');
  const totalEl = root.querySelector('#total');
  const walletLine = root.querySelector('#wallet-line');
  const minusBtn = root.querySelector('#qty-minus');
  const plusBtn = root.querySelector('#qty-plus');
  const buyBtn = root.querySelector('#buy-btn');
  const errEl = root.querySelector('#buy-error');

  function refreshSummary() {
    qtyVal.textContent = String(qty);
    totalEl.textContent = fmtLYD(product.price * qty);
    minusBtn.disabled = soldOut || qty <= 1;
    plusBtn.disabled = soldOut || qty >= maxQty;
    const total = product.price * qty;
    const user = ctx.state.user;
    if (user) {
      const low = user.balance < total;
      walletLine.className = `wallet-line ${low ? 'low' : ''}`;
      walletLine.innerHTML = `${icon('wallet')} رصيد محفظتك: <strong>${esc(fmtLYD(user.balance))}</strong>
        ${low ? `<span class="pill pill-danger">الرصيد غير كافٍ</span> <a class="link" href="#/wallet">شحن المحفظة</a>` : ''}`;
    } else {
      walletLine.className = 'wallet-line';
      walletLine.innerHTML = `${icon('wallet')} <button type="button" class="link-btn" id="wallet-login">سجّل الدخول</button> لاستخدام محفظتك والشراء الفوري.`;
      const loginBtn = walletLine.querySelector('#wallet-login');
      if (loginBtn) loginBtn.addEventListener('click', () => ctx.openLogin({ onDone: () => ctx.renderRoute() }));
    }
  }

  function showErr(message) {
    setFormError(errEl, message);
  }

  function showInsufficient(err) {
    const d = err.details || {};
    const required = d.required !== undefined ? d.required : product.price * qty;
    const balance = d.balance !== undefined ? d.balance : (ctx.state.user ? ctx.state.user.balance : 0);
    openModal({
      title: 'الرصيد غير كافٍ',
      size: 'sm',
      body: `<div class="notice notice-warn">${icon('warning')}<div>${esc(err.message || 'رصيد محفظتك غير كافٍ لإتمام الشراء')}</div></div>
        <div class="kv-grid">
          <div class="kv"><span class="k">المطلوب</span><span class="v">${esc(fmtLYD(required))}</span></div>
          <div class="kv"><span class="k">رصيدك الحالي</span><span class="v">${esc(fmtLYD(balance))}</span></div>
        </div>
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" data-act="cancel">إلغاء</button>
          <a class="btn btn-primary" href="#/wallet" data-act="go">${icon('wallet')} شحن المحفظة</a>
        </div>`,
      onMount: (m) => {
        m.body.querySelector('[data-act="cancel"]').addEventListener('click', () => m.close());
        m.body.querySelector('[data-act="go"]').addEventListener('click', () => m.close());
      },
    });
  }

  function showSuccess(order) {
    const codes = order.codes || [];
    const isAuto = codes.length > 0;
    const body = isAuto ? `
      <div class="success-hero">
        <div class="success-ic">${icon('check')}</div>
        <h3>تم الشراء بنجاح 🎉</h3>
        <p>${esc(order.product_name)} × ${esc(order.qty)} — تم خصم ${esc(fmtLYD(order.total))} من محفظتك</p>
      </div>
      <div class="codes-list">
        ${codes.map((c) => `<div class="code-box">
          <span class="code-value mono">${esc(c.code)}</span>
          <button type="button" class="copy-btn" data-copy="${esc(c.code)}">${icon('copy')} نسخ</button>
        </div>`).join('')}
      </div>
      <div class="notice notice-warn">${icon('warning')}<div>احتفظ بالأكواد ولا تشاركها مع أي شخص. الأكواد غير قابلة للاستبدال أو الاسترجاع بعد ظهورها.</div></div>
      <div class="modal-actions">
        ${codes.length > 1 ? `<button type="button" class="btn btn-secondary" data-copy-all="1">${icon('copy')} نسخ جميع الأكواد</button>` : ''}
        <a class="btn btn-ghost" href="#/orders" data-close-modal>${icon('orders')} طلباتي</a>
        <button type="button" class="btn btn-primary" data-close-modal>${icon('check')} تم</button>
      </div>` : `
      <div class="success-hero">
        <div class="success-ic">${icon('check')}</div>
        <h3>تم استلام طلبك بنجاح</h3>
        <p>${esc(order.product_name)} × ${esc(order.qty)} — ${esc(fmtLYD(order.total))}</p>
      </div>
      <div class="notice notice-info">${icon('clock')}<div>سيتم تنفيذ الشحن إلى الحساب <strong class="mono">${esc(order.player_id)}</strong> خلال دقائق. يمكنك متابعة حالة الطلب من صفحة «طلباتي».</div></div>
      <div class="modal-actions">
        <a class="btn btn-ghost" href="#/orders" data-close-modal>${icon('orders')} طلباتي</a>
        <button type="button" class="btn btn-primary" data-close-modal>${icon('check')} تم</button>
      </div>`;

    openModal({
      title: isAuto ? 'أكوادك جاهزة!' : 'تم تأكيد الطلب',
      size: 'md',
      body,
      onMount: (m) => {
        m.body.addEventListener('click', (e) => {
          const copyBtn = e.target.closest('[data-copy]');
          if (copyBtn) {
            ctx.copyText(copyBtn.dataset.copy);
            return;
          }
          if (e.target.closest('[data-copy-all]')) {
            ctx.copyText(codes.map((c) => c.code).join('\n'));
            return;
          }
          if (e.target.closest('[data-close-modal]')) m.close();
        });
      },
      onClose: () => { ctx.renderRoute(); },
    });
  }

  minusBtn.addEventListener('click', () => {
    if (qty > 1) { qty -= 1; refreshSummary(); }
  });
  plusBtn.addEventListener('click', () => {
    if (qty < maxQty) { qty += 1; refreshSummary(); }
  });
  root.querySelector('#show-terms').addEventListener('click', () => ctx.viewTerms());

  buyBtn.addEventListener('click', async () => {
    if (soldOut) return;
    showErr('');
    const pidInput = root.querySelector('#player-id');
    if (product.requires_player_id) {
      playerId = (pidInput ? pidInput.value : '').trim();
      if (playerId.length < 2) {
        showErr(`أدخل ${product.player_id_label || 'آي دي اللاعب'} بشكل صحيح أولًا`);
        if (pidInput) pidInput.focus();
        return;
      }
    }
    if (!ctx.state.user) {
      ctx.openLogin({ onDone: () => ctx.renderRoute() });
      return;
    }
    const version = await ctx.withTerms(isCode ? 'أوافق وأكمل الشراء' : 'أوافق وأرسل الطلب');
    if (version === null) return;
    const old = buyBtn.innerHTML;
    buyBtn.disabled = true;
    buyBtn.innerHTML = '<span class="spinner spinner-sm"></span> جارٍ تنفيذ الطلب…';
    try {
      const payload = { product_id: product.id, qty, terms_accepted: true, terms_version: version };
      if (product.requires_player_id) payload.player_id = playerId;
      const res = await api('POST', '/api/orders', payload);
      if (res.balance !== undefined && ctx.state.user) {
        ctx.state.user = { ...ctx.state.user, balance: res.balance };
        ctx.refreshChrome();
      }
      ctx.refreshStoreSilent();
      showSuccess(res.order);
    } catch (err) {
      if (ctx.handleAuthError(err)) return;
      if (buyBtn.isConnected) {
        buyBtn.disabled = false;
        buyBtn.innerHTML = old;
      }
      if (err.code === 'TERMS_CHANGED') {
        ctx.toast(err.message, 'error');
        return;
      }
      if (err.code === 'INSUFFICIENT_BALANCE') {
        showInsufficient(err);
        return;
      }
      if (err.code === 'OUT_OF_STOCK') {
        ctx.toast(err.message, 'error');
        ctx.renderRoute();
        return;
      }
      showErr(errorMessage(err));
      ctx.toast(errorMessage(err), 'error');
    }
  });

  refreshSummary();
}
