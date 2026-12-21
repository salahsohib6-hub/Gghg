/* عناصر واجهة مشتركة: أيقونات، تنبيهات، نوافذ منبثقة، تنسيقات، ومساعدات */

export function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* --------------------------------- الأيقونات --------------------------------- */

const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
  orders: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2Z"/><path d="M9 8h6M9 12h6"/>',
  wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9H5a2 2 0 0 1-2-2Z"/><circle cx="16.5" cy="14" r="1.2" fill="currentColor" stroke="none"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.2-4 4.2-6 8-6s6.8 2 8 6"/>',
  shield: '<path d="M12 3 4 6v6c0 4.5 3.2 7.8 8 9 4.8-1.2 8-4.5 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/>',
  back: '<path d="M9 6l6 6-6 6"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/><path d="M10 11v6M14 11v6"/>',
  edit: '<path d="M4 20h4l10.5-10.5-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  logout: '<path d="M10 4H5v16h5"/><path d="M14 8l4 4-4 4"/><path d="M18 12H9"/>',
  external: '<path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  upload: '<path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/><path d="M7 15h4"/>',
  phone: '<path d="M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z"/><path d="M11 18h2"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>',
  refresh: '<path d="M20 11a8 8 0 0 0-14.5-4"/><path d="M4 4v4h4"/><path d="M4 13a8 8 0 0 0 14.5 4"/><path d="M20 20v-4h-4"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2Z"/><path d="M9 8h6M9 12h4"/>',
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
  tag: '<path d="M3 12V4h8l9 9-8 8-9-9Z"/><circle cx="7.5" cy="8.5" r="1.3" fill="currentColor" stroke="none"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8-8"/><path d="m16 7 2 2M14 9l2 2"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1.1" fill="currentColor" stroke="none"/><circle cx="4" cy="12" r="1.1" fill="currentColor" stroke="none"/><circle cx="4" cy="18" r="1.1" fill="currentColor" stroke="none"/>',
  trend: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.4 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.4-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.2-.8.2-1.2Z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><circle cx="12" cy="7.5" r="0.9" fill="currentColor" stroke="none"/>',
  warning: '<path d="M12 3 2 21h20L12 3Z"/><path d="M12 9v5"/><circle cx="12" cy="17.5" r="0.9" fill="currentColor" stroke="none"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  gift: '<rect x="3" y="8" width="18" height="5" rx="1"/><path d="M5 13v8h14v-8"/><path d="M12 8v13"/><path d="M12 8C9 8 7 6.5 7.5 5S11 4 12 8Zm0 0c3 0 5-1.5 4.5-3S13 4 12 8Z"/>',
  whatsapp: '<path d="M4 20l1.4-4A8 8 0 1 1 12 20a8.3 8.3 0 0 1-4-1L4 20Z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5.6 0 1-.8.6-1.2l-1.3-1-1 .8c-1-.4-1.9-1.3-2.4-2.3l.8-1-1-1.3c-.4-.4-1.2 0-1.2.5Z"/>',
  send: '<path d="M21 3 3 10.5l7 2.5 2.5 7L21 3Z"/><path d="m10 13 5-5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  box: '<path d="M3 8l9-5 9 5v8l-9 5-9-5V8Z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  download: '<path d="M12 4v11"/><path d="m7 10.5 5 5 5-5"/><path d="M4 19.5h16"/>',
  share: '<path d="M12 15V4"/><path d="m8 7.5 4-4 4 4"/><path d="M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"/>',
};

export function icon(name, cls = '') {
  const body = ICONS[name] || '';
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

/* --------------------------------- التنسيقات --------------------------------- */

/** 20000 -> "20.000 د.ل" */
export function fmtLYD(dirhams) {
  const n = Number(dirhams || 0) / 1000;
  return `${n.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} د.ل`;
}

/** 20000 -> "20.000" (بدون رمز العملة) */
export function fmtNum(dirhams) {
  const n = Number(dirhams || 0) / 1000;
  return n.toLocaleString('en-US', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
}

/** 20000 -> "20" لقيمة حقل الإدخال */
export function amountInput(dirhams) {
  const n = Number(dirhams || 0) / 1000;
  return String(Number(n.toFixed(3)));
}

export function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat('ar-LY-u-nu-latn', {
      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 16).replace('T', ' ');
  }
}

export const METHOD_LABEL = { madaar: 'المدار', libyana: 'ليبيانا', card: 'بطاقة أونلاين' };
export const methodLabel = (m) => METHOD_LABEL[m] || m || '—';

export const TX_TYPE = {
  topup: 'شحن محفظة',
  purchase: 'شراء منتج',
  refund: 'استرجاع مبلغ',
  withdraw: 'سحب رصيد',
  withdraw_refund: 'إعادة مبلغ سحب',
  admin_credit: 'إضافة من الإدارة',
  admin_debit: 'خصم من الإدارة',
};
export const txTypeLabel = (t) => TX_TYPE[t] || t;

const TOPUP_STATUS = {
  pending: ['قيد المراجعة', 'warn'],
  approved: ['معتمد', 'success'],
  rejected: ['مرفوض', 'danger'],
  expired: ['منتهي', 'muted'],
  cancelled: ['ملغي', 'muted'],
};
const ORDER_STATUS = {
  completed: ['مكتمل', 'success'],
  processing: ['قيد التنفيذ', 'warn'],
  cancelled: ['ملغي', 'danger'],
};
const WITHDRAW_STATUS = {
  pending: ['قيد المعالجة', 'warn'],
  paid: ['تم التحويل', 'success'],
  rejected: ['مرفوض', 'danger'],
};
const ROLE_LABEL = {
  owner: ['المالك', 'gold'],
  admin: ['مشرف', 'info'],
  user: ['عضو', 'muted'],
};

export function pill(label, tone = 'muted') {
  return `<span class="pill pill-${tone}">${esc(label)}</span>`;
}
export function topupStatus(status) {
  const [label, tone] = TOPUP_STATUS[status] || [status, 'muted'];
  return pill(label, tone);
}
export function orderStatus(status) {
  const [label, tone] = ORDER_STATUS[status] || [status, 'muted'];
  return pill(label, tone);
}
export function withdrawStatus(status) {
  const [label, tone] = WITHDRAW_STATUS[status] || [status, 'muted'];
  return pill(label, tone);
}
export function rolePill(role) {
  const [label, tone] = ROLE_LABEL[role] || [role, 'muted'];
  return pill(label, tone);
}
export const roleLabel = (role) => (ROLE_LABEL[role] || [role])[0];

/** يعيد حالة توفر المنتج: { text, tone } */
export function stockInfo(p) {
  if (p.fulfillment === 'code') {
    if (p.sold_out || Number(p.stock) <= 0) return { text: 'نفدت الكمية', tone: 'danger' };
    if (Number(p.stock) <= 3) return { text: `باقي ${p.stock} فقط`, tone: 'warn' };
    return { text: 'متوفر — تسليم فوري', tone: 'success' };
  }
  return { text: p.requires_player_id ? 'شحن يدوي — يتطلب آي دي اللاعب' : 'شحن يدوي سريع', tone: 'info' };
}

/* --------------------------------- التنبيهات --------------------------------- */

export function toast(message, type = 'info', ms = 3800) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = `toast toast-${type}`;
  el.setAttribute('role', type === 'error' ? 'alert' : 'status');
  const ic = type === 'success' ? 'check' : type === 'error' ? 'warning' : 'info';
  el.innerHTML = `${icon(ic)}<span></span>`;
  el.querySelector('span').textContent = String(message ?? '');
  root.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 260);
  }, ms);
}

/* --------------------------------- النوافذ المنبثقة --------------------------------- */

const modalStack = [];

export function openModal({ title = '', body = '', size = '', dismissible = true, className = '', onMount, onClose } = {}) {
  const root = document.getElementById('modal-root');
  const overlay = document.createElement('div');
  overlay.className = 'modal-overlay';
  const dialog = document.createElement('div');
  dialog.className = `modal ${size ? `modal-${size}` : ''} ${className}`.trim();
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');
  dialog.tabIndex = -1;
  const titleId = `modal-title-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  dialog.setAttribute('aria-labelledby', titleId);
  dialog.innerHTML = `
    <div class="modal-head">
      <h3 class="modal-title" id="${titleId}"></h3>
      <button type="button" class="icon-btn modal-close" aria-label="إغلاق">${icon('x')}</button>
    </div>
    <div class="modal-body"></div>`;
  dialog.querySelector('.modal-title').textContent = title;
  const closeBtn = dialog.querySelector('.modal-close');
  if (!dismissible) closeBtn.hidden = true;
  const bodyEl = dialog.querySelector('.modal-body');
  if (typeof body === 'string') bodyEl.innerHTML = body;
  else if (body instanceof Node) bodyEl.appendChild(body);
  overlay.appendChild(dialog);
  root.appendChild(overlay);

  let closed = false;
  const entry = { overlay, dialog, body: bodyEl, close };
  function close(result) {
    if (closed) return;
    closed = true;
    overlay.classList.remove('show');
    document.removeEventListener('keydown', onKey);
    const idx = modalStack.indexOf(entry);
    if (idx >= 0) modalStack.splice(idx, 1);
    if (!modalStack.length) document.body.classList.remove('modal-open');
    setTimeout(() => overlay.remove(), 200);
    try { onClose?.(result); } catch (err) { console.error(err); }
  }
  function onKey(e) {
    if (e.key === 'Escape' && dismissible && modalStack[modalStack.length - 1] === entry) close();
  }
  closeBtn.addEventListener('click', () => { if (dismissible) close(); });
  overlay.addEventListener('mousedown', (e) => { if (e.target === overlay && dismissible) close(); });
  document.addEventListener('keydown', onKey);
  modalStack.push(entry);
  document.body.classList.add('modal-open');
  requestAnimationFrame(() => {
    overlay.classList.add('show');
    try { dialog.focus({ preventScroll: true }); } catch { /* ignore */ }
  });
  try { onMount?.(entry); } catch (err) { console.error(err); }
  return entry;
}

export function closeAllModals() {
  for (const m of [...modalStack]) m.close();
}

export function confirmDialog({
  title = 'تأكيد', message = '', confirmText = 'تأكيد', cancelText = 'إلغاء', danger = false,
} = {}) {
  return new Promise((resolve) => {
    let done = false;
    const m = openModal({
      title,
      size: 'sm',
      body: `<p class="confirm-text"></p>
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" data-act="cancel">${esc(cancelText)}</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-act="ok">${esc(confirmText)}</button>
        </div>`,
      onClose: () => { if (!done) { done = true; resolve(false); } },
    });
    m.body.querySelector('.confirm-text').textContent = message;
    m.body.querySelector('[data-act="cancel"]').addEventListener('click', () => m.close());
    m.body.querySelector('[data-act="ok"]').addEventListener('click', () => { done = true; m.close(); resolve(true); });
  });
}

export function promptDialog({
  title = 'إدخال', label = '', placeholder = '', value = '', required = false, multiline = false,
  confirmText = 'تأكيد', cancelText = 'إلغاء', hint = '', danger = false, inputType = 'text',
  maxLength = 500, pattern = '', patternMessage = '',
} = {}) {
  return new Promise((resolve) => {
    let done = false;
    const fieldHtml = multiline
      ? `<textarea class="input" id="prompt-input" rows="4" maxlength="${maxLength}" placeholder="${esc(placeholder)}">${esc(value)}</textarea>`
      : `<input class="input" id="prompt-input" type="${esc(inputType)}" inputmode="${inputType === 'text' ? 'text' : 'decimal'}" maxlength="${maxLength}" value="${esc(value)}" placeholder="${esc(placeholder)}" autocomplete="off">`;
    const m = openModal({
      title,
      size: 'sm',
      body: `<form class="form" id="prompt-form" novalidate>
        ${label ? `<label class="field"><span class="field-label">${esc(label)}</span>${fieldHtml}</label>` : fieldHtml}
        ${hint ? `<p class="field-hint">${esc(hint)}</p>` : ''}
        <p class="form-error" id="prompt-error" hidden></p>
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" data-act="cancel">${esc(cancelText)}</button>
          <button type="submit" class="btn ${danger ? 'btn-danger' : 'btn-primary'}">${esc(confirmText)}</button>
        </div>
      </form>`,
      onClose: () => { if (!done) { done = true; resolve(null); } },
    });
    const input = m.body.querySelector('#prompt-input');
    const err = m.body.querySelector('#prompt-error');
    m.body.querySelector('[data-act="cancel"]').addEventListener('click', () => m.close());
    m.body.querySelector('#prompt-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const v = input.value.trim();
      if (required && !v) {
        err.textContent = 'هذا الحقل مطلوب';
        err.hidden = false;
        input.focus();
        return;
      }
      if (v && pattern && !new RegExp(pattern).test(v)) {
        err.textContent = patternMessage || 'القيمة غير صحيحة';
        err.hidden = false;
        input.focus();
        return;
      }
      done = true;
      m.close();
      resolve(v);
    });
    setTimeout(() => input.focus(), 60);
  });
}

export function termsModal(terms, { actionLabel = 'أوافق وأكمل' } = {}) {
  return new Promise((resolve) => {
    let done = false;
    const version = terms?.version ?? '';
    const m = openModal({
      title: 'الشروط والأحكام',
      size: 'md',
      body: `<div class="terms-meta">نسخة الشروط رقم <strong>${esc(version)}</strong>${terms?.updated_at ? ` — آخر تحديث: ${esc(fmtDate(terms.updated_at))}` : ''}</div>
        <div class="terms-scroll" tabindex="0" aria-label="نص الشروط والأحكام"></div>
        <label class="check-row">
          <input type="checkbox" id="terms-check">
          <span>قرأت الشروط والأحكام وأوافق عليها، وأفهم أن الشراء يتم بخصم تلقائي من محفظتي وأن الأكواد غير قابلة للاسترجاع بعد ظهورها.</span>
        </label>
        <div class="modal-actions">
          <button type="button" class="btn btn-ghost" data-act="cancel">إلغاء</button>
          <button type="button" class="btn btn-primary" id="terms-accept" disabled>${esc(actionLabel)}</button>
        </div>`,
      onClose: () => { if (!done) { done = true; resolve(false); } },
    });
    m.body.querySelector('.terms-scroll').textContent = terms?.text || '';
    const check = m.body.querySelector('#terms-check');
    const accept = m.body.querySelector('#terms-accept');
    check.addEventListener('change', () => { accept.disabled = !check.checked; });
    m.body.querySelector('[data-act="cancel"]').addEventListener('click', () => m.close());
    accept.addEventListener('click', () => {
      if (!check.checked) return;
      done = true;
      m.close();
      resolve(true);
    });
  });
}

/* --------------------------------- النسخ والصور --------------------------------- */

export async function copyText(text) {
  const value = String(text ?? '');
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      toast('تم النسخ إلى الحافظة', 'success', 2200);
      return true;
    }
  } catch { /* fallback below */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = value;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.inset = '0';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    toast(ok ? 'تم النسخ إلى الحافظة' : 'تعذّر النسخ، انسخ الكود يدويًا', ok ? 'success' : 'error', 2200);
    return ok;
  } catch {
    toast('تعذّر النسخ، انسخ الكود يدويًا', 'error');
    return false;
  }
}

export function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('تعذّر قراءة الملف'));
    reader.readAsDataURL(file);
  });
}

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('تعذّر قراءة الصورة'));
    img.src = src;
  });
}

/** ضغط صورة واختيارها كـ data URL بحجم مناسب قبل الرفع (يتم ذلك في المتصفح) */
export async function compressImage(file, { maxDim = 1280, maxBytes = 1_100_000, allowGif = true } = {}) {
  if (!file || !/^image\//.test(file.type || '')) throw new Error('اختر ملف صورة صالحًا (PNG أو JPG أو WEBP)');
  const raw = await readFileAsDataURL(file);
  if (/^data:image\/(png|jpeg|webp);base64,/.test(raw) && raw.length <= maxBytes) return raw;
  if (allowGif && /^data:image\/gif;base64,/.test(raw) && raw.length <= maxBytes) return raw;
  const img = await loadImage(raw);
  const nw = img.naturalWidth || img.width;
  const nh = img.naturalHeight || img.height;
  let scale = Math.min(1, maxDim / Math.max(nw, nh));
  let quality = 0.85;
  let out = '';
  for (let attempt = 0; attempt < 9; attempt++) {
    const w = Math.max(1, Math.round(nw * scale));
    const h = Math.max(1, Math.round(nh * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c2d = canvas.getContext('2d');
    c2d.fillStyle = '#ffffff';
    c2d.fillRect(0, 0, w, h);
    c2d.drawImage(img, 0, 0, w, h);
    out = canvas.toDataURL('image/jpeg', quality);
    if (out.length <= maxBytes) return out;
    if (quality > 0.55) quality -= 0.1;
    else scale *= 0.8;
  }
  if (out.length > maxBytes) throw new Error('الصورة كبيرة جدًا حتى بعد الضغط، اختر صورة أصغر');
  return out;
}

/* --------------------------------- مساعدات النماذج --------------------------------- */

export function setFormError(el, message) {
  if (!el) return;
  if (!message) {
    el.hidden = true;
    el.textContent = '';
    return;
  }
  el.textContent = message;
  el.hidden = false;
}

export function errorMessage(err, fallback = 'حدث خطأ غير متوقع، حاول مرة أخرى') {
  return (err && typeof err.message === 'string' && err.message) || fallback;
}

/** مربع حالة فارغة */
export function emptyState({ iconName = 'box', title = '', text = '', actionHtml = '' } = {}) {
  return `<div class="empty-state">
    <div class="empty-ic">${icon(iconName)}</div>
    <h3>${esc(title)}</h3>
    ${text ? `<p>${esc(text)}</p>` : ''}
    ${actionHtml}
  </div>`;
}

/** بطاقة قائمة منسدلة لنتيجة مسح؟ لا — نستخدم <select class="input"> مباشرة */
