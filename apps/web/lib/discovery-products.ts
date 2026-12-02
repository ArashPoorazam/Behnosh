type DiscoveryProduct = {
  id: string;
  name: string;
  category: string;
  brand?: string;
  packaging?: string;
};

export const discoveryProducts: DiscoveryProduct[] = [
  {
    id: "185",
    name: "دلستر قوطی لیمو",
    brand: "دلستر",
    category: "نوشیدنی مالت بدون الکل",
    packaging: "قوطی",
  },
  {
    id: "152",
    name: "دلستر شیشه کلاسیک",
    brand: "دلستر",
    category: "نوشیدنی مالت بدون الکل",
    packaging: "شیشه",
  },
  {
    id: "194",
    name: "دادلی شیشه بلوتروپیکال",
    brand: "دادلی",
    category: "نوشیدنی و نوشابه گازدار میوه‌ای",
  },
  {
    id: "127",
    name: "آلوئه ورا شیشه",
    brand: "آلوئه ورا",
    category: "نوشیدنی میوه‌ای بدون گاز",
  },
  {
    id: "145",
    name: "نوشابه انرژی زا استارت قوطی",
    brand: "استارت",
    category: "نوشابه انرژی‌زا",
  },
  {
    id: "122",
    name: "مالشعیر بهنوش لیمو شیشه",
    brand: "مالشعیر بهنوش",
    category: "نوشیدنی مالت بدون الکل",
  },
  {
    id: "143",
    name: "ویتامین سی شیشه",
    // Vitamin C has one product, so browse its full category.
    category: "نوشابه انرژی‌زا",
  },
  {
    id: "154",
    name: "دلستر آناناس پت",
    brand: "دلستر",
    category: "نوشیدنی مالت بدون الکل",
    packaging: "پت",
  },
  {
    id: "141",
    name: "نوشابه انرژی زا سینرژی قوطی",
    brand: "سینرژی",
    category: "نوشابه انرژی‌زا",
  },
];
