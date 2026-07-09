import { createCheerioRouter } from '@crawlee/cheerio';
import { Actor } from 'apify';

import { extractWebsiteCandidates } from './extract.js';

export const router = ({
    includeDomains = [],
    excludeDomains = [],
    minConfidence = 60,
    enableCharging = false,
} = {}) => {
    const crawlerRouter = createCheerioRouter();

    crawlerRouter.addDefaultHandler(async ({ request, body, log, pushData }) => {
        const sourceUrl = request.loadedUrl ?? request.url;
        const candidates = extractWebsiteCandidates({
            html: body?.toString() ?? '',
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

        log.info('Collected website sources', { sourceUrl, count: candidates.length });
    });

    return crawlerRouter;
};
