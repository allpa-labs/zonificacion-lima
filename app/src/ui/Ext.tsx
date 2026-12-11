import type { ReactNode } from 'react';

/** External link that opens in a new tab, as every link in the old page did. */
export const Ext = ({ href, className, children }: { href: string; className?: string; children: ReactNode }) => (
  <a className={className} href={href} target="_blank" rel="noopener">{children}</a>
);
