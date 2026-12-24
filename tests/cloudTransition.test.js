import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GAME_ENTRY_PATH,
  PROFILE_PROTOTYPE_PATH,
  THEME_STORAGE_KEY,
  buildProfileExitUrl,
  classifyProjectCategory,
  computeCloudCurtainLayout,
  resolveDriveCvLinks,
  resolveProjectImageUrl,
  resolveSavedTheme,
  shouldPlayCloudEntry,
} from '../src/core/cloudTransition.js';

function createStorage(entries = {}) {
  const map = new Map(Object.entries(entries));
  return {
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
  };
}

test('resolveSavedTheme respects query > storage > prefersDark > light and ignores invalid values', () => {
  const storageDark = createStorage({ [THEME_STORAGE_KEY]: 'dark' });
  assert.equal(resolveSavedTheme({ search: '?theme=light', storage: storageDark, prefersDark: true }), 'light');
  assert.equal(resolveSavedTheme({ search: '?theme=invalid', storage: storageDark, prefersDark: false }), 'dark');
  assert.equal(resolveSavedTheme({ search: '', storage: createStorage({ theme: 'nope' }), prefersDark: true }), 'dark');
  assert.equal(resolveSavedTheme({ search: '', storage: null, prefersDark: false }), 'light');
});

test('shouldPlayCloudEntry detects from=game and reveal=1 only', () => {
  assert.equal(shouldPlayCloudEntry('?from=game'), true);
  assert.equal(shouldPlayCloudEntry('?theme=dark&from=game'), true);
  assert.equal(shouldPlayCloudEntry('?reveal=1'), true);
  assert.equal(shouldPlayCloudEntry('?theme=dark'), false);
  assert.equal(shouldPlayCloudEntry(''), false);
});

test('buildProfileExitUrl formats prototype and production URLs with normalized theme and optional hash', () => {
  assert.equal(buildProfileExitUrl({ theme: 'dark' }), `${PROFILE_PROTOTYPE_PATH}?from=game&theme=dark`);
  assert.equal(
    buildProfileExitUrl({ theme: 'bogus', basePath: 'https://bay.is-a.dev/', hash: 'projects' }),
    'https://bay.is-a.dev/?from=game&theme=light#projects',
  );
  assert.equal(
    buildProfileExitUrl({ theme: 'light', basePath: 'https://bay.is-a.dev/', hash: '#contact' }),
    'https://bay.is-a.dev/?from=game&theme=light#contact',
  );
  assert.equal(GAME_ENTRY_PATH, './index.html');
});

test('computeCloudCurtainLayout builds 14 layered outward-sweeping clouds covering desktop and mobile', () => {
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
  ]) {
    const cx = w / 2;
    const cy = h / 2;
    const layout = computeCloudCurtainLayout(w, h);
    assert.equal(layout.length, 14);

    const layer0 = layout.filter((c) => c.layer === 0);
    const layer1 = layout.filter((c) => c.layer === 1);
    const layer2 = layout.filter((c) => c.layer === 2);
    assert.equal(layer0.length, 4);
    assert.equal(layer1.length, 6);
    assert.equal(layer2.length, 4);

    // Center layer 2 opens earlier than mid layer 1, which opens earlier than outer layer 0
    assert.ok(Math.max(...layer2.map((c) => c.delayMs)) < Math.min(...layer1.map((c) => c.delayMs)));
    assert.ok(Math.max(...layer1.map((c) => c.delayMs)) < Math.min(...layer0.map((c) => c.delayMs)));

    let minLeft = Infinity;
    let maxRight = -Infinity;
    let minTop = Infinity;
    let maxBottom = -Infinity;

    for (const c of layout) {
      const dClosed = Math.hypot(c.closedX - cx, c.closedY - cy);
      const dOpen = Math.hypot(c.openX - cx, c.openY - cy);
      assert.ok(dOpen > dClosed, `${c.id} must sweep outward from center`);
      assert.ok(c.openScale > c.closedScale, `${c.id} must zoom forward while parting`);

      const hw = (c.widthPx * c.closedScale) / 2;
      const hh = (c.heightPx * c.closedScale) / 2;
      minLeft = Math.min(minLeft, c.closedX - hw);
      maxRight = Math.max(maxRight, c.closedX + hw);
      minTop = Math.min(minTop, c.closedY - hh);
      maxBottom = Math.max(maxBottom, c.closedY + hh);
    }

    assert.ok(minLeft <= 0 && maxRight >= w, `horizontal coverage [${minLeft}, ${maxRight}] for width ${w}`);
    assert.ok(minTop <= 0 && maxBottom >= h, `vertical coverage [${minTop}, ${maxBottom}] for height ${h}`);
  }
});

test('classifyProjectCategory routes AI, Data Engineering, and Analytics projects cleanly', () => {
  assert.equal(classifyProjectCategory({ title: 'Ask My AI', tools: 'RAG, LangChain, Gemini' }), 'ai');
  assert.equal(classifyProjectCategory({ title: 'Streaming Warehouse', tools: 'Kafka, Airflow, BigQuery' }), 'data');
  assert.equal(classifyProjectCategory({ title: 'First Mile SLA Tracker', tools: 'Looker Studio, Excel' }), 'analytics');
});

test('resolveProjectImageUrl and resolveDriveCvLinks handle Drive links, formulas, and block unsafe schemes', () => {
  assert.deepEqual(
    resolveProjectImageUrl('=IMAGE("https://drive.google.com/file/d/abc_123/view?usp=sharing")'),
    {
      primary: 'https://lh3.googleusercontent.com/d/abc_123=w1200',
      fallback: 'https://drive.google.com/thumbnail?id=abc_123&sz=w1200',
    },
  );
  assert.deepEqual(resolveProjectImageUrl('javascript:alert(1)'), { primary: '', fallback: '' });
  assert.deepEqual(resolveProjectImageUrl('data:text/html,<script>'), { primary: '', fallback: '' });
  assert.deepEqual(resolveProjectImageUrl('https://example.com/pic.png'), {
    primary: 'https://example.com/pic.png',
    fallback: '',
  });

  assert.deepEqual(
    resolveDriveCvLinks('https://drive.google.com/file/d/cv_999/view?usp=drive_link'),
    {
      viewUrl: 'https://drive.google.com/file/d/cv_999/view?usp=drive_link',
      downloadUrl: 'https://drive.google.com/uc?export=download&id=cv_999',
    },
  );
  assert.deepEqual(resolveDriveCvLinks('vbscript:msgbox(1)'), { viewUrl: '', downloadUrl: '' });
});
