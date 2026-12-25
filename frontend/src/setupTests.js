import { TextEncoder, TextDecoder } from "util";

// React Router expects these Web APIs in the Jest DOM.
Object.assign(globalThis, { TextEncoder, TextDecoder });
