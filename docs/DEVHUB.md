# DevHub proof demo (opt-in, manual)

This supplementary demo uses the official DevHub workflow without turning the
[read-only console](../README.md) into an attestation issuer. The console never
creates tasks, signs transactions, or collects App Secret, credentials, or
wallet details. The example source is public, synthetic data only; it does not
establish identity, eligibility, or production attestation status.

## 1. Publish the harmless fixture

After reviewing and explicitly deploying this revision, open the public
[fixture](https://primus-developer-console.vercel.app/devhub-fixture.json)
and confirm its JSON matches [the local specimen](../public/devhub-fixture.json).
Do not use that URL until it has actually been deployed. The fixture fields
`project`, `demo`, `mode`, and `version` are fixed, synthetic labels. No user
accounts or live activity data are involved.

## 2. Create and test a private DevHub template

Follow the official [Developer Hub tutorial](https://youtu.be/WzHmhhM8HgM)
(00:15–02:43) and use the [official DevHub](https://dev.primuslabs.xyz/).

- Install/use the official Primus extension and manually create a private data
  verification template for the fixture URL. Select its GET JSON response;
  choose the four fixed fields above and match their JSONPath values
  (`$.project`, `$.demo`, `$.mode`, `$.version`).
- Check availability and confirm the selected response, paths, and values.
  Preview the template and manually begin one test attestation using the
  official flow. Stop if any wallet/payment/permissions prompt appears unless
  the owner personally reviews and approves it. Do not use repeated issuance,
  automated verification, or submit credentials in the console.
- Retain the private template ID and the test result as distinct evidence.
  Creating a template or previewing JSON does not establish that a proof exists.

## 3. SDK integration and independent verification

The existing SDK Lab uses the official
[zkTLS JS SDK](https://github.com/primus-labs/zktls-js-sdk) locally to validate
a supported single-signature attestation JSON. In the tutorial (02:44 onward),
the alternative issuance integration creates a separate DevHub project,
configures its app credentials on a controlled server, and selects a template
ID. If a full dApp issuance demo is wanted, use a separately authorized
project and official integration pattern; keep App Secret server-only and
never embed it in a browser Vite environment, logs, or console source.

For the read-only console, paste only a **non-sensitive, public** attestation
from the manual template test into SDK Lab, then independently check:

1. Signature matches according to the official SDK.
2. Source URL and method exactly equal the deployed fixture URL and GET.
3. The selected fields and their values match this known fixture.
4. The recipient, timestamp, and template context match the owner's intended
   test; the console does not automatically establish those policy conditions.

A mismatch, unsupported shape, or failed policy check is not a successful
proof. The bundled official SDK fixture is a negative signature test; it is
not evidence of a successfully generated demo attestation.

## Evidence checklist

| Stage | Status in this revision |
|---|---|
| Synthetic example source | Prepared locally; public deployment not yet verified |
| Template in DevHub | Manual setup/test pending |
| SDK signature check | Implemented in existing local SDK Lab |
| Positive genuine fixture attestation | Not generated or claimed |
| Production issuance | Not implemented; console remains read-only |

Run `npm test` for the existing SDK rejection tests and static-demo fixture
regression. A later successful manual proof must be documented separately.
