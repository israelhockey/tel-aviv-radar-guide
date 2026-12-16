import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { SiteLayout } from "@/components/site/SiteLayout";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

const ResetPassword = () => {
  const nav = useNavigate();
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    document.title = "Set a new password — Tel Aviv Near Me";
    // The emailed link signs the visitor in; wait for that session before allowing a change.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) setReady(true);
    });
    supabase.auth.getSession().then(({ data }) => { if (data.session) setReady(true); });
    return () => sub.subscription.unsubscribe();
  }, []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) return toast.error(error.message);
    toast.success("Password updated.");
    nav("/admin");
  };

  return (
    <SiteLayout>
      <div className="container-page py-16 max-w-md">
        <p className="kicker text-accent">Editors</p>
        <h1 className="font-display text-5xl font-black tracking-tight mt-2">New password</h1>
        {ready ? (
          <form onSubmit={save} className="space-y-4 mt-8">
            <div>
              <Label htmlFor="new-password">New password</Label>
              <Input id="new-password" type="password" minLength={6} required value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
            <Button type="submit" disabled={loading} className="w-full bg-foreground text-background font-bold uppercase tracking-wider h-11">
              {loading ? "…" : "Save password"}
            </Button>
          </form>
        ) : (
          <p className="text-muted-foreground mt-6">
            Open this page from the link in your password email. <Link to="/auth" className="underline hover:text-accent">Back to sign in</Link>
          </p>
        )}
      </div>
    </SiteLayout>
  );
};

export default ResetPassword;
