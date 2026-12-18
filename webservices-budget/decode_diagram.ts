import { inflateSync } from "node:zlib";

// dit is geen deel van het project,
// maar een test om te kijken hoe we van token terug 
// naar diagram kunnen gaan

// benodigden:
// globaal nodejs, powershell -> pnpm install nodejs
// devdependency ts-node uit root project, terminal pnpm install --save-dev ts-node

//executie:
// pnpm exec ts-node 'PATH NAAR'/decode_diagram.ts

const input = `eNptUMuOwjAMvPsrcibqgV9YvmFP1SoyiYFIea2TgPh7knZTlRUnezyjGdvzKfoUA4XyAwc9emUNBPQEHkO9oC6VieES2auOIkMxST2wlAy5QbwSMHrIiciAxkzqHl1tBiHaBhzdySlzBkNZs03FxtD6gtZBYqsJpMZC18jPHg3z6Q_1pXbEstPeA-avap1psnOvHzWyZuLV9rt1TTsGvS5y8ssmmPMjslE3zLdhvfuP3DLk26d-K4ZiyxNgE4vDNB3FuALenYTs5DJbGXGcJik2_qP8H7sG9Hv2eAS-ADCIpdc=`;

const base64 = input.replace(/-/g, "+").replace(/_/g, "/");
const bytes = Buffer.from(base64, "base64");

const code = inflateSync(bytes).toString("utf8");
console.log(code);