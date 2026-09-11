export type StreamingLink = {
  label: string;
  href: string;
};

export type StreamingService = {
  id: string;
  name: string;
  tagline: string;
  /** Brand color used for accents and the switcher pill. */
  accent: string;
  /** Two-stop gradient for the service hero. */
  gradient: [string, string];
  /** Short monogram shown in the logo chip. */
  monogram: string;
  home: string;
  links: StreamingLink[];
};

export const STREAMING_SERVICES: StreamingService[] = [
  {
    id: "netflix",
    name: "Netflix",
    tagline: "Films, series and originals",
    accent: "#e50914",
    gradient: ["#e50914", "#3a0006"],
    monogram: "N",
    home: "https://www.netflix.com",
    links: [
      { label: "Home", href: "https://www.netflix.com" },
      { label: "TV Shows", href: "https://www.netflix.com/browse/genre/83" },
      { label: "Movies", href: "https://www.netflix.com/browse/genre/34399" },
      { label: "New & Popular", href: "https://www.netflix.com/latest" },
      { label: "My List", href: "https://www.netflix.com/browse/my-list" },
      { label: "Search", href: "https://www.netflix.com/search" },
    ],
  },
  {
    id: "prime",
    name: "Prime Video",
    tagline: "Amazon movies, series and sports",
    accent: "#00a8e1",
    gradient: ["#00a8e1", "#0b2740"],
    monogram: "P",
    home: "https://www.primevideo.com",
    links: [
      { label: "Home", href: "https://www.primevideo.com" },
      { label: "Movies", href: "https://www.primevideo.com/storefront/movie" },
      { label: "TV Shows", href: "https://www.primevideo.com/storefront/tv" },
      { label: "Store", href: "https://www.primevideo.com/storefront/store" },
      { label: "Watchlist", href: "https://www.primevideo.com/watchlist" },
    ],
  },
  {
    id: "hbomax",
    name: "HBO Max",
    tagline: "HBO, Max Originals and more",
    accent: "#8b5cff",
    gradient: ["#8b5cff", "#20003f"],
    monogram: "M",
    home: "https://www.max.com",
    links: [
      { label: "Home", href: "https://www.max.com" },
      { label: "Series", href: "https://www.max.com/series" },
      { label: "Movies", href: "https://www.max.com/movies" },
      { label: "HBO", href: "https://www.max.com/hbo" },
      { label: "My List", href: "https://www.max.com/mylist" },
    ],
  },
  {
    id: "youtube",
    name: "YouTube",
    tagline: "Trending videos and creators",
    accent: "#ff0033",
    gradient: ["#ff0033", "#2a0008"],
    monogram: "Y",
    home: "https://www.youtube.com",
    links: [
      { label: "Home", href: "https://www.youtube.com" },
      { label: "Trending", href: "https://www.youtube.com/feed/trending" },
      { label: "Subscriptions", href: "https://www.youtube.com/feed/subscriptions" },
      { label: "Music", href: "https://music.youtube.com" },
      { label: "Search", href: "https://www.youtube.com/results" },
    ],
  },
];
