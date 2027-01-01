let settings = {
    "basePath"                       : basePath,
    "apiPath"                        : apiPath,
    "BASE_PATH_LIVE"                 : basePath,
    "BASE_PATH_LOCAL"                : "https://localhost/revamp-mpw",
    "siteName"                       : sitename,
    "siteLink"                       : siteLink
};

export function getAllSettings() {
    return settings;
}

export function getBasePath(){
    return settings.basePath;
}

export function getApiPath(){
    return settings.apiPath;
}
