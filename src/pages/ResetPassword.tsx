import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@/lib/router-compat";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { UserAuth } from "@/context/AuthContext.jsx";
import { forgetLoginPassword, loginPasswordInMemory, verifyPasswordLink } from "@/lib/passwordRecovery";

export default function ResetPassword() {
  const navigate = useNavigate();
  const [linkState, setLinkState] = useState<"checking" | "ready" | "invalid" | "missing" | "failed">("checking");
  const verification = useRef<ReturnType<typeof verifyPasswordLink> | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const { user } = UserAuth();
  const temporary = user?.must_change_password === true;
  const [current, setCurrent] = useState(() => loginPasswordInMemory() ?? "");
  // A mail link already proves who this is; only a plain login needs the temporary password again.
  const [askCurrent] = useState(() => !current && !/token_hash=|code=|access_token=/.test(window.location.search + window.location.hash));

  useEffect(() => {
    let active = true;
    // A one-time token must not be consumed twice by effect replay.
    verification.current ??= verifyPasswordLink(supabase.auth, new URL(window.location.href));
    verification.current.then((state) => {
      if (!active) return;
      setLinkState(state);
      // Remove credentials only after verification, never before it.
      window.history.replaceState(window.history.state, "", "/reset-password");
    }).catch(() => { if (active) setLinkState("failed"); });
    return () => { active = false; };
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (linkState !== "ready" || busy) return;
    if (password.length < 8) { toast.error("Gebruik minstens 8 tekens"); return; }
    if (password !== confirm) { toast.error("De wachtwoorden zijn niet gelijk"); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser(temporary
      ? { password, ...(current ? { current_password: current } : {}), data: { must_change_password: false } }
      : { password });
    if (error) {
      setBusy(false);
      const code = (error as { code?: string }).code;
      toast.error(
        code === "same_password" ? "Kies een ander wachtwoord dan het tijdelijke" :
        code === "current_password_required" || code === "current_password_mismatch" || /current password/i.test(error.message) ? "Het tijdelijke wachtwoord klopt niet" :
        error.message);
    }
    // The session token still carries the old flag until it is renewed.
    forgetLoginPassword();
    await supabase.auth.refreshSession();
    setBusy(false);
    toast.success("Je nieuwe wachtwoord is opgeslagen");
    navigate("/");
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <form onSubmit={submit} className="w-full max-w-md space-y-5 rounded-lg bg-card p-6 md:p-10">
        <h1 className="wordmark text-4xl md:text-5xl">Nieuw wachtwoord</h1>
        {linkState !== "ready" ? (
          <div className="space-y-4" role="status">
            <p className="text-sm text-muted-foreground">
              {linkState === "checking" ? "Je wachtwoordlink wordt gecontroleerd…" :
                linkState === "invalid" ? "Deze link is verlopen of al gebruikt. Vraag een nieuwe wachtwoordlink aan en open de meest recente e-mail." :
                linkState === "failed" ? "De link kon niet worden gecontroleerd. Controleer je internetverbinding en open de e-maillink opnieuw." :
                "Open deze pagina via de link in je e-mail om een nieuw wachtwoord te kiezen."}
            </p>
            {linkState !== "checking" && <Button asChild variant="outline"><Link to="/login">Nieuwe wachtwoordlink aanvragen</Link></Button>}
          </div>
        ) : (
          <>
            {temporary && <p className="text-sm text-muted-foreground">Je bent ingelogd met een tijdelijk wachtwoord. Kies nu je eigen wachtwoord om verder te gaan.</p>}
            {temporary && askCurrent && (
              <div className="space-y-2">
                <Label htmlFor="pw-current">Tijdelijk wachtwoord</Label>
                <Input id="pw-current" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="pw">Nieuw wachtwoord</Label>
              <Input id="pw" type="password" autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pw2">Herhaal wachtwoord</Label>
              <Input id="pw2" type="password" autoComplete="new-password" minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
            </div>
            <Button type="submit" className="w-full" disabled={busy}>{busy ? "Opslaan…" : "Opslaan"}</Button>
          </>
        )}
      </form>
    </div>
  );
}
