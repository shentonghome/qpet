import * as shared from '../shared/catalog.js';
export const catalog=globalThis.QPetCatalog || shared.default;
export const family=id=>catalog.byId[id]?.family || id;
export const isDog=id=>catalog.byId[id]?.species==='dog';
