import path from 'node:path';
import os from 'node:os';
import { createApp, loadEnvFile, ROOT_DIR } from './src/app.js';

loadEnvFile(path.join(ROOT_DIR, '.env'));

const app = createApp();
const { server, config, ctx } = app;

function lanAddresses() {
  const out = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const ni of list || []) {
      if (ni.family === 'IPv4' && !ni.internal) out.push(ni.address);
    }
  }
  return out;
}

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`✖ المنفذ ${config.port} مستخدم بالفعل. غيّر PORT في ملف .env أو أوقف العملية الأخرى.`);
  } else {
    console.error('✖ خطأ في الخادم:', err.message);
  }
  process.exit(1);
});

server.listen(config.port, config.host, () => {
  const lines = [
    '',
    '  ⚡ PROGAMING — متجر شحن الألعاب',
    '  ─────────────────────────────────────────────',
    `  محليًا:    http://localhost:${config.port}`,
    ...lanAddresses().map((ip) => `  الشبكة:    http://${ip}:${config.port}`),
    `  البيانات:  ${config.dataDir}`,
    `  الدخول:    ${config.googleClientId ? 'تسجيل قوقل مفعّل' : 'قوقل غير مهيأ (وضع تجريبي)'}${config.allowDemoLogin ? ' + دخول تجريبي بالبريد' : ''}`,
    `  البطاقات:  ${{ dpay: `DPay (${ctx.dpay?.mode})`, demo: 'وضع تجريبي — بطاقة اختبار 4242 4242 4242 4242 فقط', disabled: 'غير مفعّلة' }[ctx.cardMode]}`,
    `  المالك:    ${config.ownerEmail ? config.ownerEmail : 'أول حساب يسجّل الدخول يصبح المالك'}`,
    `  المتجر:    ${config.seedDemo ? 'يبدأ ببيانات تجريبية للعرض' : 'فارغ — أضف الأقسام والمنتجات من لوحة التحكم'}`,
    '  ─────────────────────────────────────────────',
    '',
  ];
  console.log(lines.join('\n'));
});

let closing = false;
async function shutdown(signal) {
  if (closing) return;
  closing = true;
  console.log(`\nإيقاف الخادم (${signal})...`);
  try { await app.close(); } catch { /* ignore */ }
  process.exit(0);
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
