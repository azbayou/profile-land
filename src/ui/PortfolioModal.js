import { escapeHtml, safeUrl } from './escapeHtml.js';
import { SOCIAL_LINKS } from '../core/PortfolioDataService.js';

const SECTION_META = {
  contact: { title: 'Contact', subtitle: 'Watchtower Dispatch', hash: '#contact' },
  experience: { title: 'Experience', subtitle: 'Townhall Chronicles', hash: '#experience' },
  education: { title: 'Education & Skills', subtitle: 'Academy Archives', hash: '#education' },
  projects: { title: 'Projects', subtitle: 'Workshop Creations', hash: '#projects' },
};

function renderContactHtml(data) {
  const profile = data?.profile?.[0] ?? {};
  const email = escapeHtml(profile.email ?? '');
  const whatsappRaw = String(profile.whatsapp ?? '').replace(/[^\d+]/g, '');
  const whatsappUrl = whatsappRaw ? `https://wa.me/${whatsappRaw.replace(/^\+/, '')}` : '';
  const about = escapeHtml(profile.about ?? '');
  const featuredCvs = (data?.cv ?? []).filter((c) => c.is_featured && safeUrl(c.url));

  const links = [
    `<a class="rpg-pill-link" href="${escapeHtml(SOCIAL_LINKS.github)}" target="_blank" rel="noopener noreferrer">GitHub ↗</a>`,
    `<a class="rpg-pill-link" href="${escapeHtml(SOCIAL_LINKS.linkedin)}" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a>`,
  ];
  if (whatsappUrl) {
    links.push(
      `<a class="rpg-pill-link" href="${escapeHtml(whatsappUrl)}" target="_blank" rel="noopener noreferrer">WhatsApp ↗</a>`,
    );
  }

  const emailBlock = email
    ? `<div class="rpg-card">
         <div class="rpg-card-title">Email</div>
         <div class="rpg-contact-row">
           <span class="rpg-mono">${email}</span>
           <button type="button" class="rpg-btn rpg-btn-small" data-copy-email="${email}">Copy Email</button>
         </div>
       </div>`
    : `<div class="rpg-card"><p class="rpg-muted">Live email loads from bay.is-a.dev once connected.</p></div>`;

  const cvBlock =
    featuredCvs.length > 0
      ? `<div class="rpg-card">
           <div class="rpg-card-title">Featured CV</div>
           <div class="rpg-link-group">
             ${featuredCvs
               .map(
                 (c) =>
                   `<a class="rpg-pill-link" href="${escapeHtml(safeUrl(c.url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(c.cv_name || 'Download CV')} ↗</a>`,
               )
               .join('')}
           </div>
         </div>`
      : '';

  return `
    ${about ? `<p class="rpg-lead">${about}</p>` : ''}
    ${emailBlock}
    <div class="rpg-card">
      <div class="rpg-card-title">Connect</div>
      <div class="rpg-link-group">${links.join('')}</div>
    </div>
    ${cvBlock}
  `;
}

function renderExperienceHtml(data) {
  const items = data?.experiences ?? [];
  if (items.length === 0) {
    return `<div class="rpg-card"><p class="rpg-muted">No experience entries loaded yet. Visit bay.is-a.dev to view the latest timeline.</p></div>`;
  }
  return items
    .map(
      (item) => `
      <article class="rpg-card rpg-timeline-card">
        <div class="rpg-card-header">
          <div>
            <div class="rpg-card-title">${escapeHtml(item.role_title || 'Role')}</div>
            <div class="rpg-card-sub">${escapeHtml(item.company || '')}</div>
          </div>
          ${item.period ? `<span class="rpg-badge">${escapeHtml(item.period)}</span>` : ''}
        </div>
        ${item.description ? `<p class="rpg-body">${escapeHtml(item.description)}</p>` : ''}
      </article>`,
    )
    .join('');
}

function renderEducationHtml(data) {
  const eduItems = data?.education ?? [];
  const skills = data?.skills ?? [];

  const eduHtml =
    eduItems.length > 0
      ? eduItems
          .map(
            (item) => `
          <article class="rpg-card">
            <div class="rpg-card-header">
              <div>
                <div class="rpg-card-title">${escapeHtml(item.education || item.role_title || 'Education')}</div>
                ${item.role_title && item.education ? `<div class="rpg-card-sub">${escapeHtml(item.role_title)}</div>` : ''}
              </div>
              ${item.period ? `<span class="rpg-badge">${escapeHtml(item.period)}</span>` : ''}
            </div>
            ${item.description ? `<p class="rpg-body">${escapeHtml(item.description)}</p>` : ''}
          </article>`,
          )
          .join('')
      : `<div class="rpg-card"><p class="rpg-muted">No education entries loaded yet.</p></div>`;

  const grouped = new Map();
  for (const s of skills) {
    const cat = s.category || 'General';
    if (!grouped.has(cat)) grouped.set(cat, []);
    grouped.get(cat).push(s.skill_name);
  }

  const skillsHtml =
    grouped.size > 0
      ? `<div class="rpg-card">
           <div class="rpg-card-title">Skills</div>
           ${Array.from(grouped.entries())
             .map(
               ([cat, list]) => `
               <div class="rpg-skill-group">
                 <div class="rpg-skill-cat">${escapeHtml(cat)}</div>
                 <div class="rpg-tag-row">
                   ${list.map((name) => `<span class="rpg-tag">${escapeHtml(name)}</span>`).join('')}
                 </div>
               </div>`,
             )
             .join('')}
         </div>`
      : '';

  return `${eduHtml}${skillsHtml}`;
}

function renderProjectsHtml(data) {
  const projects = data?.projects ?? [];
  if (projects.length === 0) {
    return `<div class="rpg-card"><p class="rpg-muted">No projects loaded yet. Check back or open bay.is-a.dev.</p></div>`;
  }
  return `<div class="rpg-projects-grid">
    ${projects
      .map((p) => {
        const imgUrl = safeUrl(p.image_url);
        const linkUrl = safeUrl(p.link_url);
        const toolTags = String(p.tools ?? '')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean);
        return `
        <article class="rpg-card rpg-project-card">
          ${imgUrl ? `<img class="rpg-project-img" src="${escapeHtml(imgUrl)}" alt="${escapeHtml(p.title || 'Project')}" loading="lazy" />` : ''}
          <div class="rpg-card-header">
            <div class="rpg-card-title">${escapeHtml(p.title || 'Project')}</div>
            ${p.is_featured ? '<span class="rpg-badge rpg-badge-accent">Featured</span>' : ''}
          </div>
          ${p.overview ? `<p class="rpg-body">${escapeHtml(p.overview)}</p>` : ''}
          ${
            toolTags.length > 0
              ? `<div class="rpg-tag-row">${toolTags.map((t) => `<span class="rpg-tag">${escapeHtml(t)}</span>`).join('')}</div>`
              : ''
          }
          ${
            linkUrl
              ? `<a class="rpg-pill-link rpg-project-link" href="${escapeHtml(linkUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(p.link_label || 'View Project')} ↗</a>`
              : ''
          }
        </article>`;
      })
      .join('')}
  </div>`;
}

export function renderPortfolioSectionHtml(sectionId, data = {}) {
  const meta = SECTION_META[sectionId] || SECTION_META.contact;
  let body = '';
  if (sectionId === 'contact') body = renderContactHtml(data);
  else if (sectionId === 'experience') body = renderExperienceHtml(data);
  else if (sectionId === 'education') body = renderEducationHtml(data);
  else body = renderProjectsHtml(data);

  const deepLink = `${SOCIAL_LINKS.portfolio}${meta.hash}`;
  return `
    <div class="rpg-modal-section">
      ${body}
      <div class="rpg-modal-footer-link">
        <a href="${escapeHtml(deepLink)}" target="_blank" rel="noopener noreferrer">Open on bay.is-a.dev ↗</a>
      </div>
    </div>
  `;
}

export class PortfolioModal {
  constructor({ overlay, showToast = null }) {
    this.overlay = overlay;
    this.showToast = showToast;
    this.backdrop = null;
    this.currentSection = null;
  }

  isOpen() {
    return Boolean(this.backdrop);
  }

  open(sectionId, data) {
    this.close();
    this.currentSection = sectionId;
    const meta = SECTION_META[sectionId] || SECTION_META.contact;

    const backdrop = document.createElement('div');
    backdrop.className = 'rpg-modal-backdrop rpg-interactive';
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) this.close();
    });

    const card = document.createElement('div');
    card.className = 'rpg-modal-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-label', meta.title);

    const header = document.createElement('div');
    header.className = 'rpg-modal-header';
    header.innerHTML = `
      <div class="rpg-modal-title-wrap">
        <div class="rpg-modal-sub">${escapeHtml(meta.subtitle)}</div>
        <h2 class="rpg-modal-title">${escapeHtml(meta.title)}</h2>
      </div>
    `;
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'rpg-close-btn';
    closeBtn.textContent = 'Close';
    closeBtn.addEventListener('click', () => this.close());
    header.appendChild(closeBtn);

    const scrollBody = document.createElement('div');
    scrollBody.className = 'rpg-modal-body';
    scrollBody.innerHTML = renderPortfolioSectionHtml(sectionId, data);

    // Wire Copy Email buttons cleanly
    scrollBody.querySelectorAll('[data-copy-email]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const email = btn.getAttribute('data-copy-email') || '';
        try {
          await navigator.clipboard.writeText(email);
          this.showToast?.('Email copied to clipboard!');
        } catch {
          this.showToast?.(`Email: ${email}`);
        }
      });
    });

    const ornaments = document.createElement('div');
    ornaments.className = 'rpg-modal-ornaments';
    ornaments.setAttribute('aria-hidden', 'true');

    card.append(header, scrollBody, ornaments);
    backdrop.appendChild(card);
    this.overlay.appendChild(backdrop);
    this.backdrop = backdrop;
  }

  refresh(data) {
    if (!this.isOpen() || !this.currentSection) return;
    const scrollBody = this.backdrop.querySelector('.rpg-modal-body');
    if (!scrollBody) return;
    scrollBody.innerHTML = renderPortfolioSectionHtml(this.currentSection, data);
    scrollBody.querySelectorAll('[data-copy-email]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const email = btn.getAttribute('data-copy-email') || '';
        try {
          await navigator.clipboard.writeText(email);
          this.showToast?.('Email copied to clipboard!');
        } catch {
          this.showToast?.(`Email: ${email}`);
        }
      });
    });
  }

  close() {
    if (this.backdrop) {
      this.backdrop.remove();
      this.backdrop = null;
      this.currentSection = null;
    }
  }
}
