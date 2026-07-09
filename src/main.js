import { CheerioCrawler } from '@crawlee/cheerio';
import { Actor } from 'apify';

import { router } from './routes.js';

await Actor.init();

const {
    startUrls = [{ url: 'https://example.com' }],
    maxRequestsPerCrawl = 50,
    includeDomains = [],
    excludeDomains = [],
    minConfidence = 60,
    followDirectoryLinks = true,
    maxDirectoryLinksPerPage = 25,
    useProxy = false,
    enableCharging = false,
} = (await Actor.getInput()) ?? {};

const proxyConfiguration = useProxy ? await Actor.createProxyConfiguration() : undefined;

const crawler = new CheerioCrawler({
    proxyConfiguration,
    maxRequestsPerCrawl,
    requestHandler: router({
        includeDomains,
        excludeDomains,
        minConfidence,
        followDirectoryLinks,
        maxDirectoryLinksPerPage,
        enableCharging,
    }),
});

await crawler.run(startUrls);

await Actor.exit();
