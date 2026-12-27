export const HONEYPOT_FIELD = "companyWebsite";
export const BOT_TOKEN_FIELD = "_bt";

export const AI_CRAWLERS = [
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "ClaudeBot",
  "Claude-Web",
  "anthropic-ai",
  "CCBot",
  "Google-Extended",
  "Bytespider",
  "PerplexityBot",
  "Diffbot",
  "Omgilibot",
  "FacebookBot",
  "Meta-ExternalAgent",
  "Amazonbot",
  "Applebot-Extended",
  "Cohere-ai",
  "AI2Bot",
  "ImagesiftBot",
  "YouBot",
] as const;

export const BLOCKED_BOT_UA_RE = new RegExp(
  [
    ...AI_CRAWLERS.map((s) => s.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&")),
    "sqlmap",
    "nikto",
    "nmap",
    "masscan",
    "zgrab",
    "acunetix",
    "nuclei",
    "wpscan",
    "dirbuster",
    "gobuster",
    "hydra",
    "havij",
    "libwww-perl",
    "scrapy",
    "mechanize",
    "phantomjs",
    "headlesschrome",
    "playwright",
    "puppeteer",
  ].join("|"),
  "i",
);

/** Stricter UA block for mutating form POST requests. */
export const BLOCKED_AUTOMATION_UA_RE =
  /^(?:curl|wget|python-requests|python-urllib|go-http-client|axios|node-fetch|undici|java|okhttp|httpclient|postmanruntime)\b/i;

/** Common vulnerability-scanner and secret-harvesting paths. */
export const BLOCKED_PATH_RE =
  /^\/(?:\.env|\.git|\.htaccess|\.htpasswd|\.svn|wp-admin|wp-login\.php|xmlrpc\.php|phpmyadmin|pma|cgi-bin|boaform|actuator|server-status|vendor\/phpunit)\b/i;
