import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Lock, User } from "lucide-react";
import { adminLogin } from "@/lib/admin.functions";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "تسجيل دخول الإدارة — مجمدات بورصة المستقبل" },
      { name: "description", content: "صفحة دخول لوحة تحكم إدارة منتجات وأسعار مجمدات بورصة المستقبل." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "تسجيل دخول الإدارة" },
      { property: "og:description", content: "دخول مخصص لمديري متجر مجمدات بورصة المستقبل." },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const login = useServerFn(adminLogin);
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await login({ data: { username, password } });
      if (res.ok) {
        await navigate({ to: "/admin" });
      } else {
        setError("اسم المستخدم أو كلمة المرور غير صحيحة");
      }
    } catch {
      setError("تعذر تسجيل الدخول، حاول مرة أخرى");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="container-page flex min-h-[70vh] items-center justify-center py-12">
      <form
        onSubmit={onSubmit}
        className="w-full max-w-md rounded-3xl border border-border bg-card p-8 shadow-card"
      >
        <h1 className="text-2xl font-black text-primary">لوحة التحكم</h1>
        <p className="mt-2 text-sm text-muted-foreground">سجّل الدخول لإدارة المنتجات والأسعار</p>

        <label className="mt-6 block text-sm font-bold text-foreground">اسم المستخدم</label>
        <div className="mt-2 flex items-center gap-2 rounded-2xl border border-border bg-background px-4">
          <User className="h-4 w-4 text-muted-foreground" />
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            required
            maxLength={100}
            className="w-full bg-transparent py-3 text-sm outline-none"
          />
        </div>

        <label className="mt-4 block text-sm font-bold text-foreground">كلمة المرور</label>
        <div className="mt-2 flex items-center gap-2 rounded-2xl border border-border bg-background px-4">
          <Lock className="h-4 w-4 text-muted-foreground" />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
            maxLength={200}
            className="w-full bg-transparent py-3 text-sm outline-none"
          />
        </div>

        {error && <p className="mt-4 text-sm font-bold text-destructive">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="mt-6 w-full rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
        >
          {loading ? "جارٍ الدخول..." : "دخول"}
        </button>
      </form>
    </div>
  );
}
