const resolvedBasePath =
  typeof window !== 'undefined' && window.location
    ? window.location.origin + window.location.pathname.replace(/[^/]*$/, '')
    : './';

const resolvedSiteLink =
  typeof window !== 'undefined' && window.location
    ? window.location.host
    : '';

const settings = {
  basePath: resolvedBasePath,
  apiPath: '',
  BASE_PATH_LIVE: resolvedBasePath,
  BASE_PATH_LOCAL: resolvedBasePath,
  siteName: 'RealESALetter',
  siteLink: resolvedSiteLink,
};

export function getAllSettings() {
  return settings;
}

export function getBasePath() {
  return settings.basePath;
}

export function getApiPath() {
  return settings.apiPath;
}
