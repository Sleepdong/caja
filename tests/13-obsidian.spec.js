// Análisis → Llevar a Obsidian: un .zip con notas enlazadas y un CLAUDE.md
const { test, expect, abrirDemo, irA } = require('./ayuda');
const fs = require('fs');

// Lector mínimo de ZIP sin compresión (el que arma la app)
function leerZip(buf) {
  const out = {}; let i = 0;
  while (buf.readUInt32LE(i) === 0x04034b50) {
    const crc = buf.readUInt32LE(i + 14), tam = buf.readUInt32LE(i + 18), nl = buf.readUInt16LE(i + 26), el = buf.readUInt16LE(i + 28);
    const nombre = buf.slice(i + 30, i + 30 + nl).toString('utf8'), dat = buf.slice(i + 30 + nl + el, i + 30 + nl + el + tam);
    out[nombre] = { texto: dat.toString('utf8'), crc }; i += 30 + nl + el + tam;
  }
  return out;
}

test('Análisis arma una bóveda de Obsidian con notas enlazadas', async ({ page, errores }) => {
  await abrirDemo(page);
  await irA(page, 'analisis');
  await expect(page.locator('.an-frases li').first()).toContainText('vendiste');
  const [descarga] = await Promise.all([page.waitForEvent('download'), page.locator('#obsZip').click()]);
  expect(descarga.suggestedFilename()).toMatch(/^Oni Cobin Obsidian \d{4}-\d\d-\d\d\.zip$/);
  const zip = leerZip(fs.readFileSync(await descarga.path()));
  const rutas = Object.keys(zip);
  expect(rutas).toContain('Oni Cobin/Inicio.md');
  expect(rutas).toContain('Oni Cobin/CLAUDE.md');
  expect(rutas).toContain('Oni Cobin/Datos/ventas-por-dia.csv');
  const resumen = rutas.find(r => r.startsWith('Oni Cobin/Resúmenes/'));
  expect(resumen).toBeTruthy();
  const productos = rutas.filter(r => r.startsWith('Oni Cobin/Productos/'));
  const nProd = await page.evaluate(() => new Set(C.presentaciones.map(p => p.producto_id)).size);
  expect(productos.length).toBe(nProd);
  expect(rutas.some(r => r.startsWith('Oni Cobin/Categorías/'))).toBe(true);
  expect(rutas.some(r => r.startsWith('Oni Cobin/Proveedores/'))).toBe(true);
  const r = zip[resumen].texto;
  expect(r.startsWith('---\n')).toBe(true);
  expect(r).toContain('## En pocas palabras');
  expect(r).not.toMatch(/<\/?b>|&amp;|&lt;/); // sin HTML suelto
  // Cada enlace [[...]] apunta a una nota que existe
  const notas = new Set(rutas.filter(x => x.endsWith('.md')).map(x => x.split('/').pop().replace(/\.md$/, '')));
  const enlaces = new Set(Object.entries(zip).filter(([k]) => !k.endsWith('CLAUDE.md')).map(([, z]) => z).flatMap(z => [...z.texto.matchAll(/\[\[([^\]|]+)\]\]/g)].map(m => m[1])));
  for (const e of enlaces) expect(notas.has(e), `Enlace roto: [[${e}]]`).toBe(true);
  // Las ventas del resumen cuadran con la tarjeta de Análisis
  const ventas = await page.locator('.an-kpis .an-card').first().locator('b').innerText();
  expect(r).toContain(ventas.replace('−', '-'));
  // CRC correcto en cada archivo (el zip abre en cualquier programa)
  const zlib = require('zlib');
  for (const [k, z] of Object.entries(zip)) expect(z.crc, `CRC de ${k}`).toBe(zlib.crc32(Buffer.from(z.texto, 'utf8')));
});

test('copiar el resumen en Markdown', async ({ page, errores, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await abrirDemo(page);
  await irA(page, 'analisis');
  await page.locator('#obsCopiar').click();
  const md = await page.evaluate(async () => { try { return await navigator.clipboard.readText(); } catch { return document.querySelector('.velo textarea')?.value || ''; } });
  expect(md).toContain('# Análisis');
  expect(md).toContain('## Hallazgos');
});
