import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import mockData from './mock-data.json';
import { generateDownloadableHtml } from '../src/utils/template';
import { DEFAULT_TEMPLATE as catalogDefault, THEME_CATEGORIES } from '../src/templates/catalog';
import { loadTemplateConfig } from '../src/templates/client-registry';
import { DEFAULT_TEMPLATE as indexDefault } from '../src/templates/index';
import { ensureTemplateResolverRegistered } from '../src/templates/runtime-resolver';
import { generateTemplateHtml } from '../src/templates/ssr-runtime';

test('generateDownloadableHtml requires explicit resolver initialization', () => {
  const sample = mockData[0];
  assert.ok(sample);

  assert.throws(
    () => generateDownloadableHtml(sample),
    /Template resolver not initialized or template missing/
  );
});

test('generateDownloadableHtml works after explicit resolver initialization', () => {
  const sample = mockData[0];
  assert.ok(sample);

  ensureTemplateResolverRegistered();
  const html = generateDownloadableHtml(sample);
  assert.equal(typeof html, 'string');
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.ok(html.includes('<html lang="zh-CN">'));
});

test('generateTemplateHtml auto-initializes resolver', () => {
  const sample = mockData[0];
  assert.ok(sample);

  const html = generateTemplateHtml(sample);
  assert.equal(typeof html, 'string');
  assert.ok(html.startsWith('<!DOCTYPE html>'));
});

test('generateDownloadableHtml throws for unknown template id', () => {
  const sample = mockData[0];
  assert.ok(sample);

  ensureTemplateResolverRegistered();
  assert.throws(
    () => generateDownloadableHtml(sample, '__missing_template__'),
    /Unknown templateId: "__missing_template__"/
  );
});

test('DEFAULT_TEMPLATE stays a single source of truth', () => {
  assert.equal(indexDefault, catalogDefault);
  const clientRegistrySource = fs.readFileSync(
    new URL('../src/templates/client-registry.ts', import.meta.url),
    'utf8'
  );
  assert.match(clientRegistrySource, /export\s+\{\s*DEFAULT_TEMPLATE\s*\}\s+from\s+'\.\/catalog';/);
  assert.doesNotMatch(clientRegistrySource, /DEFAULT_TEMPLATE\s*=\s*['"][^'"]+['"]/);
});

test('shared theme categories are available to scripts and UI', () => {
  assert.ok(THEME_CATEGORIES.length > 0);
  for (const category of THEME_CATEGORIES) {
    assert.ok(Array.isArray(category.themeIds));
  }
});

test('client-registry does not statically import templates/index', () => {
  const clientRegistrySource = fs.readFileSync(
    new URL('../src/templates/client-registry.ts', import.meta.url),
    'utf8'
  );
  assert.doesNotMatch(clientRegistrySource, /from\s+['"]\.\/index['"]/);
  assert.match(clientRegistrySource, /from\s+['"]\.\/client-loaders['"]/);
});

test('loadTemplateConfig lazily loads default and special-filename templates with caching', async () => {
  const targetIds = [
    catalogDefault,
    'render3D',
    'vector3D',
    'lowPoly3D',
    'claySoft3D',
    'springFestivalStyle',
  ];

  for (const id of targetIds) {
    const config = await loadTemplateConfig(id);
    assert.equal(config.id, id);
    assert.equal(typeof config.render, 'function');
  }

  const firstPromise = loadTemplateConfig('claudeStyle');
  const secondPromise = loadTemplateConfig('claudeStyle');
  assert.strictEqual(firstPromise, secondPromise);

  const [firstConfig, secondConfig] = await Promise.all([firstPromise, secondPromise]);
  assert.strictEqual(firstConfig, secondConfig);

  await assert.rejects(
    () => loadTemplateConfig('__missing_template__'),
    /未知模板 ID/
  );
});
