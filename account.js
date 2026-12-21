import {
  esc, icon, fmtLYD, fmtDate, rolePill, roleLabel, errorMessage,
} from '../ui.js';

function waHref(value) {
  let digits = String(value || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) digits = digits.slice(2);
  else if (digits.startsWith('0')) digits = `218${digits.slice(1)}`;
  return digits.length >= 8 ? `https://wa.me/${digits}` : '';
}

function tgHref(value) {
  const v = String(value || '').trim();
  if (!v) return '';
  if (/^https?:\/\/(t\.me|telegram\.me)\//i.test(v)) return v;
  const id = v.replace(/^@/, '').replace(/^https?:\/\/(t\.me|telegram\.me)\//i, '');
  return /^[A-Za-z0-9_]{3,64}$/.test(id) ? `https://t.me/${id}` : '';
}

export default async function renderAccount(root, { ctx }) {
  const user = ctx.state.user;
  if (!user) {
    root.innerHTML = `<div class="page-head"><h1 class="page-title">${icon('user')} حسابي</h1></div>
      <div class="auth-gate">
        <div class="lock-ic">${icon('user')}</div>
        <h2>مرحبًا بك في ${esc((ctx.state.store && ctx.state.store.settings.store_name) || 'PROGAMING')}</h2>
        <p>سجّل الدخول بحساب قوقل (أو بالدخول التجريبي أثناء التجربة) للوصول إلى محفظتك وطلباتك وأكوادك.</p>
        <button type="button" class="btn btn-primary btn-lg" id="account-login">${icon('user')} تسجيل الدخول</button>
        ${!(typeof ctx.isStandalone === 'function' && ctx.isStandalone()) ? `<button type="button" class="btn btn-secondary btn-lg" id="account-install">${icon('download')} تثبيت التطبيق على جهازك</button>` : ''}
        <p class="owner-note">ليس لديك حساب بعد؟ أول تسجيل دخول ينشئ حسابك تلقائيًا.</p>
      </div>`;
    root.querySelector('#account-login').addEventListener('click', () => ctx.openLogin({ onDone: () => ctx.renderRoute() }));
    const instBtn = root.querySelector('#account-install');
    if (instBtn) instBtn.addEventListener('click', () => ctx.installApp());
    return;
  }

  // تحديث بيانات المستخدم من الخادم (قد يتغير الرصيد أو الصلاحية)
  try {
    const me = await ctx.refreshUser();
    if (me) {
      const fresh = me;
      if (fresh.id === user.id) {
        const s = ctx.state.store && ctx.state.store.settings;
        const whatsapp = s ? waHref(s.support_whatsapp) : '';
        const telegram = s ? tgHref(s.support_telegram) : '';
        const staff = fresh.role === 'admin' || fresh.role === 'owner';
        const initial = (fresh.name || '؟').trim().charAt(0);
        const isApp = typeof ctx.isStandalone === 'function' ? ctx.isStandalone() : false;

        root.innerHTML = `
          <div class="page-head"><h1 class="page-title">${icon('user')} حسابي</h1></div>
          <section class="profile-card">
            <div class="avatar-lg">${fresh.picture ? `<img src="${esc(fresh.picture)}" alt="">` : esc(initial)}</div>
            <div class="profile-info">
              <h2>${esc(fresh.name || 'بدون اسم')}</h2>
              <div class="email">${esc(fresh.email || '')}</div>
              <div class="profile-badges">
                ${rolePill(fresh.role)}
                <span class="pill pill-violet">${icon('wallet')} ${esc(fmtLYD(fresh.balance))}</span>
                ${fresh.created_at ? `<span class="pill pill-muted">عضو منذ ${esc(fmtDate(fresh.created_at))}</span>` : ''}
              </div>
            </div>
          </section>

          <div class="section-head"><h2 class="section-title">${icon('bolt')} وصول سريع</h2></div>
          <div class="quick-grid">
            <a class="quick-link" href="#/wallet">
              <span class="qi">${icon('wallet')}</span>
              <strong>المحفظة</strong>
              <small>شحن الرصيد وسحب الأرباح وسجل الحركات</small>
            </a>
            <a class="quick-link" href="#/orders">
              <span class="qi">${icon('orders')}</span>
              <strong>طلباتي</strong>
              <small>أكوادك الجاهزة ومتابعة طلبات الشحن</small>
            </a>
            <a class="quick-link" href="#/">
              <span class="qi">${icon('gift')}</span>
              <strong>المتجر</strong>
              <small>تصفّح بطاقات الألعاب والاشتراكات</small>
            </a>
            ${staff ? `<a class="quick-link" href="#/admin">
              <span class="qi">${icon('shield')}</span>
              <strong>لوحة التحكم</strong>
              <small>${fresh.role === 'owner' ? 'إدارة كاملة للمتجر والصلاحيات' : 'إدارة المنتجات والطلبات'}</small>
            </a>` : `<button type="button" class="quick-link" id="quick-terms">
              <span class="qi">${icon('receipt')}</span>
              <strong>الشروط والأحكام</strong>
              <small>اطّلع على نسخة الشروط الحالية</small>
            </button>`}
          </div>

          <div class="section-head"><h2 class="section-title">${icon('list')} المزيد</h2></div>
          <div class="menu-list">
            ${!isApp ? `<button type="button" class="menu-item" id="menu-install">${icon('download')} <span>تثبيت التطبيق على جهازك</span><span class="spacer"></span>${icon('back')}</button>` : ''}
            <button type="button" class="menu-item" id="menu-terms">${icon('receipt')} <span>الشروط والأحكام</span><span class="spacer"></span>${icon('back')}</button>
            ${whatsapp ? `<a class="menu-item" href="${esc(whatsapp)}" target="_blank" rel="noopener">${icon('whatsapp')} <span>تواصل عبر واتساب</span><span class="spacer"></span>${icon('external')}</a>` : ''}
            ${telegram ? `<a class="menu-item" href="${esc(telegram)}" target="_blank" rel="noopener">${icon('send')} <span>تواصل عبر تيليجرام</span><span class="spacer"></span>${icon('external')}</a>` : ''}
            <button type="button" class="menu-item danger" id="menu-logout">${icon('logout')} <span>تسجيل الخروج</span></button>
          </div>

          ${(!whatsapp && !telegram) ? `<div class="notice notice-info" style="margin-top:12px">${icon('info')}<div>لم تُضف وسائل تواصل للدعم بعد — يمكن للمالك إضافتها من إعدادات لوحة التحكم.</div></div>` : ''}

          <p class="footer">${esc((ctx.state.store && ctx.state.store.settings.store_name) || 'PROGAMING')} • صلاحيتك الحالية: ${esc(roleLabel(fresh.role))}</p>`;

        const openTerms = () => ctx.viewTerms();
        const inst = root.querySelector('#menu-install');
        if (inst) inst.addEventListener('click', () => ctx.installApp());
        const t1 = root.querySelector('#menu-terms');
        if (t1) t1.addEventListener('click', openTerms);
        const t2 = root.querySelector('#quick-terms');
        if (t2) t2.addEventListener('click', openTerms);
        const lo = root.querySelector('#menu-logout');
        if (lo) lo.addEventListener('click', () => ctx.logout());
        return;
      }
    }
  } catch (err) {
    if (!ctx.handleAuthError(err)) {
      root.innerHTML = `<div class="empty-state">
        <div class="empty-ic">${icon('warning')}</div>
        <h3>تعذّر تحميل الحساب</h3>
        <p>${esc(errorMessage(err))}</p>
        <button type="button" class="btn btn-primary" id="account-retry">إعادة المحاولة</button>
      </div>`;
      root.querySelector('#account-retry').addEventListener('click', () => ctx.renderRoute());
      return;
    }
  }
  if (!ctx.state.user) ctx.renderRoute();
}
