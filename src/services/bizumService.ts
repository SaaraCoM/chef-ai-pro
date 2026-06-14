import { supabase } from "@/integrations/supabase/client";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const sb = supabase as any;

export const BIZUM_PHONE = "682666487";
export const CREATOR_EMAIL = "castellanomateossara@gmail.com";

export interface BizumRequest {
  id: string;
  user_id: string;
  user_email: string | null;
  plan: string;
  amount: number;
  phone_last4: string | null;
  note: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  reviewed_at: string | null;
}

export const bizumService = {
  async create(input: { userId: string; email: string | null; plan: "monthly" | "yearly"; amount: number; phoneLast4?: string; note?: string; }) {
    const { data, error } = await sb
      .from("bizum_requests")
      .insert({
        user_id: input.userId,
        user_email: input.email,
        plan: input.plan,
        amount: input.amount,
        phone_last4: input.phoneLast4 ?? null,
        note: input.note ?? null,
      })
      .select("*")
      .single();
    if (error) throw error;
    return data as unknown as BizumRequest;
  },

  async listAll(): Promise<BizumRequest[]> {
    const { data, error } = await sb
      .from("bizum_requests")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as unknown as BizumRequest[];
  },

  async approve(req: BizumRequest) {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) throw new Error("Sesion no encontrada.");

    const response = await fetch("/api/approve-bizum", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ requestId: req.id }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.error || "No se pudo aprobar el Bizum.");
    }
  },

  async reject(req: BizumRequest) {
    const { error } = await sb
      .from("bizum_requests")
      .update({ status: "rejected", reviewed_at: new Date().toISOString() })
      .eq("id", req.id);
    if (error) throw error;
  },

  buildMailto(plan: "monthly" | "yearly", amount: number, userEmail: string | null): string {
    const subject = encodeURIComponent(`Solicitud Bizum Premium ${plan} - ChefAI Pro`);
    const bodyTxt = encodeURIComponent(
      `Hola Sara,\n\nHe enviado un Bizum de ${amount} € al ${BIZUM_PHONE} para activar el plan ${plan}.\n\nMi cuenta: ${userEmail ?? "(sin email)"}\n\nGracias.`,
    );
    return `mailto:${CREATOR_EMAIL}?subject=${subject}&body=${bodyTxt}`;
  },
};
