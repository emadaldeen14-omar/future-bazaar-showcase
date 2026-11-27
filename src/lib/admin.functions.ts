import { createServerFn } from "@tanstack/react-start";
import { useSession } from "@tanstack/react-start/server";
import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";

type AdminSession = { admin?: boolean };

function sessionConfig() {
  return {
    password: process.env["SESSION_SECRET"]!,
    name: "bm-admin",
    maxAge: 60 * 60 * 12,
    cookie: { httpOnly: true, secure: true, sameSite: "lax" as const, path: "/" },
  };
}

function matches(input: string, expected: string) {
  const a = createHash("sha256").update(input, "utf8").digest();
  const b = createHash("sha256").update(expected, "utf8").digest();
  return timingSafeEqual(a, b);
}

async function requireAdmin() {
  const session = await useSession<AdminSession>(sessionConfig());
  if (!session.data.admin) throw new Error("UNAUTHORIZED");
}

export const adminLogin = createServerFn({ method: "POST" })
  .inputValidator((data: { username: string; password: string }) => data)
  .handler(async ({ data }) => {
    const user = process.env["ADMIN_USERNAME"];
    const pass = process.env["ADMIN_PASSWORD"];
    if (!user || !pass) return { ok: false as const };
    if (!matches(data.username.trim(), user) || !matches(data.password, pass)) {
      return { ok: false as const };
    }
    const session = await useSession<AdminSession>(sessionConfig());
    await session.update({ admin: true });
    return { ok: true as const };
  });

export const adminLogout = createServerFn({ method: "POST" }).handler(async () => {
  const session = await useSession<AdminSession>(sessionConfig());
  await session.clear();
  return { ok: true as const };
});

export const adminStatus = createServerFn({ method: "GET" }).handler(async () => {
  const session = await useSession<AdminSession>(sessionConfig());
  return { authenticated: Boolean(session.data.admin) };
});

export type AdminCategory = {
  id: string;
  name: string;
  short: string;
  image: string;
  description: string;
  sort_order: number;
};

export type AdminProduct = {
  id: string;
  category_id: string;
  name: string;
  price: number;
  old_price: number | null;
  weight: string | null;
  image: string | null;
  description: string | null;
  is_hidden: boolean;
  sort_order: number;
};

export const adminGetCatalog = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [cats, prods] = await Promise.all([
    supabaseAdmin.from("categories").select("*").order("sort_order"),
    supabaseAdmin.from("products").select("*").order("sort_order"),
  ]);
  if (cats.error) throw cats.error;
  if (prods.error) throw prods.error;
  return {
    categories: (cats.data ?? []) as AdminCategory[],
    products: ((prods.data ?? []) as AdminProduct[]).map((p) => ({
      ...p,
      price: Number(p.price),
      old_price: p.old_price === null ? null : Number(p.old_price),
    })),
  };
});

export const saveProduct = createServerFn({ method: "POST" })
  .inputValidator((data: Partial<AdminProduct> & { category_id: string; name: string; price: number }) => data)
  .handler(async ({ data }) => {
    await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const row = {
      category_id: data.category_id,
      name: data.name.trim(),
      price: data.price,
      old_price: data.old_price ?? null,
      weight: data.weight?.trim() || null,
      image: data.image?.trim() || null,
      description: data.description?.trim() || null,
      is_hidden: data.is_hidden ?? false,
      sort_order: data.sort_order ?? 0,
      updated_at: new Date().toISOString(),
    };
    if (data.id) {
      const { error } = await supabaseAdmin.from("products").update(row).eq("id", data.id);
      if (error) throw error;
      return { ok: true as const, id: data.id };
    }
    const { data: inserted, error } = await supabaseAdmin.from("products").insert(row).select("id").single();
    if (error) throw error;
    return { ok: true as const, id: inserted.id };
  });

export const updateProductVisibility = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ id: z.string().uuid(), is_hidden: z.boolean() }).parse(data))
  .handler(async ({ data }) => {
    await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: updated, error } = await supabaseAdmin
      .from("products")
      .update({ is_hidden: data.is_hidden, updated_at: new Date().toISOString() })
      .eq("id", data.id)
      .select("id")
      .single();
    if (error) throw error;
    return { ok: true as const, id: updated.id, is_hidden: data.is_hidden };
  });

export const deleteProduct = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("products").delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true as const };
  });

export const saveCategory = createServerFn({ method: "POST" })
  .inputValidator((data: AdminCategory) => data)
  .handler(async ({ data }) => {
    await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("categories").upsert({
      id: data.id.trim(),
      name: data.name.trim(),
      short: data.short.trim() || data.name.trim(),
      image: data.image.trim(),
      description: data.description.trim(),
      sort_order: data.sort_order ?? 0,
    });
    if (error) throw error;
    return { ok: true as const };
  });

export const deleteCategory = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("categories").delete().eq("id", data.id);
    if (error) throw error;
    return { ok: true as const };
  });

export const uploadImage = createServerFn({ method: "POST" })
  .inputValidator((data: { fileName: string; contentType: string; base64: string }) => data)
  .handler(async ({ data }) => {
    await requireAdmin();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const ext = (data.fileName.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "");
    const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const bytes = Buffer.from(data.base64, "base64");
    const { error } = await supabaseAdmin.storage
      .from("product-images")
      .upload(path, bytes, { contentType: data.contentType || "image/jpeg", upsert: false });
    if (error) throw error;
    return { url: `/api/public/product-image/${path}` };
  });
