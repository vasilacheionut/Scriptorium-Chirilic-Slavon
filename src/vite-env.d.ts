/// <reference types="vite/client" />

declare module 'piper-phonemize-wasm' {
  export function createPiperPhonemize(moduleArg?: Record<string, unknown>): Promise<{
    callMain: (args: string[]) => number;
  }>;
}
