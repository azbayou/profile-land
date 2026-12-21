import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml } from '../src/ui/escapeHtml.js';
import { renderPortfolioSectionHtml } from '../src/ui/PortfolioModal.js';

test('escapeHtml neutralizes HTML special characters safely', () => {
  assert.equal(
    escapeHtml('<script>alert("x" & \'y\')</script>'),
    '&lt;script&gt;alert(&quot;x&quot; &amp; &#39;y&#39;)&lt;/script&gt;',
  );
});

test('renderPortfolioSectionHtml renders all 4 sections safely without undefined values', () => {
  const sampleData = {
    profile: [{ name: 'Bayu', about: 'Hello <b>world</b>', email: 'bayu@example.com', whatsapp: '+628123' }],
    experiences: [{ role_title: 'Engineer', company: 'ACME <Corp>', period: '2023–2025', description: 'Built apps' }],
    education: [{ education: 'Tech Uni', role_title: 'CS', period: '2019–2023', description: 'Studied CS' }],
    skills: [{ category: 'Frontend', skill_name: 'Phaser' }],
    projects: [{ title: 'Dungeon <script>', overview: 'Cool game', tools: 'JS, Vite', link_url: 'https://bay.is-a.dev/', is_featured: true }],
    cv: [{ cv_name: 'Resume', url: 'https://bay.is-a.dev/cv.pdf', is_featured: true }],
  };

  for (const section of ['contact', 'experience', 'education', 'projects']) {
    const html = renderPortfolioSectionHtml(section, sampleData);
    assert.ok(!html.includes('undefined'), `Found "undefined" in ${section}`);
    assert.ok(!html.includes('<script>'), `Raw <script> leaked in ${section}`);
    assert.match(html, /Open on bay\.is-a\.dev/);
  }

  assert.match(renderPortfolioSectionHtml('contact', sampleData), /bayu@example\.com/);
  assert.match(renderPortfolioSectionHtml('experience', sampleData), /ACME &lt;Corp&gt;/);
  assert.match(renderPortfolioSectionHtml('education', sampleData), /Tech Uni/);
  assert.match(renderPortfolioSectionHtml('projects', sampleData), /Phaser|Dungeon &lt;script&gt;/);
});
