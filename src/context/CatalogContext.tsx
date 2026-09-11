import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { getCatalog } from "@/lib/catalog.functions";
import type { Category, Product } from "@/data/catalog";

export const catalogQueryOptions = queryOptions({
  queryKey: ["catalog"],
  queryFn: () => getCatalog(),
});

type CatalogValue = {
  categories: Category[];
  products: Product[];
  featuredProducts: Product[];
  getCategory: (id: string) => Category | undefined;
  getProduct: (id: string) => Product | undefined;
};

const CatalogContext = createContext<CatalogValue | null>(null);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const { data } = useSuspenseQuery(catalogQueryOptions);

  const value = useMemo<CatalogValue>(() => {
    const categories = data.categories;
    const products = data.products;
    return {
      categories,
      products,
      featuredProducts: products.filter((p) => p.featured).slice(0, 8),
      getCategory: (id) => categories.find((c) => c.id === id),
      getProduct: (id) => products.find((p) => p.id === id),
    };
  }, [data]);

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

export function useCatalog() {
  const ctx = useContext(CatalogContext);
  if (!ctx) throw new Error("useCatalog must be used within CatalogProvider");
  return ctx;
}
