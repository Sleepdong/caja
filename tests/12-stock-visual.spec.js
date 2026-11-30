// Stock: gráficos de crédito, valor por categoría y cobertura; y lecturas guardadas que se borran al escribir
const { test, expect, abrirDemo, irA } = require('./ayuda');

test('Stock muestra cuánto ya pagaste y las facturas a crédito', async ({ page, errores }) => {
  await abrirDemo(page);
  await irA(page, 'stock');
  const vis = page.locator('.sk-vis');
  await expect(vis).toContainText('¿Cuánto de tu stock ya pagaste?');
  await expect(vis).toContainText('Dónde está tu dinero');
  await expect(vis).toContainText('¿Cuántos días te dura?');
  // La deuda de las facturas cuadra con Por pagar (solo compras)
  const deuda = await page.evaluate(async () => (await q(sb.from('v_cuentas_por_pagar').select('*'))).filter(d => d.origen === 'COMPRA' && num(d.saldo) > 0));
  await expect(page.locator('.vs-fact')).toHaveCount(Math.min(6, deuda.length));
  const total = deuda.reduce((a, d) => a + Number(d.saldo), 0);
  await expect(page.locator('.sk-kpis')).toContainText(await page.evaluate(t => S(t), total));
  // Las categorías suman el valor del inventario
  const suma = await page.evaluate(() => [...document.querySelectorAll('.vs-c1 span')].reduce((a, s) => a + Number(s.firstChild.textContent.replace(/[^\d.]/g, '')), 0));
  const valor = await page.evaluate(async () => (await q(sb.from('v_existencias').select('*').eq('activo', true))).reduce((a, e) => a + Math.max(0, num(e.valor_total)), 0));
  expect(Math.abs(suma - valor)).toBeLessThan(0.05);
  await page.locator('.sk-vis [data-irpedido]').click();
  await expect(page.locator('[data-spane="pedido"]')).toBeVisible();
});

test('las lecturas se guardan un rato y cualquier escritura las borra', async ({ page, errores }) => {
  await abrirDemo(page);
  const r = await page.evaluate(async () => {
    limpiarLecturas();
    const a = await q(sb.from('v_existencias').select('*').eq('activo', true));
    const n1 = LECTURAS.size;
    a[0].cantidad = -999; // modificar lo leído no ensucia la copia guardada
    const b = await q(sb.from('v_existencias').select('*').eq('activo', true));
    await q(sb.from('proveedores').update({ telefono: '999' }).eq('id', '__nadie'));
    return { n1, limpio: b[0].cantidad !== -999, despues: LECTURAS.size };
  });
  expect(r.n1).toBe(1);
  expect(r.limpio).toBe(true);
  expect(r.despues).toBe(0);
});

test('la librería de Excel no se descarga al abrir la app', async ({ page, errores }) => {
  const pedidas = [];
  page.on('request', x => { if (x.url().includes('xlsx')) pedidas.push(x.url()); });
  await abrirDemo(page);
  await irA(page, 'panel');
  expect(pedidas).toEqual([]);
  expect(await page.evaluate(() => typeof XLSX)).toBe('undefined');
});
