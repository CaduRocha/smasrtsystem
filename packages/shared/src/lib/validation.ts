/** Máscaras e validações de formulário (usadas no site e no backoffice). */
export const onlyDigits = (v: string) => v.replace(/\D/g, "");

export const formatCpf = (v: string) => {
  const d = onlyDigits(v).slice(0, 11);
  return d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
};

/** CPF com dígitos verificadores válidos. */
export const isCpf = (v: string) => {
  const d = onlyDigits(v);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(d[i]) * (len + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
};

export const formatPhone = (v: string) => {
  const d = onlyDigits(v).slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};
export const isPhone = (v: string) => [10, 11].includes(onlyDigits(v).length);
export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) && v.length <= 254;

/** Limites do pré-cadastro de palestrante (PRD 7.1). */
export const SPEAKER_LIMITS = { fullName: 120, name: 40, role: 80, company: 80, bioMin: 50, bio: 500, email: 254 } as const;
export const PHOTO_RULES = { maxMB: 5, minPx: 800, types: ["image/jpeg", "image/png", "image/webp"] } as const;

/** Valida a foto (tipo, tamanho, dimensões e formato quadrado). Resolve com o object URL ou rejeita com a mensagem. */
export function checkPhoto(file: File): Promise<{ url: string; w: number; h: number }> {
  return new Promise((resolve, reject) => {
    if (!(PHOTO_RULES.types as readonly string[]).includes(file.type)) return reject("Envie a foto em JPG, PNG ou WebP.");
    if (file.size > PHOTO_RULES.maxMB * 1024 * 1024) return reject(`A foto tem ${(file.size / 1048576).toFixed(1).replace(".", ",")} MB. O limite é ${PHOTO_RULES.maxMB} MB.`);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth, h = img.naturalHeight;
      if (Math.min(w, h) < PHOTO_RULES.minPx) { URL.revokeObjectURL(url); reject(`A foto tem ${w} × ${h} px. Use no mínimo ${PHOTO_RULES.minPx} × ${PHOTO_RULES.minPx} px.`); }
      // só fotos quadradas (tolera 1% de diferença, de arredondamento ao recortar)
      else if (Math.abs(w - h) > Math.max(w, h) * 0.01) { URL.revokeObjectURL(url); reject(`A foto precisa ser quadrada (largura igual à altura). Esta tem ${w} × ${h} px: recorte em formato quadrado no celular ou computador e envie de novo.`); }
      else resolve({ url, w, h });
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject("Não foi possível ler essa imagem. Tente outro arquivo."); };
    img.src = url;
  });
}
