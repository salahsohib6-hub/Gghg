import { esc, icon, fmtLYD, stockInfo, emptyState, errorMessage } from '../ui.js';

/** فلتر محلي للصفحة الرئيسية (يبقى عند العودة من صفحة منتج) */
const filter = { category: null, q: '' };

function countLabel(n) {
  if (n === 0) return 'لا توجد منتجات مطابقة';
  if (n === 1) return 'منتج واحد';
  if (n === 2) return 'منتجان';
  if (n <= 10) return `${n} منتجات`;
  return `${n} منتجًا`;
}

function cardHtml(p) {
  const st = stockInfo(p);
  const sold = p.fulfillment === 'code' && (p.sold_out || Number(p.stock) <= 0);
  return `<a class="p-card ${sold ? 'is-soldout' : ''}" href="#/product/${p.id}" aria-label="${esc(p.name)} — ${esc(fmtLYD(p.price))}">
    <div class="p-media">
      <img src="${esc(p.image_url || '/img/gift.svg')}" alt="${esc(p.name)}" loading="lazy">
      ${p.badge ? `<span class="p-badge">${esc(p.badge)}</span>` : ''}
      <span class="p-stock tone-${st.tone}">${esc(st.text)}</span>
    </div>
    <div class="p-body">
      <span class="p-cat"><span aria-hidden="true">${esc(p.category_icon || '🎮')}</span> ${esc(p.category_name)}</span>
      <h3 class="p-name">${esc(p.name)}</h3>
      <div class="p-foot">
        <span class="p-price">${fmtLYD(p.price)}</span>
        <span class="p-cta">${sold ? 'نفدت الكمية' : 'اشترِ الآن'}</span>
      </div>
    </div>
  </a>`;
}

export default async function renderHome(root, { ctx }) {
  await ctx.refreshStoreSilent();
  const store = ctx.state.store;
  if (!store) {
    root.innerHTML = `<div class="empty-state">
      <div class="empty-ic">${icon('warning')}</div>
      <h3>تعذّر تحميل المتجر</h3>
      <p>تأكد من اتصالك بالإنترنت ثم أعد المحاولة.</p>
      <button type="button" class="btn btn-primary" id="retry-store">إعادة المحاولة</button>
    </div>`;
    root.querySelector('#retry-store').addEventListener('click', async () => {
      try {
        await ctx.refreshStore();
        ctx.renderRoute();
      } catch (err) {
        ctx.toast(errorMessage(err), 'error');
      }
    });
    return;
  }

  const { products, categories, settings } = store;
  const storeName = settings.store_name || 'PROGAMING';
  const isEmptyStore = products.length === 0;
  const staff = typeof ctx.isStaff === 'function' ? ctx.isStaff() : false;
  if (filter.category !== null && !categories.some((c) => c.id === filter.category)) filter.category = null;

  const ownerSetupHtml = `
    <div class="owner-setup" id="owner-setup">
      <div class="owner-setup-ic">${icon('bolt')}</div>
      <span class="owner-setup-tag">${icon('shield')} نسخة المالك — متجرك الخاص</span>
      <h2>متجرك جاهز للانطلاق 🚀</h2>
      <p>المتجر فارغ حاليًا وأنت المالك. ابدأ بإضافة أول قسم ثم أول منتج وأكواده، وستظهر منتجاتك هنا فورًا لكل الزوار.</p>
      <div class="owner-setup-actions">
        <a class="btn btn-primary" href="#/admin?tab=categories">${icon('grid')} إضافة قسم</a>
        <a class="btn btn-secondary" href="#/admin?tab=products">${icon('gift')} إضافة منتج</a>
        <a class="btn btn-secondary" href="#/admin?tab=codes">${icon('key')} إضافة أكواد</a>
        <a class="btn btn-ghost" href="#/admin?tab=settings">${icon('settings')} الإعدادات</a>
      </div>
      <ol class="owner-steps">
        <li><strong>1. الإعدادات</strong><span>اسم المتجر، الإعلان، أرقام المدار وليبيانا، وسائل التواصل والشروط.</span></li>
        <li><strong>2. الأقسام</strong><span>أنشئ أقسامك مثل: ستيم، ببجي موبايل، إكس بوكس، بلايستيشن…</span></li>
        <li><strong>3. المنتجات</strong><span>أضف المنتج بالسعر والصورة والوصف، واختر التسليم: كود تلقائي أو شحن يدوي بالآي دي.</span></li>
        <li><strong>4. الأكواد</strong><span>الصق أكواد المنتجات دفعة واحدة — تُسلَّم للعميل تلقائيًا بعد الشراء.</span></li>
      </ol>
      <a class="btn btn-pink btn-lg owner-setup-go" href="#/admin">${icon('shield')} فتح لوحة التحكم</a>
    </div>`;

  const visitorEmptyHtml = emptyState({
    iconName: 'gift',
    title: 'المتجر يستعد للانطلاق',
    text: 'لا توجد منتجات معروضة حاليًا — تابعنا قريبًا، أولى البطاقات في الطريق!',
  });

  root.innerHTML = `
    <section class="hero" aria-label="مرحبًا بك في ${esc(storeName)}">
      <div class="hero-copy">
        <span class="hero-eyebrow">${icon('bolt')} متجر ليبي — شحن ألعاب فوري</span>
        <h1>اشحن ألعابك المفضلة<br><span class="grad">بضغطة واحدة ⚡</span></h1>
        <p>${esc(settings.store_tagline || 'متجر شحن الألعاب الأول في ليبيا')} — بطاقات ستيم، ببجي موبايل، إكس بوكس، بلايستيشن وبطاقات رقمية بأسعار بالدينار الليبي.</p>
        <div class="hero-actions">
          <button type="button" class="btn btn-primary btn-lg" id="hero-shop">${icon('grid')} تسوّق الآن</button>
          <a class="btn btn-secondary btn-lg" href="#/wallet">${icon('wallet')} شحن المحفظة</a>
        </div>
        <div class="trust-row">
          <span class="trust-chip">${icon('bolt')} تسليم أكواد فوري</span>
          <span class="trust-chip">${icon('wallet')} خصم تلقائي من المحفظة</span>
          <span class="trust-chip">${icon('shield')} شحن آمن وموثوق</span>
        </div>
      </div>
      <div class="hero-art" aria-hidden="true">
        <img src="/img/hero-art.png" alt="" width="640" height="560" fetchpriority="high">
      </div>
    </section>

    <section id="catalog" aria-label="المنتجات">
      ${isEmptyStore ? `
        ${staff ? ownerSetupHtml : `<div class="visitor-empty">${visitorEmptyHtml}</div>`}
      ` : `
      <div class="cat-strip" role="group" aria-label="تصفية حسب القسم">
        <button type="button" class="cat-chip ${filter.category === null ? 'active' : ''}" data-cat="" aria-pressed="${filter.category === null}">
          <span aria-hidden="true">✨</span> الكل <span class="count">${products.length}</span>
        </button>
        ${categories.map((c) => `
          <button type="button" class="cat-chip ${filter.category === c.id ? 'active' : ''}" data-cat="${c.id}" aria-pressed="${filter.category === c.id}">
            <span aria-hidden="true">${esc(c.icon || '🎮')}</span> ${esc(c.name)} <span class="count">${c.product_count}</span>
          </button>`).join('')}
      </div>

      <div class="searchbar">
        ${icon('search')}
        <input class="input" type="search" id="home-search" placeholder="ابحث عن بطاقة، شدات، اشتراك…" aria-label="البحث في المنتجات" value="${esc(filter.q)}" autocomplete="off">
      </div>

      <div class="section-head">
        <h2 class="section-title">${icon('gift')} المنتجات</h2>
        <span class="section-sub" id="result-count"></span>
      </div>
      <div class="grid-products" id="grid"></div>
      `}
    </section>

    <section class="section-head" aria-label="لماذا PROGAMING">
      <h2 class="section-title">${icon('shield')} لماذا ${esc(storeName)}؟</h2>
    </section>
    <div class="features">
      <div class="card feature">
        <div class="fi">${icon('bolt')}</div>
        <h3>تسليم فوري</h3>
        <p>أكواد البطاقات تظهر مباشرةً بعد إتمام الشراء، وشحن الألعاب يبدأ في نفس اللحظة.</p>
      </div>
      <div class="card feature">
        <div class="fi">${icon('wallet')}</div>
        <h3>محفظة ذكية</h3>
        <p>اشحن محفظتك بالحوالة عبر المدار أو ليبيانا أو بالبطاقة، والشراء يُخصم تلقائيًا.</p>
      </div>
      <div class="card feature">
        <div class="fi">${icon('shield')}</div>
        <h3>أسعار واضحة بالدينار</h3>
        <p>كل الأسعار بالدينار الليبي بدون رسوم مخفية، مع شروط واضحة توافق عليها قبل كل عملية.</p>
      </div>
    </div>
    <p class="footer">© ${esc(storeName)} — جميع الحقوق محفوظة • الأسعار بالدينار الليبي</p>
  `;

  root.querySelector('#hero-shop').addEventListener('click', () => {
    const target = root.querySelector(isEmptyStore && staff ? '#owner-setup' : '#catalog');
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  if (isEmptyStore) return;

  const grid = root.querySelector('#grid');
  const countEl = root.querySelector('#result-count');
  const searchInput = root.querySelector('#home-search');

  function renderGrid() {
    const q = filter.q.trim().toLowerCase();
    const list = products.filter((p) => {
      if (filter.category !== null && p.category_id !== filter.category) return false;
      if (!q) return true;
      return `${p.name} ${p.description} ${p.category_name}`.toLowerCase().includes(q);
    });
    countEl.textContent = countLabel(list.length);
    if (!list.length) {
      grid.innerHTML = `<div style="grid-column:1/-1">${emptyState({
        iconName: 'search',
        title: 'لا توجد منتجات مطابقة',
        text: 'جرّب كلمة بحث أخرى أو اختر قسمًا مختلفًا.',
        actionHtml: '<button type="button" class="btn btn-secondary" data-action="reset-filters">عرض كل المنتجات</button>',
      })}</div>`;
      return;
    }
    grid.innerHTML = list.map(cardHtml).join('');
  }

  function resetFilters() {
    filter.category = null;
    filter.q = '';
    searchInput.value = '';
    root.querySelectorAll('.cat-chip').forEach((chip) => {
      const active = chip.dataset.cat === '';
      chip.classList.toggle('active', active);
      chip.setAttribute('aria-pressed', String(active));
    });
    renderGrid();
  }

  root.querySelector('.cat-strip').addEventListener('click', (e) => {
    const chip = e.target.closest('.cat-chip');
    if (!chip) return;
    const raw = chip.dataset.cat;
    filter.category = raw === '' ? null : Number(raw);
    root.querySelectorAll('.cat-chip').forEach((el) => {
      const active = el === chip;
      el.classList.toggle('active', active);
      el.setAttribute('aria-pressed', String(active));
    });
    renderGrid();
  });

  searchInput.addEventListener('input', () => {
    filter.q = searchInput.value;
    renderGrid();
  });

  grid.addEventListener('click', (e) => {
    if (e.target.closest('[data-action="reset-filters"]')) resetFilters();
  });

  renderGrid();
}
