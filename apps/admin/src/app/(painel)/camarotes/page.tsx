"use client";
import { useState } from "react";
import { db } from "@/lib/data";
import type { Booth } from "@/lib/data/types";
import { useCollection } from "@/lib/use-collection";
import { EVENT_ID } from "@/components/admin/AdminContext";
import { DataTable } from "@/components/ds/DataTable";
import { Alert, Button, KpiPanel, PageHeader, Panel, Segmented } from "@/components/ds/primitives";
import { Drawer, useToast } from "@/components/ds/overlays";
import { Select, TextArea, TextField } from "@/components/ds/fields";
import { StatusTag, statusLabel } from "@/components/admin/status";
import { Icon } from "@/components/ds/Icon";
import { brl, brlShort, dateBR, num, TODAY } from "@/lib/format";
import { downloadCsv } from "@/lib/csv";

const SECTORS: Booth["sector"][] = ["Mezanino A", "Mezanino B"];

export default function BoothsPage() {
  const toast = useToast();
  const b = useCollection(db.booths, { eventId: EVENT_ID });
  const [sel, setSel] = useState<Booth | null>(null);
  const [view, setView] = useState<"mapa" | "lista">("mapa");
  const [err, setErr] = useState("");
  const sold = b.items.filter((x) => x.status === "vendido");
  const seats = b.items.reduce((a, x) => a + x.capacity, 0);
  const soldSeats = sold.reduce((a, x) => a + x.capacity, 0);
  const save = async () => {
    if (!sel) return;
    if (sel.status !== "disponivel" && !sel.company) return setErr("Informe a empresa compradora para reservar ou vender.");
    await b.update(sel.id, sel.status === "disponivel" ? { ...sel, buyer: undefined, company: undefined, contact: undefined, saleDate: undefined, payment: undefined } : { ...sel, saleDate: sel.status === "vendido" ? sel.saleDate ?? TODAY : sel.saleDate });
    toast(`Camarote ${sel.code}: ${statusLabel(sel.status).toLowerCase()}.`, { icon: "check-circle" });
    setSel(null);
  };
  return (
    <>
      <PageHeader crumbs={[{ label: "Comercial" }, { label: "Camarotes" }]} title="Camarotes" description="Disponibilidade, reservas e vendas dos camarotes da edição."
        actions={<><Segmented label="Visualização" fit value={view} onChange={setView} items={[{ value: "mapa", label: "Mapa", icon: "squares-four" }, { value: "lista", label: "Lista", icon: "list" }]} />
          <Button className="hide-sm" icon="download-simple" onClick={() => { downloadCsv("camarotes-2027.csv", ["Camarote", "Setor", "Lugares", "Valor", "Situação", "Empresa", "Contato", "Data", "Pagamento"], b.items.map((x) => [x.code, x.sector, x.capacity, x.price, statusLabel(x.status), x.company, x.contact, x.saleDate ? dateBR(x.saleDate) : "", x.payment])); toast("Camarotes exportados."); }}>Exportar</Button></>} />
      <KpiPanel loading={b.loading} items={[
        { label: "Vendidos", value: `${sold.length} de ${b.items.length}`, hint: brlShort(sold.reduce((a, x) => a + x.price, 0)) },
        { label: "Reservados", value: num(b.items.filter((x) => x.status === "reservado").length), hint: brlShort(b.items.filter((x) => x.status === "reservado").reduce((a, x) => a + x.price, 0)) + " a confirmar" },
        { label: "Disponíveis", value: num(b.items.filter((x) => x.status === "disponivel").length), hint: brlShort(b.items.filter((x) => x.status === "disponivel").reduce((a, x) => a + x.price, 0)) + " em estoque" },
        { label: "Ocupação de lugares", value: `${Math.round((soldSeats / Math.max(1, seats)) * 100)}%`, hint: `${num(soldSeats)} de ${num(seats)} lugares` },
      ]} />
      {view === "mapa" ? (
        <Panel title="Mapa de camarotes" description="Clique num camarote para reservar, vender ou liberar." actions={<span className="row-g ds-text-backoffice-body-sm"><StatusTag status="disponivel" /><StatusTag status="reservado" /><StatusTag status="vendido" /></span>}>
          <div className="bmap">
            <div className="stagebar ds-text-backoffice-label-sm">PALCO PRINCIPAL</div>
            {SECTORS.map((sec) => (
              <div className="bmap__sector" key={sec}>
                <h3 className="ds-text-backoffice-heading-sm">{sec}</h3>
                <div className="bmap__row">
                  {b.items.filter((x) => x.sector === sec).map((x) => (
                    <button key={x.id} type="button" className="booth" data-s={x.status} aria-pressed={sel?.id === x.id} onClick={() => { setErr(""); setSel({ ...x }); }}
                      aria-label={`Camarote ${x.code}, ${statusLabel(x.status)}${x.company ? `, ${x.company}` : ""}`}>
                      <span className="booth__top"><span className="ds-text-backoffice-heading-md">{x.code}</span><span className="ds-text-backoffice-body-sm muted row-g" style={{ gap: "var(--space-100)" }}><Icon name="users" size={16} />{x.capacity}</span></span>
                      <span className="ds-text-backoffice-body-sm ellipsis">{x.company ?? "Livre"}</span>
                      <span className="ds-text-backoffice-label-sm">{statusLabel(x.status)} · {brlShort(x.price)}</span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Panel>
      ) : (
        <DataTable label="Camarotes" rows={b.items} loading={b.loading} onRowClick={(x) => { setErr(""); setSel({ ...x }); }} columns={[
          { key: "c", header: "Camarote", width: 110, sortValue: (x) => x.code, render: (x) => <b style={{ fontWeight: 500 }}>{x.code}</b> },
          { key: "s", header: "Setor", sortValue: (x) => x.sector, render: (x) => x.sector },
          { key: "l", header: "Lugares", num: true, width: 96, render: (x) => x.capacity },
          { key: "v", header: "Valor", num: true, width: 130, sortValue: (x) => x.price, render: (x) => brl(x.price) },
          { key: "e", header: "Empresa", render: (x) => x.company ?? <span className="muted">—</span> },
          { key: "d", header: "Data da venda", width: 130, render: (x) => (x.saleDate ? dateBR(x.saleDate) : "—"), hideOnMobile: true },
          { key: "st", header: "Situação", width: 136, sortValue: (x) => x.status, render: (x) => <StatusTag status={x.status} /> },
        ]} />
      )}
      <Drawer open={!!sel} onClose={() => setSel(null)} title={sel ? `Camarote ${sel.code}` : ""} subtitle={sel ? `${sel.sector} · ${sel.capacity} lugares · ${brl(sel.price)}` : ""}
        footer={<><Button variant="tertiary" onClick={() => setSel(null)}>Cancelar</Button><Button variant="primary" onClick={save}>Salvar camarote</Button></>}>
        {sel && <>
          {err && <Alert tone="critical" title="Falta informação">{err}</Alert>}
          <Segmented label="Situação" value={sel.status} onChange={(v) => setSel({ ...sel, status: v })} items={(["disponivel", "reservado", "vendido"] as const).map((v) => ({ value: v, label: statusLabel(v) }))} />
          {sel.status !== "disponivel" ? <>
            <div className="fgrid fgrid--2">
              <TextField label="Empresa" value={sel.company ?? ""} onChange={(v) => setSel({ ...sel, company: v, buyer: v })} />
              <TextField label="Contato" optional value={sel.contact ?? ""} onChange={(v) => setSel({ ...sel, contact: v })} />
              <TextField label="Valor" prefix="R$" value={sel.price.toLocaleString("pt-BR")} onChange={(v) => setSel({ ...sel, price: Number(v.replace(/\D/g, "")) })} inputMode="numeric" />
              <TextField label="Data da venda" optional type="date" value={sel.saleDate ?? ""} onChange={(v) => setSel({ ...sel, saleDate: v })} />
              <Select label="Forma de pagamento" optional value={sel.payment ?? ""} onChange={(v) => setSel({ ...sel, payment: v as Booth["payment"] })} options={["Pix", "Boleto", "Cartão", "Transferência"].map((p) => ({ value: p, label: p }))} />
              <TextField label="Lugares" value={sel.capacity} onChange={(v) => setSel({ ...sel, capacity: Number(v.replace(/\D/g, "")) })} inputMode="numeric" />
            </div>
            <TextArea label="Observações" optional value={sel.notes ?? ""} onChange={(v) => setSel({ ...sel, notes: v })} max={300} />
          </> : <Alert tone="info" title="Camarote livre">Escolha Reservado ou Vendido para registrar o comprador. Ao liberar, os dados do comprador são apagados.</Alert>}
        </>}
      </Drawer>
    </>
  );
}
