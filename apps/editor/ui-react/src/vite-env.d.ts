/// <reference types="vite/client" />

declare const __APP_VERSION__: string;

declare module "*.css";

// eslint-disable-next-line vars-on-top -- ambient global declaration
declare var __noteHarborPerformanceRows: Set<number> | undefined;
