import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { LogOut, Plus, Pencil, Trash2, Upload, X, FolderPlus, Eye, EyeOff } from "lucide-react";
import { normalizeArabicSearch } from "@/lib/utils";
import {
  adminGetCatalog,
  adminLogout,
  adminStatus,
  deleteCategory,
  deleteProduct,
  saveCategory,
  saveProduct,
  updateProductVisibility,
  uploadImage,
  type AdminCategory,
  type AdminProduct,
} from "@/lib/admin.functions";

export const Route = createFileRoute("/admin")({
  ssr: false,
  beforeLoad: async () => {
    const status = await adminStatus();
    if (!status.authenticated) throw redirect({ to: "/login" });
  },
  head: () => ({
    meta: [
      { title: "لوحة تحكم المنتجات — مجمدات بورصة المستقبل" },
      { name: "description", content: "إدارة المنتجات والأسعار والصور والتصنيفات لمتجر مجمدات بورصة المستقبل." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "لوحة تحكم المنتجات" },
      { property: "og:description", content: "إدارة المنتجات والأسعار والتصنيفات." },
    ],
  }),
  component: AdminPage,
  errorComponent: () => (
    <div className="container-page py-24 text-center">
      <h1 className="text-2xl font-bold">تعذر تحميل لوحة التحكم</h1>
    </div>
  ),
});

const emptyProduct = (categoryId: string): AdminProduct => ({
  id: "",
  category_id: categoryId,
  name: "",
  price: 0,
  old_price: null,
  weight: "",
  image: "",
  description: "",
  is_hidden: false,
  sort_order: 0,
});

function AdminPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fetchCatalog = useServerFn(adminGetCatalog);
  const logout = useServerFn(adminLogout);
  const saveProductFn = useServerFn(saveProduct);
  const setProductVisibilityFn = useServerFn(updateProductVisibility);
  const deleteProductFn = useServerFn(deleteProduct);
  const saveCategoryFn = useServerFn(saveCategory);
  const deleteCategoryFn = useServerFn(deleteCategory);

  const { data, isLoading } = useQuery({ queryKey: ["admin-catalog"], queryFn: () => fetchCatalog() });

  const [editing, setEditing] = useState<AdminProduct | null>(null);
  const [editingCategory, setEditingCategory] = useState<AdminCategory | null>(null);
  const [search, setSearch] = useState("");
  const [visibilityFilter, setVisibilityFilter] = useState<"all" | "visible" | "hidden">("all");

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["admin-catalog"] });
    qc.invalidateQueries({ queryKey: ["catalog"] });
  };

  const productMutation = useMutation({
    mutationFn: (p: AdminProduct) =>
      saveProductFn({
        data: {
          ...(p.id ? { id: p.id } : {}),
          category_id: p.category_id,
          name: p.name,
          price: Number(p.price),
          old_price: p.old_price === null || p.old_price === undefined || `${p.old_price}` === "" ? null : Number(p.old_price),
          weight: p.weight ?? "",
          image: p.image ?? "",
          description: p.description ?? "",
          is_hidden: p.is_hidden ?? false,
          sort_order: Number(p.sort_order) || 0,
        },
      }),
    onSuccess: () => {
      setEditing(null);
      invalidate();
    },
  });

  const visibilityMutation = useMutation({
    mutationFn: ({ id, is_hidden }: { id: string; is_hidden: boolean }) =>
      setProductVisibilityFn({ data: { id, is_hidden } }),
    onSuccess: invalidate,
  });

  const productDelete = useMutation({
    mutationFn: (id: string) => deleteProductFn({ data: { id } }),
    onSuccess: invalidate,
  });

  const categoryMutation = useMutation({
    mutationFn: (c: AdminCategory) => saveCategoryFn({ data: { ...c, sort_order: Number(c.sort_order) || 0 } }),
    onSuccess: () => {
      setEditingCategory(null);
      invalidate();
    },
  });

  const categoryDelete = useMutation({
    mutationFn: (id: string) => deleteCategoryFn({ data: { id } }),
    onSuccess: invalidate,
  });

  const grouped = useMemo(() => {
    if (!data) return [];
    const term = normalizeArabicSearch(search);
    return data.categories.map((c) => ({
      category: c,
      items: data.products.filter((p) => {
        const matchesSearch =
          !term ||
          normalizeArabicSearch(p.name).includes(term) ||
          [c.name, c.short].some((label) => normalizeArabicSearch(label).includes(term));
        const matchesVisibility =
          visibilityFilter === "all" || (visibilityFilter === "hidden" ? p.is_hidden : !p.is_hidden);
        return p.category_id === c.id && matchesSearch && matchesVisibility;
      }),
    }));
  }, [data, search, visibilityFilter]);

  async function handleLogout() {
    await qc.cancelQueries();
    qc.clear();
    await logout();
    navigate({ to: "/login", replace: true });
  }

  return (
    <div className="container-page py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-primary">لوحة التحكم</h1>
          <p className="mt-1 text-sm text-muted-foreground">إدارة المنتجات والأسعار والصور والتصنيفات</p>
        </div>
        <button
          onClick={handleLogout}
          className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-sm font-bold transition hover:bg-secondary"
        >
          <LogOut className="h-4 w-4" />
          تسجيل الخروج
        </button>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث عن منتج..."
          className="min-w-[200px] flex-1 rounded-2xl border border-border bg-card px-4 py-2.5 text-sm outline-none"
        />
        <select
          aria-label="تصفية حسب حالة الظهور"
          value={visibilityFilter}
          onChange={(event) => {
            const value = event.target.value;
            if (value === "all" || value === "visible" || value === "hidden") setVisibilityFilter(value);
          }}
          className="rounded-xl border border-border bg-card px-3 py-2.5 text-sm outline-none"
        >
          <option value="all">كل المنتجات</option>
          <option value="visible">الظاهرة</option>
          <option value="hidden">المخفية</option>
        </select>
        <button
          onClick={() => setEditing(emptyProduct(data?.categories[0]?.id ?? ""))}
          disabled={!data?.categories.length}
          className="inline-flex items-center gap-2 rounded-full bg-accent px-4 py-2.5 text-sm font-bold text-accent-foreground disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
          منتج جديد
        </button>
        <button
          onClick={() =>
            setEditingCategory({ id: "", name: "", short: "", image: "", description: "", sort_order: (data?.categories.length ?? 0) })
          }
          className="inline-flex items-center gap-2 rounded-full border border-accent px-4 py-2.5 text-sm font-bold text-accent"
        >
          <FolderPlus className="h-4 w-4" />
          تصنيف جديد
        </button>
      </div>

      {isLoading && <p className="mt-10 text-muted-foreground">جارٍ التحميل...</p>}

      <div className="mt-8 space-y-8">
        {grouped.map(({ category, items }) => (
          <section key={category.id} className="rounded-3xl border border-border bg-card p-4 md:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-primary">{category.name}</h2>
                <p className="text-xs text-muted-foreground">{items.length} منتج</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setEditingCategory(category)}
                  className="rounded-full border border-border p-2 transition hover:bg-secondary"
                  aria-label="تعديل التصنيف"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  onClick={() => {
                    if (confirm(`حذف التصنيف "${category.name}" وكل منتجاته؟`)) categoryDelete.mutate(category.id);
                  }}
                  className="rounded-full border border-destructive p-2 text-destructive transition hover:bg-destructive/10"
                  aria-label="حذف التصنيف"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setEditing(emptyProduct(category.id))}
                  className="rounded-full bg-accent px-3 py-2 text-xs font-bold text-accent-foreground"
                >
                  إضافة منتج
                </button>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[760px] text-right text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr>
                    <th className="p-2">الصورة</th>
                    <th className="p-2">الاسم</th>
                    <th className="p-2">السعر</th>
                    <th className="p-2">قبل الخصم</th>
                    <th className="p-2">الوزن</th>
                    <th className="p-2">الظهور</th>
                    <th className="p-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((p) => (
                    <tr
                      key={p.id}
                      className={p.is_hidden ? "border-t border-border bg-muted/40 text-muted-foreground" : "border-t border-border"}
                    >
                      <td className="p-2">
                        {p.image ? (
                          <img src={p.image} alt={p.name} className="h-12 w-12 rounded-lg object-cover" />
                        ) : (
                          <div className="h-12 w-12 rounded-lg bg-secondary" />
                        )}
                      </td>
                      <td className="p-2 font-bold">
                        {p.name}
                        {p.is_hidden && (
                          <span className="ms-2 inline-flex rounded-full bg-secondary px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
                            مخفي عن المتجر
                          </span>
                        )}
                      </td>
                      <td className="p-2">{p.price} ج</td>
                      <td className="p-2 text-muted-foreground">{p.old_price ? `${p.old_price} ج` : "—"}</td>
                      <td className="p-2 text-muted-foreground">{p.weight || "—"}</td>
                      <td className="p-2">
                        <button
                          type="button"
                          disabled={visibilityMutation.isPending}
                          onClick={() => visibilityMutation.mutate({ id: p.id, is_hidden: !p.is_hidden })}
                          aria-label={p.is_hidden ? `إظهار ${p.name} في المتجر` : `إخفاء ${p.name} من المتجر`}
                          title={p.is_hidden ? "إظهار في المتجر" : "إخفاء من المتجر"}
                          className="inline-flex min-w-[92px] items-center justify-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1.5 text-xs font-bold text-foreground transition hover:bg-secondary disabled:opacity-50"
                        >
                          {p.is_hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                          {p.is_hidden ? "إظهار" : "إخفاء"}
                        </button>
                      </td>
                      <td className="p-2">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => setEditing(p)}
                            className="rounded-full border border-border p-2 transition hover:bg-secondary"
                            aria-label="تعديل"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`حذف المنتج "${p.name}"؟`)) productDelete.mutate(p.id);
                            }}
                            className="rounded-full border border-destructive p-2 text-destructive transition hover:bg-destructive/10"
                            aria-label="حذف"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>

      {editing && data && (
        <ProductDialog
          product={editing}
          categories={data.categories}
          saving={productMutation.isPending}
          onClose={() => setEditing(null)}
          onSave={(p) => productMutation.mutate(p)}
        />
      )}

      {editingCategory && (
        <CategoryDialog
          category={editingCategory}
          saving={categoryMutation.isPending}
          onClose={() => setEditingCategory(null)}
          onSave={(c) => categoryMutation.mutate(c)}
        />
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs font-bold text-foreground">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  );
}

const inputClass = "w-full rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none";

function ImagePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const upload = useServerFn(uploadImage);
  const [busy, setBusy] = useState(false);

  async function onFile(file: File) {
    setBusy(true);
    try {
      const buf = await file.arrayBuffer();
      let binary = "";
      const bytes = new Uint8Array(buf);
      for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]!);
      const res = await upload({
        data: { fileName: file.name, contentType: file.type, base64: btoa(binary) },
      });
      onChange(res.url);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder="/images/..." className={inputClass} />
      <div className="flex items-center gap-3">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-border px-3 py-1.5 text-xs font-bold">
          <Upload className="h-3.5 w-3.5" />
          {busy ? "جارٍ الرفع..." : "رفع صورة"}
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onFile(f);
            }}
          />
        </label>
        {value && <img src={value} alt="" className="h-12 w-12 rounded-lg object-cover" />}
      </div>
    </div>
  );
}

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-card p-6 shadow-card">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-extrabold text-primary">{title}</h3>
          <button onClick={onClose} aria-label="إغلاق" className="rounded-full p-2 hover:bg-secondary">
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function ProductDialog({
  product,
  categories,
  saving,
  onClose,
  onSave,
}: {
  product: AdminProduct;
  categories: AdminCategory[];
  saving: boolean;
  onClose: () => void;
  onSave: (p: AdminProduct) => void;
}) {
  const [form, setForm] = useState<AdminProduct>(product);
  const set = <K extends keyof AdminProduct>(k: K, v: AdminProduct[K]) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <Dialog title={product.id ? "تعديل المنتج" : "منتج جديد"} onClose={onClose}>
      <form
        className="mt-4 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(form);
        }}
      >
        <Field label="اسم المنتج">
          <input required maxLength={200} value={form.name} onChange={(e) => set("name", e.target.value)} className={inputClass} />
        </Field>
        <Field label="التصنيف">
          <select value={form.category_id} onChange={(e) => set("category_id", e.target.value)} className={inputClass}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="السعر (جنيه)">
            <input
              required
              type="number"
              min={0}
              step="0.01"
              value={form.price}
              onChange={(e) => set("price", Number(e.target.value))}
              className={inputClass}
            />
          </Field>
          <Field label="السعر قبل الخصم">
            <input
              type="number"
              min={0}
              step="0.01"
              value={form.old_price ?? ""}
              onChange={(e) => set("old_price", e.target.value === "" ? null : Number(e.target.value))}
              className={inputClass}
            />
          </Field>
        </div>
        <Field label="الوزن / العبوة">
          <input maxLength={100} value={form.weight ?? ""} onChange={(e) => set("weight", e.target.value)} className={inputClass} />
        </Field>
        <Field label="الوصف">
          <textarea
            rows={3}
            maxLength={1000}
            value={form.description ?? ""}
            onChange={(e) => set("description", e.target.value)}
            className={inputClass}
          />
        </Field>
        <Field label="الصورة">
          <ImagePicker value={form.image ?? ""} onChange={(v) => set("image", v)} />
        </Field>
        <Field label="ترتيب العرض">
          <input
            type="number"
            value={form.sort_order}
            onChange={(e) => set("sort_order", Number(e.target.value))}
            className={inputClass}
          />
        </Field>
        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-full bg-accent px-5 py-3 text-sm font-bold text-accent-foreground disabled:opacity-60"
        >
          {saving ? "جارٍ الحفظ..." : "حفظ"}
        </button>
      </form>
    </Dialog>
  );
}

function CategoryDialog({
  category,
  saving,
  onClose,
  onSave,
}: {
  category: AdminCategory;
  saving: boolean;
  onClose: () => void;
  onSave: (c: AdminCategory) => void;
}) {
  const [form, setForm] = useState<AdminCategory>(category);
  const isNew = !category.id;
  const set = <K extends keyof AdminCategory>(k: K, v: AdminCategory[K]) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <Dialog title={isNew ? "تصنيف جديد" : "تعديل التصنيف"} onClose={onClose}>
      <form
        className="mt-4 space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          onSave(form);
        }}
      >
        <Field label="المعرّف (بالإنجليزية، بدون مسافات)">
          <input
            required
            disabled={!isNew}
            pattern="[a-z0-9-]+"
            value={form.id}
            onChange={(e) => set("id", e.target.value)}
            className={`${inputClass} disabled:opacity-60`}
          />
        </Field>
        <Field label="اسم التصنيف">
          <input required maxLength={120} value={form.name} onChange={(e) => set("name", e.target.value)} className={inputClass} />
        </Field>
        <Field label="الاسم المختصر">
          <input maxLength={80} value={form.short} onChange={(e) => set("short", e.target.value)} className={inputClass} />
        </Field>
        <Field label="الوصف">
          <textarea rows={3} maxLength={500} value={form.description} onChange={(e) => set("description", e.target.value)} className={inputClass} />
        </Field>
        <Field label="صورة التصنيف">
          <ImagePicker value={form.image} onChange={(v) => set("image", v)} />
        </Field>
        <Field label="ترتيب العرض">
          <input type="number" value={form.sort_order} onChange={(e) => set("sort_order", Number(e.target.value))} className={inputClass} />
        </Field>
        <button
          type="submit"
          disabled={saving}
          className="w-full rounded-full bg-accent px-5 py-3 text-sm font-bold text-accent-foreground disabled:opacity-60"
        >
          {saving ? "جارٍ الحفظ..." : "حفظ"}
        </button>
      </form>
    </Dialog>
  );
}
