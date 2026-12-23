// footfall 0.1.6. Vendored copy: do not edit here. Change footfall/recorder and run vendor.sh again.
// Crawlers, monitors and scripts, by user agent. Read for this check and never kept.
// The pattern is trace-client's (MIT, github.com/Stephenson-Software/trace-client-js).

const BOT_PATTERN =
    /(?<!cu)bot\b|(?<!cu)bot[\/_-]|crawler|crawling|spider|slurp|curl\/|wget\/|python-requests|python-urllib|go-http-client|java\/|okhttp|libwww|httpclient|headlesschrome|lighthouse|pagespeed|uptimerobot|pingdom|statuscake|site24x7|monitor|facebookexternalhit|discordbot|twitterbot|telegrambot|whatsapp|slackbot|linkedinbot|embedly|quora link preview|bitlybot|skypeuripreview|nuzzel|vkshare|w3c_validator|redditbot|applebot|yandex|baiduspider|duckduckbot|bingpreview|semrush|ahrefs|mj12bot|dotbot|petalbot|bytespider|gptbot|chatgpt-user|claudebot|anthropic-ai|ccbot|perplexitybot|scrapy|axios\/|node-fetch|undici|postmanruntime|insomnia|httpie|phantomjs|selenium|puppeteer|playwright/i;

export function isBot(userAgent: string | null | undefined): boolean {
    if (typeof userAgent !== 'string' || !userAgent.trim()) return true;
    return BOT_PATTERN.test(userAgent);
}
