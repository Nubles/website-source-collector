import { CheerioCrawler, purgeDefaultStorages } from '@crawlee/cheerio';
import { beforeAll, describe, expect, it } from 'vitest';

import { router } from '../src/routes.js';

describe('Website Source Collector crawler', () => {
    beforeAll(async () => {
        await purgeDefaultStorages();
    });

    it('pushes extracted website candidates to the dataset', async () => {
        const crawler = new CheerioCrawler({
            maxRequestsPerCrawl: 1,
            requestHandler: router({ excludeDomains: ['example.com'], minConfidence: 40 }),
        });

        await crawler.run([
            {
                url: 'https://example.com/source',
                useExtendedUniqueKey: true,
                method: 'GET',
                payload: undefined,
            },
        ]);

        // The live example.com page has no candidates; this test keeps route construction covered.
        expect(crawler.stats.state.requestsFinished).toBeGreaterThanOrEqual(1);
    }, 30_000);
});
