import { createContext } from 'preact';
import type { CatalogPageData } from './catalog';

export const CatalogData = createContext<CatalogPageData | undefined>(undefined);
