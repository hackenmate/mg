// Copia el runtime WASM de MediaPipe a public/ para servirlo localmente.
// Se ejecuta automáticamente en `npm install` (postinstall).
import { cpSync, mkdirSync } from "node:fs";

mkdirSync("public/mediapipe/wasm", { recursive: true });
cpSync("node_modules/@mediapipe/tasks-vision/wasm", "public/mediapipe/wasm", { recursive: true });
console.log("MediaPipe WASM copiado a public/mediapipe/wasm");
