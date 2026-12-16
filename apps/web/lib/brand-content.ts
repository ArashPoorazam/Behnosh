export const brands = [
  {
    slug: "dadli",
    name: "دادلی",
    caption: "یک دنیا طعم میوه",
    product: "194",
  },
  {
    slug: "aloe",
    name: "آلوئه ورا",
    caption: "جرعه‌ای از طبیعت",
    product: "127",
  },
  {
    slug: "start",
    name: "استارت",
    caption: "شروع یک اتفاق تازه",
    product: "145",
  },
  {
    slug: "vitamin-c",
    name: "ویتامین سی",
    caption: "حال خوبِ هر روز",
    product: "143",
  },
  {
    slug: "synergy",
    name: "سینرژی",
    caption: "همراه لحظه‌های پرانرژی",
    product: "141",
  },
];
export function brandPath(slug: string) {
  return slug === "vitamin-c" ? "/vitamin-c" : `/brands/${slug}`;
}
