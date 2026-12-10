import { forwardRef, type AnchorHTMLAttributes } from "react";
import { navigate, toHash } from "./navigation";

type Props = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; prefetch?: boolean };
/** Shim de next/link: links internos viram rotas no hash; externos seguem normais. */
const Link = forwardRef<HTMLAnchorElement, Props>(function Link({ href, onClick, prefetch: _p, ...rest }, ref) {
  const external = /^(https?:|mailto:|tel:)/.test(href);
  if (external) return <a ref={ref} href={href} onClick={onClick} {...rest} />;
  return (
    <a ref={ref} href={toHash(href)} {...rest} target={undefined}
      onClick={(e) => { onClick?.(e); if (e.defaultPrevented || e.metaKey || e.ctrlKey) return; e.preventDefault(); navigate(href); }} />
  );
});
export default Link;
