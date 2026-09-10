export type NewsSource = {
  id: string;
  label: string;
  domain: string;
  feed: string;
};

export const NEWS_SOURCES: NewsSource[] = [
  { id: "bbc", label: "BBC", domain: "bbc.co.uk", feed: "https://feeds.bbci.co.uk/news/world/rss.xml" },
  { id: "nhk", label: "NHK World", domain: "nhk.or.jp", feed: "https://www3.nhk.or.jp/nhkworld/en/news/list.xml" },
  { id: "aljazeera", label: "Al Jazeera", domain: "aljazeera.com", feed: "https://www.aljazeera.com/xml/rss/all.xml" },
  { id: "cnn", label: "CNN", domain: "cnn.com", feed: "http://rss.cnn.com/rss/edition.rss" },
  { id: "npr", label: "NPR", domain: "npr.org", feed: "https://feeds.npr.org/1001/rss.xml" },
  { id: "skynews", label: "Sky News", domain: "skynews.com", feed: "http://feeds.skynews.com/feeds/rss/home.xml" },
  { id: "dw", label: "DW", domain: "dw.com", feed: "https://rss.dw.com/rdf/rss-en-all" },
  { id: "wired", label: "Wired", domain: "wired.com", feed: "https://www.wired.com/feed/rss" },
  { id: "verge", label: "The Verge", domain: "theverge.com", feed: "https://www.theverge.com/rss/index.xml" },
  { id: "pcmag", label: "PCMag", domain: "pcmag.com", feed: "https://www.pcmag.com/news.rss" },
  { id: "pcgamer", label: "PC Gamer", domain: "pcgamer.com", feed: "https://www.pcgamer.com/rss/" },
  { id: "eastafrican", label: "The East African", domain: "theeastafrican.co.ke", feed: "https://www.theeastafrican.co.ke/rss.xml" },
];

export const DEFAULT_ACTIVE_SOURCE_IDS = ["bbc", "cnn", "npr", "aljazeera", "verge"];
