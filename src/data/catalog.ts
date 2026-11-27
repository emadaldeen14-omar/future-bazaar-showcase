import data from "../../public/data.json";

export type Product = {
  id: string;
  name: string;
  price: number;
  oldPrice?: number;
  weight?: string;
  categoryId: string;
  image?: string;
  rating: number;
  reviews: number;
  description: string;
  featured?: boolean;
  isHidden?: boolean;
};

export type Category = {
  id: string;
  name: string;
  short: string;
  image: string;
  description: string;
};

const reviewsList = data.reviews as Array<{ name: string; text: string }>;

export function reviewsFor(id: string) {
  const seed = id.length;
  return [reviewsList[seed % 5], reviewsList[(seed + 2) % 5], reviewsList[(seed + 4) % 5]];
}

export const FALLBACK_IMAGE = "/images/cat-misc.jpg";

export const DEFAULT_DESCRIPTION =
  "منتج طازج مجمد بأفضل جودة، مُعد بعناية للحفاظ على النكهة والقيمة الغذائية. أسعارنا تنافسية وجودتنا مضمونة.";

export function productImage(product: Pick<Product, "image">) {
  return product.image || FALLBACK_IMAGE;
}

export const brand = data.brand as {
  name: string;
  slogan: string;
  badges: string[];
  hours: string;
  address: string;
  phones: string[];
  whatsapp: string;
};
