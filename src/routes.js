import { createCheerioRouter } from '@crawlee/cheerio';
import { Actor } from 'apify';

import { extractDirectoryLinks, extractWebsiteCandidates } from './extract.js';

export const router = ({
    includeDomains = [],
    excludeDomains = [],
    minConfidence = 60,
    followDirectoryLinks = true,
    maxDirectoryLinksPerPage = 25,
    enableCharging = false,
} = {}) => {
    const crawlerRouter = createCheerioRouter();

    crawlerRouter.addDefaultHandler(async ({ request, body, log, pushData, enqueueLinks }) => {
        const sourceUrl = request.loadedUrl ?? request.url;
        const html = body?.toString() ?? '';
        const candidates = extractWebsiteCandidates({
            html,
            sourceUrl,
            includeDomains,
            excludeDomains,
            minConfidence,
        });

        if (candidates.length) {
            await pushData(candidates);
        }

        if (enableCharging && candidates.length) {
            try {
                await Actor.charge({ eventName: 'website-source-found', count: candidates.length });
            } catch (error) {
                log.warning('Charging skipped for website-source-found event', { error: error.message });
            }
        }

        if (followDirectoryLinks) {
            const urls = extractDirectoryLinks({ html, sourceUrl, maxLinks: maxDirectoryLinksPerPage });
            if (urls.length) {
                await enqueueLinks({ urls });
            }
            log.info('Queued directory detail pages', { sourceUrl, count: urls.length });
        }

        log.info('Collected website sources', { sourceUrl, count: candidates.length });
    });

    return crawlerRouter;
};
