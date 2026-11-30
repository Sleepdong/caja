// Compras: los productos se filtran y se agrupan por categoría
const { test, expect, abrirDemo, irA } = require('./ayuda');

test('Compras muestra categorías para ubicar productos más rápido', async ({ page, errores }) => {
  await abrirDemo(page);
  await irA(page, 'compras');
  const chips = page.locator('#cpCats [data-catc]');
  await expect(chips.first()).toHaveText(/Todo/);
  await expect(page.locator('#cpCats')).toContainText('Cigarros');
  await expect(page.locator('#cpCats')).toContainText('Gomas');
  // Con "Todo" cada categoría tiene su título
  await expect(page.locator('#cpGrid .cp-gcat').first()).toBeVisible();
  // Al elegir Gomas solo quedan gomas
  await page.locator('#cpCats button', { hasText: 'Gomas' }).click();
  await expect(page.locator('#cpCats button.on')).toContainText('Gomas');
  await expect(page.locator('#cpGrid .cp-gcat')).toHaveCount(0);
  const nombres = await page.locator('#cpGrid .cp-tile b').allTextContents();
  expect(nombres.length).toBeGreaterThan(0);
  const gomas = await page.evaluate(() => C.presentaciones.filter(p => p.productos?.categoria_id === 'k2').map(p => p.productos.nombre));
  for (const n of nombres) expect(gomas).toContain(n.trim());
  // Buscar mira en todas las categorías
  await page.fill('#cpBusca', 'a');
  await expect(page.locator('#cpCats button.on')).toHaveCount(0);
  // Agregar un producto filtrado sigue funcionando
  await page.fill('#cpBusca', '');
  await page.locator('#cpGrid [data-addp]').first().click();
  await expect(page.locator('#tLineas .cl-item')).toHaveCount(1);
});
