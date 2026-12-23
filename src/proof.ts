import { z } from "zod";
import { Buffer } from "buffer";
import { addr } from "./model";
const str = z.string();
const shape = z.object({
  recipient: z.union([addr, str.regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/)]),
  request: z.object({ url: str.url(), method: str, header: str, body: str }),
  reponseResolve: z
    .array(z.object({ keyName: str, parseType: str, parsePath: str }))
    .max(128),
  data: str,
  attConditions: str,
  timestamp: z.number().int().positive(),
  additionParams: str,
  attestors: z.array(z.object({ attestorAddr: str, url: str })),
  signatures: z.array(str.regex(/^0x[a-fA-F0-9]{130}$/)).length(1),
});
export async function validate(input: string) {
  if (input.length > 150000) return "Input too large";
  let a;
  try {
    a = shape.parse(JSON.parse(input));
  } catch {
    return "Malformed or unsupported input";
  }
  try {
    globalThis.Buffer ??= Buffer as typeof globalThis.Buffer;
    const { PrimusZKTLS } = await import("@primuslabs/zktls-js-sdk");
    const sdk = new PrimusZKTLS();
    try {
      return sdk.verifyAttestation(
        a as Parameters<typeof sdk.verifyAttestation>[0],
      ) === true
        ? "Signature matches"
        : "Signature mismatch";
    } catch {
      return "SDK rejected input";
    }
  } catch {
    return "SDK unavailable in this environment";
  }
}
