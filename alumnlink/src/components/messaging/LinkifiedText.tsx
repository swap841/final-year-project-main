/**
 * FILE: src/components/messaging/LinkifiedText.tsx
 * PURPOSE: Renders plain text as React text nodes, turning only safeUrl-approved http(s) URLs into external links.
 * TYPE: component
 * CALLED BY: components/messaging/ChatWindow.tsx
 * CALLS: lib/url-safety → safeUrl/EXTERNAL_LINK_PROPS
 * EXPORTS: LinkifiedText
 * CONTROL FLOW: split by URL regex → safe? <a> : text (React escapes everything; no innerHTML)
 * SIZE: small
 */
import { EXTERNAL_LINK_PROPS, safeUrl } from '@/lib/url-safety';

const URL_RE = /(https?:\/\/[^\s<>"']+)/g;

export function LinkifiedText({ text }: { text: string }) {
  return (
    <>
      {text.split(URL_RE).map((part, i) => {
        const href = i % 2 === 1 ? safeUrl(part) : null;
        return href ? <a key={i} href={href} {...EXTERNAL_LINK_PROPS} className="underline underline-offset-2">{part}</a> : <span key={i}>{part}</span>;
      })}
    </>
  );
}
