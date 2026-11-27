import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { DEFAULT_DESCRIPTION, FALLBACK_IMAGE, type Category, type Product } from "@/data/catalog";
import { filterVisibleProducts } from "@/lib/utils";

export function publicClient() {
  return createClient<Database>(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export type CatalogData = { categories: Category[]; products: Product[] };

export async function fetchCatalog(): Promise<CatalogData> {
  const supabase = publicClient();

  const [catRes, prodRes] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order", { ascending: true }),
    supabase.from("products").select("*").eq("is_hidden", false).order("sort_order", { ascending: true }),
  ]);

  if (catRes.error) throw catRes.error;
  if (prodRes.error) throw prodRes.error;

  const categories: Category[] = (catRes.data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    short: c.short || c.name,
    image: c.image || FALLBACK_IMAGE,
    description: c.description ?? "",
  }));

  const catImage = (id: string) => categories.find((c) => c.id === id)?.image ?? FALLBACK_IMAGE;

  const products: Product[] = (prodRes.data ?? []).map((p, i) => ({
    id: p.id,
    name: p.name,
    price: Number(p.price),
    oldPrice: p.old_price === null || p.old_price === undefined ? undefined : Number(p.old_price),
    weight: p.weight ?? undefined,
    categoryId: p.category_id,
    image: p.image || catImage(p.category_id),
    rating: 4 + ((i * 7) % 10) / 10,
    reviews: 8 + ((i * 13) % 90),
    description: p.description || DEFAULT_DESCRIPTION,
    featured: i % 7 === 0,
    isHidden: p.is_hidden,
  }));

  return { categories, products: filterVisibleProducts(products) };
}
