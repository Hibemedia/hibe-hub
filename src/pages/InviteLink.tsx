import { useState } from "react";
import { Link, useNavigate, useParams } from "@/lib/router-compat";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight } from "lucide-react";
import logo from "@/assets/hibe-logo.png";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const errorText = async (error: any, data: any) => {
  if (data?.error) return data.error as string;
  if (!error) return null;
  try { return (await error.context?.json())?.error ?? "Er ging iets mis. Probeer het opnieuw."; } catch { return "Er ging iets mis. Probeer het opnieuw."; }
};

export default function InviteLink() {
  const { token = "" } = useParams();
  const navigate = useNavigate();
  const [form, setForm] = useState({ full_name: "", email: "", password: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const info = useQuery({
    queryKey: ["invite-link", token],
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.functions.invoke("invite-link", { body: { action: "info", token } });
      if (error) return { valid: false as const };
      return data as { valid: boolean; client_name?: string };
    },
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (form.password.length < 8) return setError("Gebruik een wachtwoord van minstens 8 tekens.");
    if (form.password !== form.confirm) return setError("De wachtwoorden zijn niet gelijk.");
    setBusy(true);
    const email = form.email.trim().toLowerCase();
    const { data, error: fnError } = await supabase.functions.invoke("invite-link", {
      body: { action: "accept", token, email, full_name: form.full_name.trim(), password: form.password },
    });
    const msg = await errorText(fnError, data);
    if (msg) { setBusy(false); return setError(msg); }
    await supabase.auth.signOut().catch(() => undefined);
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password: form.password });
    setBusy(false);
    if (signInError) return navigate("/login", { replace: true });
    navigate("/", { replace: true });
  };

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="min-h-screen bg-background p-2 pb-8 md:p-3 md:pb-10">
      <header className="relative h-[300px] overflow-hidden rounded-lg bg-primary-dark text-background md:h-[380px]">
        <div className="relative mx-auto flex max-w-6xl items-center justify-between px-5 py-5 md:px-8 md:py-7">
          <div className="flex items-center gap-3"><img src={logo} alt="HIBE" className="h-7 w-auto md:h-8" /><span className="border-l border-background/30 pl-3 text-sm font-medium">Hub</span></div>
          <span className="flex items-center gap-2 text-xs font-medium"><span className="h-1.5 w-1.5 rounded-full bg-lime" />Uitnodiging</span>
        </div>
        <div className="relative mx-auto max-w-lg px-6 pt-5 text-center md:pt-8">
          <h1 className="text-4xl font-semibold md:text-5xl">Welkom bij HIBE Hub</h1>
          {info.data?.valid && <p className="mt-3 text-sm text-background/80 md:text-base">Je bent uitgenodigd voor de omgeving van {info.data.client_name}.</p>}
        </div>
      </header>
      <main className="relative mx-auto -mt-24 w-full max-w-[440px] px-4 md:-mt-36">
        <div className="rounded-lg border border-border bg-card p-6 md:p-8">
          {info.isLoading ? (
            <p className="text-center text-sm text-muted-foreground">Uitnodiging controleren…</p>
          ) : !info.data?.valid ? (
            <div className="space-y-4 text-center">
              <h2 className="text-2xl font-semibold">Link niet meer geldig</h2>
              <p className="text-sm text-muted-foreground">Deze uitnodigingslink is verlopen of ingetrokken. Vraag je contactpersoon bij HIBE om een nieuwe link.</p>
              <Button variant="outline" asChild><Link to="/login">Naar inloggen</Link></Button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <div className="text-center">
                <h2 className="text-2xl font-semibold">Account aanmaken</h2>
                <p className="mt-2 text-sm text-muted-foreground">Vul je gegevens in en kies een wachtwoord. Daarna ben je meteen ingelogd.</p>
              </div>
              <div className="space-y-2"><Label htmlFor="inv-name">Naam</Label><Input id="inv-name" autoComplete="name" value={form.full_name} onChange={set("full_name")} maxLength={200} className="h-12" required /></div>
              <div className="space-y-2"><Label htmlFor="inv-email">E-mailadres</Label><Input id="inv-email" type="email" autoComplete="email" value={form.email} onChange={set("email")} maxLength={255} className="h-12" required /></div>
              <div className="space-y-2"><Label htmlFor="inv-pw">Wachtwoord</Label><Input id="inv-pw" type="password" autoComplete="new-password" value={form.password} onChange={set("password")} className="h-12" required /><p className="text-xs text-muted-foreground">Minstens 8 tekens.</p></div>
              <div className="space-y-2"><Label htmlFor="inv-pw2">Herhaal wachtwoord</Label><Input id="inv-pw2" type="password" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} className="h-12" required /></div>
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
              <Button type="submit" className="h-12 w-full text-base" disabled={busy}>{busy ? "Account aanmaken…" : <>Account aanmaken <ArrowRight className="h-4 w-4" /></>}</Button>
              <p className="text-center text-sm text-muted-foreground">Heb je al een account? <Link to="/login" className="font-medium underline underline-offset-4">Inloggen</Link></p>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
