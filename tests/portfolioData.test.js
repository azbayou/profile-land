import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PORTFOLIO_CACHE_KEY,
  normalizePortfolioData,
  loadPortfolioData,
} from '../src/core/PortfolioDataService.js';

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(k) {
      return map.has(k) ? map.get(k) : null;
    },
    setItem(k, v) {
      map.set(k, String(v));
    },
    raw: map,
  };
}

test('normalizePortfolioData handles typo aliases and sorts order_index', () => {
  const norm = normalizePortfolioData({
    edication: [
      { id: '2', role_title: 'BSc', education: 'Uni B', period: '2022', order_index: 2 },
      { id: '1', role_title: 'HS', education: 'School A', period: '2018', order_index: 1 },
    ],
    experiences: [
      { id: 'b', role_title: 'Senior', company: 'Co', order_index: 2 },
      { id: 'a', role_title: 'Junior', company: 'Co', order_index: 1 },
    ],
    cv: [{ ID_CV: '1', cv_name: 'Main CV', 'link cv': 'https://example.com/cv.pdf', is_featured: 'true' }],
  });

  assert.equal(norm.education.length, 2);
  assert.equal(norm.education[0].education, 'School A');
  assert.equal(norm.experiences[0].role_title, 'Junior');
  assert.equal(norm.cv[0].url, 'https://example.com/cv.pdf');
  assert.equal(norm.cv[0].is_featured, true);

  const normPlural = normalizePortfolioData({
    educations: [{ id: 'p', education: 'Plural Uni' }],
  });
  assert.equal(normPlural.education[0].education, 'Plural Uni');
});

test('loadPortfolioData recovers cleanly from corrupted localStorage JSON', async () => {
  const storage = createMemoryStorage({ [PORTFOLIO_CACHE_KEY]: '{broken-json' });
  const data = await loadPortfolioData({
    storage,
    fetchImpl: async () => {
      throw new Error('offline');
    },
  });
  assert.ok(Array.isArray(data.profile));
  assert.equal(data.profile[0].name, 'Bayu');
});

test('loadPortfolioData handles HTTP 500 and abort errors gracefully', async () => {
  const storage = createMemoryStorage();
  const data500 = await loadPortfolioData({
    storage,
    fetchImpl: async () => ({ ok: false, status: 500 }),
  });
  assert.equal(data500.profile[0].name, 'Bayu');

  const dataAbort = await loadPortfolioData({
    storage,
    timeoutMs: 20,
    fetchImpl: (_url, { signal }) =>
      new Promise((_, reject) => {
        signal.addEventListener('abort', () => reject(new Error('aborted')));
      }),
  });
  assert.equal(dataAbort.profile[0].name, 'Bayu');
});

test('loadPortfolioData returns cached data immediately and refreshes in background', async () => {
  const storage = createMemoryStorage({
    [PORTFOLIO_CACHE_KEY]: JSON.stringify({
      profile: [{ name: 'Cached Bayu' }],
      projects: [],
    }),
  });

  let freshPayload = null;
  const freshDone = new Promise((resolve) => {
    loadPortfolioData({
      storage,
      fetchImpl: async () => ({
        ok: true,
        json: async () => ({ profile: [{ name: 'Fresh Bayu' }], projects: [{ title: 'P1' }] }),
      }),
      onFreshData: (d) => {
        freshPayload = d;
        resolve(d);
      },
    }).then((initial) => {
      assert.equal(initial.profile[0].name, 'Cached Bayu');
    });
  });

  await freshDone;
  assert.equal(freshPayload.profile[0].name, 'Fresh Bayu');
  assert.equal(JSON.parse(storage.getItem(PORTFOLIO_CACHE_KEY)).profile[0].name, 'Fresh Bayu');
});
