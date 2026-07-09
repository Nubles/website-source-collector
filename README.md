# Website Source Collector

This Apify Actor extracts clean business website URLs from directory, association, niche-list, and search-result pages.

It is designed to feed the next step in the outreach pipeline:

```text
Website Source Collector -> Website Weakness Scanner -> Outreach Sample
```

## What it does

For each source page, it scans links and outputs likely business website candidates while rejecting common junk:

- social media links
- map links
- email and phone links
- PDFs/images/assets
- duplicate domains
- excluded source-directory domains
- low-confidence internal/profile links

## Output

Each dataset row contains:

- `url`
- `domain`
- `sourceUrl`
- `anchorText`
- `confidence`
- `reason`

## Inputs

- `startUrls`: source pages to scan
- `includeDomains`: optional domain suffixes to keep
- `excludeDomains`: domain suffixes to reject
- `minConfidence`: minimum candidate confidence score
- `followDirectoryLinks`: follow same-site listing/profile pages before extracting outbound websites`r`n- `maxDirectoryLinksPerPage`: maximum same-site listing/profile links to follow from each source page`r`n- `maxRequestsPerCrawl`: maximum source/detail pages to scan
- `useProxy`: optional Apify Proxy use
- `enableCharging`: off by default; only enable after paid events are configured

## Commercial use

Use this to turn directory/search result pages into clean website URL lists. Then pass the resulting `url` values into Website Weakness Scanner to generate outreach angles.
