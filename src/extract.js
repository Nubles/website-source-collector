import * as cheerio from 'cheerio';

const BLOCKED_HOST_PARTS = [
    'facebook.com',
    'instagram.com',
    'linkedin.com',
    'twitter.com',
    'x.com',
    'tiktok.com',
    'youtube.com',
    'youtu.be',
    'google.com',
    'google.co.',
    'maps.apple.com',
    'bing.com',
    'yell.com',
    '192.com',
    'trustpilot.com',
    'tripadvisor.',
];

const BLOCKED_EXTENSIONS = /\.(?:pdf|jpg|jpeg|png|gif|svg|webp|css|js|ico|zip|docx?|xlsx?|mp4|mp3)(?:$|[?#])/i;

const clean = (value) => value?.replace(/\s+/g, ' ').trim() ?? '';

const normalizeDomain = (hostname) => hostname.toLowerCase().replace(/^www\./, '');

const stripTracking = (url) => {
    const parsed = new URL(url);
    parsed.hash = '';
    for (const key of [...parsed.searchParams.keys()]) {
        if (/^(utm_|fbclid|gclid|msclkid|yclid)/i.test(key)) parsed.searchParams.delete(key);
    }
    parsed.pathname = '/';
    parsed.search = '';
    return parsed.href;
};

const getAbsoluteUrl = (href, sourceUrl) => {
    try {
        return new URL(href, sourceUrl);
    } catch {
        return null;
    }
};

const isBlockedHost = (hostname) => BLOCKED_HOST_PARTS.some((blocked) => hostname.includes(blocked));

const DENTAL_SERVICE_SLUG_PATTERN =
    /(?:^|-)(?:bonding|bridges|checkup|cleaning|crowns|implants|implant|orthodontic|retainer|root-canals|sealant|sedation|veneers|whitening|x-ray|dentures|fillings|hygienist|invisalign|periodontitis|periodontal|gum-surgery|emergency-dentists|cosmetic-dentists|family-dentists|paediatric-dentists|orthodontists|snap-on-smile|cad-cam-dental-restorations|cerec-dental-restorations|dental-ct|implant-bridge)(?:$|-)/i;

const isLikelyDirectoryDetailLink = ({ anchorText, pathname }) => {
    const text = `${anchorText} ${pathname}`;
    if (!/dentist|dental|clinic|practice|business|company|profile|listing/i.test(text)) return false;

    const lastSegment = pathname.split('/').filter(Boolean).at(-1) ?? '';
    if (DENTAL_SERVICE_SLUG_PATTERN.test(lastSegment)) return false;

    const isNamedPractice = /dental|dentist|clinic|practice|orthodont|smile|implant|care/i.test(lastSegment);
    if (isNamedPractice) return true;

    return /private-dentist|nhs-dentist|profile|listing|business|company/i.test(pathname);
};

const scoreCandidate = ({ anchorText, href, sourceHost, candidateHost, includeDomains }) => {
    const reasons = [];
    let confidence = 35;
    const normalizedCandidate = normalizeDomain(candidateHost);

    if (candidateHost !== sourceHost) {
        confidence += 20;
        reasons.push('external website link');
    }
    if (/website|visit site|official|homepage|view website|visit website/i.test(anchorText)) {
        confidence += 35;
        reasons.push('website-style anchor text');
    }
    if (/contact|about|services|practice|clinic|dentist|accountant|agency|company/i.test(`${anchorText} ${href}`)) {
        confidence += 15;
        reasons.push('business-style text');
    }
    if (includeDomains.some((domain) => normalizedCandidate.endsWith(domain))) {
        confidence += 30;
        reasons.push('matched included domain');
    }

    return { confidence: Math.min(confidence, 100), reason: reasons.join('; ') || 'candidate business website' };
};

export const extractWebsiteCandidates = ({
    html,
    sourceUrl,
    includeDomains = [],
    excludeDomains = [],
    minConfidence = 50,
}) => {
    const $ = cheerio.load(html ?? '');
    const sourceHost = new URL(sourceUrl).hostname.toLowerCase();
    const normalizedInclude = includeDomains.map((domain) => normalizeDomain(domain));
    const normalizedExclude = excludeDomains.map((domain) => normalizeDomain(domain));
    const seenDomains = new Set();
    const candidates = [];

    $('a').each((_, link) => {
        const anchorText = clean($(link).text());
        const href = clean($(link).attr('href'));
        if (!href || href.startsWith('mailto:') || href.startsWith('tel:') || BLOCKED_EXTENSIONS.test(href)) return;

        const parsed = getAbsoluteUrl(href, sourceUrl);
        if (!parsed || !['http:', 'https:'].includes(parsed.protocol)) return;

        const candidateHost = parsed.hostname.toLowerCase();
        const domain = normalizeDomain(candidateHost);
        if (domain === normalizeDomain(sourceHost)) return;
        if (isBlockedHost(candidateHost)) return;
        if (normalizedExclude.some((excluded) => domain.endsWith(excluded))) return;
        if (normalizedInclude.length && !normalizedInclude.some((included) => domain.endsWith(included))) return;
        if (seenDomains.has(domain)) return;

        const scored = scoreCandidate({
            anchorText,
            href,
            sourceHost,
            candidateHost,
            includeDomains: normalizedInclude,
        });
        if (scored.confidence < minConfidence) return;

        seenDomains.add(domain);
        candidates.push({
            url: stripTracking(parsed.href),
            domain,
            sourceUrl,
            anchorText,
            confidence: scored.confidence,
            reason: scored.reason,
        });
    });

    return candidates.sort((a, b) => b.confidence - a.confidence || a.domain.localeCompare(b.domain));
};

export const extractDirectoryLinks = ({ html, sourceUrl, maxLinks = 25 }) => {
    const $ = cheerio.load(html ?? '');
    const source = new URL(sourceUrl);
    const sourceDomain = normalizeDomain(source.hostname);
    const seen = new Set();
    const links = [];

    $('a').each((_, link) => {
        const anchorText = clean($(link).text());
        const href = clean($(link).attr('href'));
        if (!href || href.startsWith('mailto:') || href.startsWith('tel:') || BLOCKED_EXTENSIONS.test(href)) return;

        const parsed = getAbsoluteUrl(href, sourceUrl);
        if (!parsed || !['http:', 'https:'].includes(parsed.protocol)) return;
        if (normalizeDomain(parsed.hostname) !== sourceDomain) return;
        if (parsed.href === source.href) return;
        if (/[?&](?:page|p)=\d+/i.test(parsed.href)) return;
        if (/contact|privacy|terms|login|register|advertise|about|blog|news/i.test(`${anchorText} ${parsed.pathname}`))
            return;
        if (!isLikelyDirectoryDetailLink({ anchorText, pathname: parsed.pathname })) return;

        parsed.hash = '';
        const normalized = parsed.href;
        if (seen.has(normalized)) return;

        seen.add(normalized);
        links.push(normalized);
    });

    return links.slice(0, maxLinks);
};
