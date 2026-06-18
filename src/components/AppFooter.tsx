import { FormEvent, useMemo, useRef, useState } from "react";
import { CheckCircle2, Loader2, Mail, Send } from "lucide-react";
import { AppLogo } from "@/components/AppLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const CONTACT_EMAIL = "notcookedaienterprise@gmail.com";

type ContactFormState = {
  name: string;
  email: string;
  subject: string;
  message: string;
};

type AppFooterProps = {
  className?: string;
};

const initialFormState: ContactFormState = {
  name: "",
  email: "",
  subject: "",
  message: "",
};

function buildMailtoUrl(form: ContactFormState) {
  const subject = form.subject.trim() || "Contacto desde NotCooked";
  const body = [
    `Nombre: ${form.name.trim()}`,
    `Email: ${form.email.trim()}`,
    "",
    form.message.trim(),
  ].join("\n");

  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function AppFooter({ className }: AppFooterProps) {
  const [isContactOpen, setIsContactOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm] = useState<ContactFormState>(initialFormState);
  const formRef = useRef<HTMLDivElement | null>(null);

  const canSubmit = useMemo(() => {
    return form.name.trim().length > 0 && form.email.trim().length > 0 && form.message.trim().length > 0;
  }, [form]);

  const updateField = (field: keyof ContactFormState, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const submitContact = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!canSubmit) {
      toast({
        title: "Faltan datos",
        description: "Completa nombre, email y mensaje para contactar.",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const body = await response.json().catch(() => ({}));

      if (!response.ok) {
        window.location.href = buildMailtoUrl(form);
        throw new Error(
          typeof body.error === "string"
            ? body.error
            : "No se pudo enviar desde la app. Se ha abierto tu correo para enviarlo manualmente.",
        );
      }

      toast({
        title: "Mensaje enviado",
        description: "Gracias. Te responderemos en notcookedaienterprise@gmail.com.",
      });
      setForm(initialFormState);
      setIsContactOpen(false);
    } catch (error) {
      toast({
        title: "Revisa el envío",
        description: error instanceof Error ? error.message : "No se pudo enviar el mensaje.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const openContactForm = () => {
    setIsContactOpen(true);
    window.requestAnimationFrame(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  return (
    <footer id="contacto" className={cn("border-t border-border/80 bg-card/92 text-foreground", className)}>
      <div className="mx-auto grid w-full max-w-[1440px] gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[1fr_auto] lg:px-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FFF7EF] shadow-soft ring-1 ring-primary/15">
              <AppLogo className="h-10 w-10 rounded-xl bg-transparent shadow-none" imageClassName="p-1" />
              <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground ring-2 ring-card">
                <CheckCircle2 className="h-3.5 w-3.5" />
              </span>
            </span>
            <div className="leading-tight">
              <p className="text-xs font-black uppercase tracking-[0.18em] text-primary">Diseño y desarrollo</p>
              <p className="text-base font-black">Sara Castellano Mateos</p>
              <p className="text-sm font-semibold text-muted-foreground">Créditos oficiales de NotCooked</p>
            </div>
          </div>
          <div className="hidden h-10 w-px bg-border sm:block" />
          <p className="max-w-xl text-sm leading-6 text-muted-foreground">
            App de cocina guiada, generación de recetas y planificación creada para una experiencia clara, rápida y usable.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center lg:justify-end">
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="inline-flex items-center gap-2 text-sm font-bold text-muted-foreground hover:text-primary"
          >
            <Mail className="h-4 w-4" />
            {CONTACT_EMAIL}
          </a>
          <Button type="button" onClick={openContactForm} className="font-black">
            Contactar
          </Button>
        </div>
      </div>

      {isContactOpen ? (
        <div ref={formRef} className="border-t border-border/80 bg-background/70">
          <form
            onSubmit={submitContact}
            className="mx-auto grid w-full max-w-[1440px] gap-4 px-4 py-6 sm:px-6 lg:grid-cols-2 lg:px-10"
          >
            <div>
              <h2 className="text-2xl font-black">Contacto</h2>
              <p className="mt-2 max-w-lg text-sm leading-6 text-muted-foreground">
                Escribe tu consulta y llegará al correo de NotCooked. También puedes usarlo para soporte, propuestas o mejoras.
              </p>
            </div>

            <div className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="contact-name">Nombre</Label>
                  <Input
                    id="contact-name"
                    value={form.name}
                    onChange={(event) => updateField("name", event.target.value)}
                    placeholder="Tu nombre"
                    autoComplete="name"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contact-email">Email</Label>
                  <Input
                    id="contact-email"
                    type="email"
                    value={form.email}
                    onChange={(event) => updateField("email", event.target.value)}
                    placeholder="tu@email.com"
                    autoComplete="email"
                    required
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="contact-subject">Asunto</Label>
                <Input
                  id="contact-subject"
                  value={form.subject}
                  onChange={(event) => updateField("subject", event.target.value)}
                  placeholder="Consulta sobre NotCooked"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="contact-message">Mensaje</Label>
                <Textarea
                  id="contact-message"
                  value={form.message}
                  onChange={(event) => updateField("message", event.target.value)}
                  placeholder="Cuéntanos qué necesitas"
                  className="min-h-32"
                  required
                />
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
                <Button type="button" variant="outline" onClick={() => setIsContactOpen(false)}>
                  Cerrar
                </Button>
                <Button type="submit" disabled={!canSubmit || isSubmitting} className="font-black">
                  {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  Enviar mensaje
                </Button>
              </div>
            </div>
          </form>
        </div>
      ) : null}
    </footer>
  );
}
