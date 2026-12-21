import { FALLBACK_PORTFOLIO } from '../config/fallbackPortfolio.js';

export const PORTFOLIO_API_URL =
  'https://script.google.com/macros/s/AKfycbwpvbyP-ulhiKLkaMGSuiRanSgVYpOr--7op_kfaM-B3vElJVftYEbqO3CuLt_VSMVYWQ/exec';

export const PORTFOLIO_CACHE_KEY = 'portfolioData';

export const SOCIAL_LINKS = {
  github: 'https://github.com/azbayou',
  linkedin: 'https://www.linkedin.com/in/azbayou/',
  portfolio: 'https://bay.is-a.dev/',
};

function asString(value) {
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function toOrderIndex(value) {
  const num = Number(value);
  return Number.isFinite(num) ? num : Number.MAX_SAFE_INTEGER;
}

function toBool(value) {
  if (typeof value === 'boolean') return value;
  const normalized = asString(value).toLowerCase();
  return normalized === 'true' || normalized === '1' || normalized === 'yes';
}

export function normalizePortfolioData(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};

  const profileList = asArray(src.profile).map((p) => ({
    name: asString(p?.name) || 'Bayu',
    headline: asString(p?.headline),
    about: asString(p?.about),
    email: asString(p?.email),
    whatsapp: asString(p?.whatsapp),
  }));

  const projects = asArray(src.projects)
    .map((p, idx) => ({
      id: asString(p?.id) || `proj_${idx}`,
      title: asString(p?.title) || 'Untitled Project',
      overview: asString(p?.overview),
      tools: asString(p?.tools),
      link_url: asString(p?.link_url),
      link_label: asString(p?.link_label) || 'View Project',
      image_url: asString(p?.image_url),
      is_featured: toBool(p?.is_featured),
    }))
    .sort((a, b) => Number(b.is_featured) - Number(a.is_featured));

  const experiences = asArray(src.experiences)
    .map((e, idx) => ({
      id: asString(e?.id) || `exp_${idx}`,
      role_title: asString(e?.role_title),
      company: asString(e?.company),
      period: asString(e?.period),
      description: asString(e?.description),
      order_index: toOrderIndex(e?.order_index),
    }))
    .sort((a, b) => a.order_index - b.order_index);

  const rawEducation = src.education ?? src.educations ?? src.edication ?? [];
  const education = asArray(rawEducation)
    .map((e, idx) => ({
      id: asString(e?.id) || `edu_${idx}`,
      role_title: asString(e?.role_title),
      education: asString(e?.education),
      period: asString(e?.period),
      description: asString(e?.description),
      order_index: toOrderIndex(e?.order_index),
    }))
    .sort((a, b) => a.order_index - b.order_index);

  const skills = asArray(src.skills)
    .map((s, idx) => ({
      id: asString(s?.id) || `skill_${idx}`,
      category: asString(s?.category) || 'General',
      skill_name: asString(s?.skill_name),
    }))
    .filter((s) => s.skill_name.length > 0);

  const features = asArray(src.features).map((f, idx) => ({
    id: asString(f?.id) || `feat_${idx}`,
    features_name: asString(f?.features_name),
    link: asString(f?.link),
    icon: asString(f?.icon),
    is_featured: toBool(f?.is_featured),
  }));

  const cv = asArray(src.cv).map((item, idx) => ({
    ID_CV: asString(item?.ID_CV) || `cv_${idx}`,
    release_date: asString(item?.release_date),
    cv_name: asString(item?.cv_name) || 'Curriculum Vitae',
    note: asString(item?.note),
    url: asString(item?.['link cv'] ?? item?.url ?? item?.link),
    is_featured: toBool(item?.is_featured),
  }));

  return {
    profile: profileList.length > 0 ? profileList : normalizePortfolioData(FALLBACK_PORTFOLIO).profile,
    projects,
    experiences,
    education,
    skills,
    features,
    cv,
  };
}

function readCachedRaw(storage) {
  if (!storage || typeof storage.getItem !== 'function') return null;
  try {
    const rawText = storage.getItem(PORTFOLIO_CACHE_KEY);
    if (!rawText) return null;
    const parsed = JSON.parse(rawText);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

function writeCachedRaw(storage, raw) {
  if (!storage || typeof storage.setItem !== 'function') return;
  try {
    storage.setItem(PORTFOLIO_CACHE_KEY, JSON.stringify(raw));
  } catch {
    // Ignore storage quota errors in private browsing.
  }
}

export async function loadPortfolioData({
  storage = typeof window !== 'undefined' ? window.localStorage : null,
  fetchImpl = typeof fetch !== 'undefined' ? fetch : null,
  timeoutMs = 8000,
  onFreshData = null,
} = {}) {
  const cachedRaw = readCachedRaw(storage);
  const initialData = normalizePortfolioData(cachedRaw ?? FALLBACK_PORTFOLIO);

  if (typeof fetchImpl !== 'function') {
    return initialData;
  }

  const refreshPromise = (async () => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller
      ? setTimeout(() => {
          controller.abort();
        }, timeoutMs)
      : null;

    try {
      const response = await fetchImpl(PORTFOLIO_API_URL, {
        method: 'GET',
        signal: controller?.signal,
      });
      if (!response || !response.ok) {
        return initialData;
      }
      const json = await response.json();
      if (!json || typeof json !== 'object') {
        return initialData;
      }
      writeCachedRaw(storage, json);
      const normalized = normalizePortfolioData(json);
      if (typeof onFreshData === 'function') {
        onFreshData(normalized);
      }
      return normalized;
    } catch {
      return initialData;
    } finally {
      if (timer) clearTimeout(timer);
    }
  })();

  if (cachedRaw) {
    // Return cached data immediately while background fetch refreshes it.
    refreshPromise.catch(() => {});
    return initialData;
  }

  return refreshPromise;
}
