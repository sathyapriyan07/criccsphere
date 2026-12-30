export const EDITORIAL_ASSETS = {
  heroStadium: "/src/assets/images/hero_cricket_stadium_1798616148341.jpg",
  redBall: "/src/assets/images/news_red_ball_cricket_1798616148993.jpg",
  t20Night: "/src/assets/images/news_t20_floodlights_1798616150867.jpg",
  heritagePavilion: "/src/assets/images/venue_pavilion_heritage_1798616149417.jpg",
} as const;

export function pickEditorialFallback(index: number): string {
  const list = [
    EDITORIAL_ASSETS.redBall,
    EDITORIAL_ASSETS.t20Night,
    EDITORIAL_ASSETS.heroStadium,
    EDITORIAL_ASSETS.heritagePavilion,
  ];
  return list[index % list.length];
}
