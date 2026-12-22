"use client";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Icon } from "./Icon";
import { Button, Checkbox, Empty, SkeletonRows, cx } from "./primitives";

export type Column<T> = {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number;
  num?: boolean;
  width?: number | string;
  hideOnMobile?: boolean;
  /** Título do cartão no celular. Sem indicação, vale a primeira coluna. */
  mobileTitle?: boolean;
};

/**
 * Tabela do HubSmart: toolbar (busca + até 3 selects + ações), ordenação no cabeçalho,
 * seleção com barra de lote, paginação, skeleton e estado vazio.
 * Os filtros ficam com a tela (ela entrega as linhas já filtradas).
 */
export function DataTable<T extends { id: string }>({
  rows, columns, loading, toolbar, toolbarRight, onRowClick, selectable, bulk, pageSize = 10, empty, defaultSort, label, compact, rowClass, className,
}: {
  rows: T[]; columns: Column<T>[]; loading?: boolean; toolbar?: ReactNode; toolbarRight?: ReactNode; onRowClick?: (r: T) => void;
  selectable?: boolean; bulk?: (ids: string[], clear: () => void) => ReactNode; pageSize?: number;
  empty?: { title: string; text: string; action?: ReactNode }; defaultSort?: { key: string; dir: "asc" | "desc" }; label: string; compact?: boolean;
  rowClass?: (r: T) => string | undefined;
  className?: string;
}) {
  const [sort, setSort] = useState(defaultSort);
  const [page, setPage] = useState(1);
  const [sel, setSel] = useState<string[]>([]);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sortValue) return rows;
    const f = col.sortValue;
    return [...rows].sort((a, b) => {
      const va = f(a), vb = f(b);
      const r = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb), "pt-BR");
      return sort.dir === "asc" ? r : -r;
    });
  }, [rows, sort, columns]);

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  useEffect(() => { if (page > pages) setPage(1); }, [pages, page]);
  useEffect(() => { setPage(1); }, [rows.length]);
  const view = sorted.slice((page - 1) * pageSize, page * pageSize);
  const allOn = view.length > 0 && view.every((r) => sel.includes(r.id));
  const someOn = view.some((r) => sel.includes(r.id));

  const titleKey = (columns.find((c) => c.mobileTitle) ?? columns[0])?.key;

  const toggleSort = (key: string) =>
    setSort((s) => (s?.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" }));

  return (
    <section className="panel ds-text-backoffice-body-md" aria-label={label}>
      {selectable && sel.length > 0 ? (
        <div className="toolbar toolbar--sel">
          <div className="toolbar__l"><span className="ds-text-backoffice-label-md" style={{ color: "var(--color-primary-text)" }}>{sel.length} {sel.length === 1 ? "selecionado" : "selecionados"}</span></div>
          <div className="toolbar__r">
            {bulk?.(sel, () => setSel([]))}
            <Button variant="tertiary" size="sm" onClick={() => setSel([])}>Cancelar</Button>
          </div>
        </div>
      ) : (toolbar || toolbarRight) ? (
        <div className="toolbar">
          <div className="toolbar__l">{toolbar}</div>
          <div className="toolbar__r">{toolbarRight}</div>
        </div>
      ) : null}
      <div className="tbl-scroll">
        <table className={cx("tbl tbl--cards", compact && "tbl--compact", className)}>
          <colgroup>
            {selectable && <col style={{ width: 48 }} />}
            {columns.map((c) => <col key={c.key} style={{ width: c.width }} className={c.hideOnMobile ? "hide-sm" : undefined} />)}
          </colgroup>
          <thead>
            <tr>
              {selectable && (
                <th className="chk">
                  <Checkbox label="Selecionar todos" checked={allOn ? true : someOn ? "mixed" : false}
                    onChange={(v) => setSel((s) => (v ? Array.from(new Set([...s, ...view.map((r) => r.id)])) : s.filter((id) => !view.some((r) => r.id === id))))} />
                </th>
              )}
              {columns.map((c) => (
                <th key={c.key} className={cx("ds-text-backoffice-heading-sm", c.num && "num", c.hideOnMobile && "hide-sm")}
                  aria-sort={sort?.key === c.key ? (sort.dir === "asc" ? "ascending" : "descending") : c.sortValue ? "none" : undefined}>
                  {c.sortValue ? (
                    <button type="button" className="sortbtn" onClick={() => toggleSort(c.key)}>
                      {c.header}
                      <Icon name={sort?.key === c.key ? (sort.dir === "asc" ? "arrow-up" : "arrow-down") : "caret-up-down"} />
                    </button>
                  ) : c.header ? c.header : <span className="sr">Ações</span>}
                </th>
              ))}
            </tr>
          </thead>
          {!loading && (
            <tbody>
              {view.map((r) => (
                <tr key={r.id} className={cx(sel.includes(r.id) && "is-selected", onRowClick && "is-click", rowClass?.(r))} onClick={onRowClick ? () => onRowClick(r) : undefined}>
                  {selectable && (
                    <td className="chk">
                      <Checkbox label="Selecionar linha" checked={sel.includes(r.id)} onChange={(v) => setSel((s) => (v ? [...s, r.id] : s.filter((x) => x !== r.id)))} />
                    </td>
                  )}
                  {columns.map((c) => (
                    <td key={c.key} data-label={c.header || undefined} className={cx(c.num && "num", c.hideOnMobile && "hide-sm", c.key === titleKey && "is-title", !c.header && "is-actions")}>{c.render(r)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          )}
        </table>
      </div>
      {loading && <SkeletonRows rows={Math.min(pageSize, 6)} cols={Math.min(columns.length, 5)} />}
      {!loading && rows.length === 0 && (
        <Empty title={empty?.title ?? "Nenhum resultado para os filtros"} text={empty?.text ?? "Revise a busca ou limpe os filtros."} action={empty?.action} />
      )}
      {!loading && rows.length > 0 && (
        <div className="pager">
          <div className="pager__l"><span className="muted">{(page - 1) * pageSize + 1}–{Math.min(page * pageSize, rows.length)} de {rows.length}</span></div>
          <div className="pager__r">
            <button type="button" className="pg" disabled={page === 1} aria-label="Página anterior" onClick={() => setPage((p) => p - 1)}><Icon name="caret-left" /></button>
            {Array.from({ length: pages }).slice(0, 7).map((_, i) => (
              <button key={i} type="button" className="pg" aria-current={page === i + 1 ? "page" : undefined} onClick={() => setPage(i + 1)}>{i + 1}</button>
            ))}
            {pages > 7 && <span className="muted pg">…</span>}
            <button type="button" className="pg" disabled={page === pages} aria-label="Próxima página" onClick={() => setPage((p) => p + 1)}><Icon name="caret-right" /></button>
          </div>
        </div>
      )}
    </section>
  );
}

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="ctrl ctrl--sm search-sm ds-text-backoffice-body-md">
      <Icon name="magnifying-glass" size={16} className="muted" />
      <span className="sr">{placeholder}</span>
      <input placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
      {value && <button type="button" className="ib" aria-label="Limpar busca" onClick={() => onChange("")}><Icon name="x" size={16} /></button>}
    </label>
  );
}

export const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export const matchText = (q: string, ...fields: (string | undefined)[]) => !q || fields.some((f) => f && norm(f).includes(norm(q)));
