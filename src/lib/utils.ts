import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function normalizeArabicSearch(value: string): string {
  return value
    .replace(/[أإآ]/g, "ا")
    .normalize("NFD")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[ةه]/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

export function filterVisibleProducts<T extends { isHidden?: boolean }>(products: T[]): T[] {
  return products.filter((product) => product.isHidden !== true);
}
