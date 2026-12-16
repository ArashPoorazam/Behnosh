import snapshot from "../../../api/catalog/products.json";

export const catalogSuggestions = {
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
