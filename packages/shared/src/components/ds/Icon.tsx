import { ICONS, type IconName } from "./icons-data";

/** Sprite único com todos os ícones (DS: "o sprite vai embutido na página"). */
export function IconSprite() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      {Object.entries(ICONS).map(([name, inner]) => (
        <symbol key={name} id={`i-${name}`} viewBox="0 0 256 256" dangerouslySetInnerHTML={{ __html: inner }} />
      ))}
    </svg>
  );
}

type Props = { name: IconName; size?: 16 | 20 | 32; className?: string; label?: string; style?: React.CSSProperties };

/** Ícone Phosphor Regular via sprite. Classe `i` do HubSmart (20), `i--16`, `i--32`. */
export function Icon({ name, size = 20, className = "", label, style }: Props) {
  const cls = ["i", size === 16 ? "i--16" : size === 32 ? "i--32" : "", className].filter(Boolean).join(" ");
  return (
    <svg className={cls} style={style} aria-hidden={label ? undefined : true} aria-label={label} role={label ? "img" : undefined}>
      <use href={`#i-${name}`} />
    </svg>
  );
}

export type { IconName };
