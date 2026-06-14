import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/PageHeader";
import { useAuthStore } from "@/features/auth/authStore";
import { bizumService, type BizumRequest } from "@/services/bizumService";
import { toast } from "sonner";
import { Loader2, Check, X } from "lucide-react";

export default function AdminBizumPage() {
  const { profile } = useAuthStore();
  const [items, setItems] = useState<BizumRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      setItems(await bizumService.listAll());
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  if (profile && !profile.isCreator) return <Navigate to="/" replace />;

  const approve = async (r: BizumRequest) => {
    setBusyId(r.id);
    try { await bizumService.approve(r); toast.success("Premium activado"); await load(); }
    catch (e) { toast.error((e as Error).message); }
    finally { setBusyId(null); }
  };
  const reject = async (r: BizumRequest) => {
    setBusyId(r.id);
    try { await bizumService.reject(r); toast.success("Rechazada"); await load(); }
    catch (e) { toast.error((e as Error).message); }
    finally { setBusyId(null); }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <PageHeader title="Solicitudes Bizum" subtitle="Aprueba o rechaza las solicitudes de Premium." />
      {loading ? (
        <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Cargando…</div>
      ) : items.length === 0 ? (
        <p className="text-muted-foreground">Sin solicitudes por ahora.</p>
      ) : (
        <div className="space-y-3">
          {items.map((r) => (
            <Card key={r.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1 text-sm">
                <div className="font-semibold">{r.user_email ?? r.user_id}</div>
                <div className="text-muted-foreground">
                  Plan <span className="font-medium text-foreground">{r.plan}</span> · {r.amount} € · {new Date(r.created_at).toLocaleString()}
                </div>
                {r.phone_last4 && <div className="text-xs text-muted-foreground">Tel ****{r.phone_last4}</div>}
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={r.status === "approved" ? "default" : r.status === "rejected" ? "destructive" : "secondary"}>
                  {r.status}
                </Badge>
                {r.status === "pending" && (
                  <>
                    <Button size="sm" disabled={busyId === r.id} onClick={() => approve(r)} className="bg-primary text-primary-foreground hover:bg-primary/90">
                      <Check className="mr-1 h-4 w-4" /> Aprobar
                    </Button>
                    <Button size="sm" variant="outline" disabled={busyId === r.id} onClick={() => reject(r)}>
                      <X className="mr-1 h-4 w-4" /> Rechazar
                    </Button>
                  </>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
