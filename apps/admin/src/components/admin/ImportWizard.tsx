"use client";
import { useMemo, useState } from "react";
import { Modal } from "@/components/ds/overlays";
import { Alert, Button, Tag, cx } from "@/components/ds/primitives";
import { Select, UploadField } from "@/components/ds/fields";
import { Icon } from "@/components/ds/Icon";
import { num } from "@/lib/format";
import { IS_MOCK } from "@/lib/data";
import { readSpreadsheet, suggestMap } from "@/lib/spreadsheet";

export type ImportRowStatus = "novo" | "atualizar" | "duplicado" | "erro";
export type ImportConfig = {
  entity: string;
  fields: { key: string; label: string; required?: boolean }[];
  /** Exemplo do protótipo ("Usar arquivo de exemplo"): só aparece sem banco conectado. */
  sampleFile: string;
  sourceColumns: string[];
  /** Colunas conhecidas → campo (ex.: exportação da Sympla). Colunas novas são sugeridas pelo nome do campo. */
  autoMap: Record<string, string>;
  sampleRows: Record<string, string>[];
  /** Campo usado para achar linhas repetidas dentro do próprio arquivo. */
  dupKey: string;
  classify: (row: Record<string, string>) => { status: Exclude<ImportRowStatus, "duplicado">; message?: string };
  onConfirm: (rows: Record<string, string>[], mode: "criar-e-atualizar" | "so-criar", meta: ImportMeta) => Promise<{ created: number; updated: number }>;
};

export type ImportMeta = { fileName: string; total: number; duplicates: number; errors: number };

const STEPS = ["Arquivo", "Colunas", "Validação", "Concluído"];
const TONE = { novo: "success", atualizar: "info", duplicado: "caution", erro: "critical" } as const;
const LABEL = { novo: "Novo", atualizar: "Atualiza existente", duplicado: "Duplicado no arquivo", erro: "Erro" } as const;

/**
 * Importação reutilizável (PRD §17): upload → mapeamento → pré-visualização com validação
 * e duplicidades → confirmação. Nada é gravado sem confirmar.
 * Lê o arquivo de verdade (XLSX ou CSV). No protótipo há também um arquivo de exemplo.
 */
export function ImportWizard({ open, onClose, config }: { open: boolean; onClose: () => void; config: ImportConfig }) {
  const [step, setStep] = useState(0);
  const [file, setFile] = useState("");
  const [cols, setCols] = useState<string[]>([]);
  const [data, setData] = useState<Record<string, string>[]>([]);
  const [readErr, setReadErr] = useState("");
  const [map, setMap] = useState<Record<string, string>>(config.autoMap);
  const pick = async (f: File) => {
    setReadErr("");
    try {
      const p = await readSpreadsheet(f);
      setFile(f.name); setCols(p.columns); setData(p.rows); setMap(suggestMap(p.columns, config.autoMap, config.fields));
    } catch (e) { setFile(""); setReadErr(e instanceof Error ? e.message : "Não deu para ler a planilha."); }
  };
  const useSample = () => { setFile(config.sampleFile); setCols(config.sourceColumns); setData(config.sampleRows); setMap(config.autoMap); setReadErr(""); };
  const [mode, setMode] = useState<"criar-e-atualizar" | "so-criar">("criar-e-atualizar");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ created: number; updated: number } | null>(null);

  const mapped = useMemo(() => data.map((r) => {
    const o: Record<string, string> = {};
    for (const [col, key] of Object.entries(map)) if (key) o[key] = r[col] ?? "";
    return o;
  }), [data, map]);
  const checked = useMemo(() => {
    const seen = new Set<string>();
    return mapped.map((r) => {
      const k = (r[config.dupKey] ?? "").toLowerCase();
      if (k && seen.has(k)) return { row: r, status: "duplicado" as ImportRowStatus, message: "Linha repetida no arquivo." };
      if (k) seen.add(k);
      return { row: r, ...config.classify(r) } as { row: Record<string, string>; status: ImportRowStatus; message?: string };
    });
  }, [mapped, config]);
  const count = (s: ImportRowStatus) => checked.filter((c) => c.status === s).length;
  const missing = config.fields.filter((f) => f.required && !Object.values(map).includes(f.key));

  const reset = () => { setStep(0); setFile(""); setCols([]); setData([]); setReadErr(""); setResult(null); setMap(config.autoMap); };
  const close = () => { onClose(); setTimeout(reset, 200); };
  const confirm = async () => {
    setBusy(true);
    const rows = checked.filter((c) => c.status === "novo" || (mode === "criar-e-atualizar" && c.status === "atualizar")).map((c) => c.row);
    const r = await config.onConfirm(rows, mode, { fileName: file, total: checked.length, duplicates: count("duplicado"), errors: count("erro") });
    setResult(r);
    setBusy(false);
    setStep(3);
  };

  return (
    <Modal open={open} onClose={close} title={`Importar ${config.entity}`} width="lg"
      footer={
        step === 3 ? <Button variant="primary" onClick={close}>Concluir</Button> : <>
          {step > 0 && <Button variant="secondary" icon="arrow-left" onClick={() => setStep((s) => s - 1)}>Voltar</Button>}
          <Button variant="tertiary" onClick={close}>Cancelar</Button>
          {step === 0 && <Button variant="primary" iconRight="arrow-right" disabled={!file} onClick={() => setStep(1)}>Seguir</Button>}
          {step === 1 && <Button variant="primary" iconRight="arrow-right" disabled={missing.length > 0} onClick={() => setStep(2)}>Validar dados</Button>}
          {step === 2 && <Button variant="primary" loading={busy} onClick={confirm}>Importar {num(count("novo") + (mode === "criar-e-atualizar" ? count("atualizar") : 0))} registros</Button>}
        </>
      }>
      <ol className="imp-steps ds-text-backoffice-body-sm" aria-label="Etapas">
        {STEPS.map((s, i) => (
          <li key={s} className={cx("imp-step", i === step && "is-on", i < step && "is-done")} aria-current={i === step ? "step" : undefined}>
            <span className="step__c ds-text-backoffice-label-sm">{i < step ? <Icon name="check" /> : i + 1}</span>{s}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <>
          <UploadField label="Planilha" help="XLSX ou CSV, até 10 MB. A primeira linha deve ter os nomes das colunas." accept=".xlsx,.csv" fileName={file} onPick={pick} error={readErr} />
          {file && <p className="ds-text-backoffice-body-sm muted">{num(data.length)} linhas e {cols.length} colunas encontradas.</p>}
          {IS_MOCK && <div className="row-g">
            <span className="muted ds-text-backoffice-body-sm">Sem arquivo à mão?</span>
            <Button variant="tertiary" size="sm" icon="file-text" onClick={useSample}>Usar arquivo de exemplo</Button>
          </div>}
        </>
      )}

      {step === 1 && (
        <>
          <p className="muted">Encontramos {cols.length} colunas em <span className="code">{file}</span>. Confira para qual campo cada uma vai.</p>
          <div className="mapgrid">
            <span className="ds-text-backoffice-heading-sm muted">Coluna da planilha</span><span />
            <span className="ds-text-backoffice-heading-sm muted">Campo no sistema</span>
            {cols.map((col) => (
              <div key={col} style={{ display: "contents" }}>
                <span className="code ds-text-backoffice-code-sm">{col}</span>
                <Icon name="arrow-right" size={16} />
                <Select label={`Campo para ${col}`} hideLabel size="sm" value={map[col] ?? ""} placeholder="Ignorar coluna"
                  options={[{ value: "", label: "Ignorar coluna" }, ...config.fields.map((f) => ({ value: f.key, label: f.label + (f.required ? "" : " (opcional)") }))]}
                  onChange={(v) => setMap((m) => ({ ...m, [col]: v }))} />
              </div>
            ))}
          </div>
          {missing.length > 0 && <Alert tone="critical" title="Faltam campos obrigatórios">Mapeie: {missing.map((m) => m.label).join(", ")}.</Alert>}
        </>
      )}

      {step === 2 && (
        <>
          <div className="row-g">
            <Tag tone="success">{count("novo")} novos</Tag>
            <Tag tone="info">{count("atualizar")} atualizam existentes</Tag>
            <Tag tone="caution">{count("duplicado")} duplicados ignorados</Tag>
            <Tag tone="critical">{count("erro")} com erro</Tag>
          </div>
          {count("atualizar") > 0 && (
            <Alert tone="warning" title={`${count("atualizar")} registros já existem`}>
              <span>Escolha se eles devem ser atualizados. Nada é sobrescrito sem a sua confirmação.</span>
              <div className="radios" role="radiogroup" aria-label="O que fazer com os existentes">
                <button type="button" className="radio" role="radio" aria-checked={mode === "criar-e-atualizar"} onClick={() => setMode("criar-e-atualizar")}><span className="radio__c" />Criar novos e atualizar existentes</button>
                <button type="button" className="radio" role="radio" aria-checked={mode === "so-criar"} onClick={() => setMode("so-criar")}><span className="radio__c" />Só criar novos</button>
              </div>
            </Alert>
          )}
          <div className="panel tbl-scroll">
            <table className="tbl tbl--compact">
              <thead><tr>
                <th className="ds-text-backoffice-heading-sm" style={{ width: 180 }}>Resultado</th>
                {config.fields.filter((f) => Object.values(map).includes(f.key)).slice(0, 4).map((f) => <th key={f.key} className="ds-text-backoffice-heading-sm">{f.label}</th>)}
              </tr></thead>
              <tbody>
                {checked.map((c, i) => (
                  <tr key={i}>
                    <td title={c.message}><Tag tone={TONE[c.status]}>{LABEL[c.status]}</Tag></td>
                    {config.fields.filter((f) => Object.values(map).includes(f.key)).slice(0, 4).map((f) => <td key={f.key}>{c.row[f.key] || <span className="muted">—</span>}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {checked.filter((c) => c.status === "erro").map((c, i) => (
            <p key={i} className="ds-text-backoffice-body-sm row-g" style={{ color: "var(--color-critical-text)" }}><Icon name="warning-circle" size={16} />{c.message}</p>
          ))}
        </>
      )}

      {step === 3 && result && (
        <Alert tone="success" title="Importação concluída">
          {num(result.created)} criados e {num(result.updated)} atualizados a partir de <span className="code">{file}</span>. A importação foi registrada no histórico.
        </Alert>
      )}
    </Modal>
  );
}
