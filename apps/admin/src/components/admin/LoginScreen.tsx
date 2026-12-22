"use client";
import { siteUrl } from "@/lib/urls";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { IS_MOCK } from "@/lib/data";
import { DEMO_PASSWORD, handleAuthRedirect, requestPasswordReset, setNewPassword, signIn } from "@/lib/auth";
import { Alert, Button, CheckRow } from "@/components/ds/primitives";
import { TextField } from "@/components/ds/fields";
import { Icon } from "@/components/ds/Icon";
import { isEmail } from "@/lib/validation";
import { ThemeSwitch } from "./Theme";


/**
 * Login do backoffice (PRD 4.1). Supabase Auth quando configurado; no protótipo, senha de demonstração.
 * Mensagem de erro genérica, que não revela se o e-mail existe. Também trata a volta dos links de
 * recuperação de senha e de convite (modo "new": criar a senha).
 */
export function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [show, setShow] = useState(false);
  const [keep, setKeep] = useState(true);
  const [err, setErr] = useState<{ email?: string; pass?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<"login" | "reset" | "sent" | "new">("login");
  const [pass2, setPass2] = useState("");
  useEffect(() => {
    handleAuthRedirect().then((m) => {
      if (m === "new-password") setMode("new");
      if (m === "expired") setErr({ form: "Este link expirou ou já foi usado. Use “Esqueci minha senha” para receber um novo." });
    });
  }, []);
  const [tries, setTries] = useState(0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v: typeof err = {};
    if (mode === "new") {
      if (pass.length < 8) v.pass = "Use pelo menos 8 caracteres.";
      else if (pass !== pass2) v.pass = "As senhas não são iguais.";
      setErr(v);
      if (Object.keys(v).length) return;
      setBusy(true);
      const r = await setNewPassword(pass);
      setBusy(false);
      if (!r.ok) { setErr({ form: r.error }); return; }
      router.push("/");
      return;
    }
    if (!isEmail(email)) v.email = "Informe um e-mail válido.";
    if (mode === "login" && !pass) v.pass = "Informe a senha.";
    setErr(v);
    if (Object.keys(v).length) return;
    setBusy(true);
    if (mode === "reset") { await requestPasswordReset(email); setBusy(false); setMode("sent"); return; }
    if (tries >= 4) { setBusy(false); setErr({ form: "Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo." }); return; }
    const r = await signIn(email, pass);
    setBusy(false);
    if (!r.ok) { setTries((t) => t + 1); setErr({ form: r.error }); return; }
    router.push("/");
  };

  return (
    <div className="login">
      <div className="login__brand" aria-hidden>
        <div className="login__brand-in">
          <p className="login__claim">Gestão do SmartSummit</p>
          <p className="login__sub">Palestrantes, programação, patrocínio, ingressos e camarotes de cada edição, num lugar só.</p>
        </div>
        <svg className="login__art" viewBox="0 0 400 400">
          <circle cx="300" cy="90" r="70" fill="var(--color-dataviz-categorical-03)" opacity=".9" />
          <path d="M120 180 L200 260 L120 340 L40 260 Z" fill="var(--color-purple-500)" opacity=".85" />
          <circle cx="300" cy="300" r="70" fill="none" stroke="var(--color-dataviz-categorical-03)" strokeWidth="28" opacity=".7" />
          <path d="M210 40 L260 100 L210 160 L190 160 L240 100 L190 40 Z" fill="#fff" opacity=".9" />
        </svg>
      </div>
      <main className="login__main">
        <form className="login__card" onSubmit={submit} noValidate>
          <div className="stack" style={{ gap: "var(--space-200)" }}>
            <h1 className="ds-text-backoffice-heading-lg">{mode === "login" ? "Entrar no backoffice" : mode === "reset" ? "Redefinir senha" : mode === "new" ? "Crie a sua senha" : "Confira o seu e-mail"}</h1>
            <p className="ds-text-backoffice-body-md muted">
              {mode === "login" ? "Use o e-mail e a senha do seu acesso. Novos acessos são criados por convite do administrador."
                : mode === "reset" ? "Informe o e-mail do seu acesso. Enviamos um link para criar uma nova senha."
                : mode === "new" ? "Defina a senha que você vai usar para entrar no backoffice."
                : <>Se <b>{email}</b> tiver acesso, você vai receber um link para criar uma nova senha em alguns minutos.</>}
            </p>
          </div>
          {err.form && <Alert tone="critical" title={err.form} />}
          {mode === "new" && (
            <>
              <TextField label="Nova senha" type={show ? "text" : "password"} autoComplete="new-password" value={pass} onChange={setPass} error={err.pass} help="Pelo menos 8 caracteres."
                suffix={<button type="button" className="ib" onClick={() => setShow((s) => !s)} aria-label={show ? "Ocultar senha" : "Mostrar senha"} aria-pressed={show}><Icon name={show ? "eye-slash" : "eye"} /></button>} />
              <TextField label="Repita a senha" type={show ? "text" : "password"} autoComplete="new-password" value={pass2} onChange={setPass2} />
              <Button variant="primary" type="submit" loading={busy} className="login__submit">Salvar senha e entrar</Button>
            </>
          )}
          {mode !== "sent" && mode !== "new" && (
            <>
              <TextField label="E-mail" type="email" autoComplete="username" value={email} onChange={setEmail} error={err.email} placeholder="nome@investsmart.com.br" autoFocus />
              {mode === "login" && (
                <TextField label="Senha" type={show ? "text" : "password"} autoComplete="current-password" value={pass} onChange={setPass} error={err.pass}
                  suffix={<button type="button" className="ib" onClick={() => setShow((s) => !s)} aria-label={show ? "Ocultar senha" : "Mostrar senha"} aria-pressed={show}><Icon name={show ? "eye-slash" : "eye"} /></button>} />
              )}
              {mode === "login" && (
                <div className="row-g" style={{ justifyContent: "space-between" }}>
                  <CheckRow checked={keep} onChange={setKeep} label="Manter conectado" />
                  <button type="button" className="link ds-text-backoffice-label-md" onClick={() => { setErr({}); setMode("reset"); }}>Esqueci minha senha</button>
                </div>
              )}
              <Button variant="primary" type="submit" loading={busy} className="login__submit">{mode === "login" ? "Entrar" : "Enviar link"}</Button>
            </>
          )}
          {mode !== "login" && mode !== "new" && <button type="button" className="link ds-text-backoffice-label-md row-g" style={{ gap: "var(--space-100)", width: "fit-content" }} onClick={() => { setErr({}); setMode("login"); }}><Icon name="arrow-left" size={16} />Voltar para o login</button>}
          {IS_MOCK && <div className="login__demo ds-text-backoffice-body-sm">
            <Icon name="info" size={16} />
            <span>Protótipo: use <b>ana.ribeiro@exemplo.com</b> e a senha <b>{DEMO_PASSWORD}</b>. <button type="button" className="link" onClick={() => { setEmail("ana.ribeiro@exemplo.com"); setPass(DEMO_PASSWORD); setMode("login"); setErr({}); }}>Preencher</button></span>
          </div>}
        </form>
        <div className="login__theme"><ThemeSwitch /></div>
        <a href={siteUrl("/")} className="link ds-text-backoffice-label-md row-g login__back"><Icon name="arrow-left" size={16} />Ir para o site do evento</a>
      </main>
    </div>
  );
}
