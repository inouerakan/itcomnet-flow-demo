export type HeaderOptions = { isDev: boolean; isHttps: boolean };
export type Header = { key: string; value: string };

export declare function contentSecurityPolicy(options: HeaderOptions): string;
export declare function securityHeaders(options: HeaderOptions): Header[];
export declare const privateAreaHeaders: Header[];
export declare const portalCacheHeaders: Header[];
