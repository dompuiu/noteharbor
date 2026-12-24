import createScrapeSupportImpl from "./use-note-scrape-support-helpers";

const createScrapeSupport = function createScrapeSupport(
  options: Parameters<typeof createScrapeSupportImpl>[0],
): ReturnType<typeof createScrapeSupportImpl> {
  return createScrapeSupportImpl(options);
};

export default createScrapeSupport;
