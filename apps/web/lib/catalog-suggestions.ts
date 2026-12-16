import snapshot from "../../../api/catalog/products.json";
import { catalogDisplay } from "./catalog-display";

export const catalogSuggestions = {
  showcase: Object.fromEntries(
    Object.entries(catalogDisplay).flatMap(([asset, { sourceId }]) => {
      const source = snapshot.products.find(
        (product) => product.source_id === sourceId,
      );
      if (!source) return [];
      return [
        [
          asset,
          {
            brand: source.brand,
            category: source.category,
            flavor: source.flavor,
            packaging: source.pack,
            volume_ml: source.volume_ml,
          },
        ] as const,
      ];
    }),
  ),
  brands: Array.from(
    new Set(snapshot.products.map((product) => product.brand)),
  ),
  categories: Array.from(
    new Set(snapshot.products.map((product) => product.category)),
  ),
  packaging: Array.from(
    new Set(snapshot.products.map((product) => product.pack)),
  ),
};

export type CatalogSuggestions = typeof catalogSuggestions;
