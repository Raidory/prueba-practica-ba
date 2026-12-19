# User management microservice

User management microservice built with Express, AWS Lambda and MongoDB, featuring JWT auth and AES-256-GCM field encryption.

## Running locally

Requirements: Node.js 20.19+ and Docker (for the local MongoDB).

```bash
# 1. Install dependencies
npm install

# 2. Create .env from the example and fill the secrets (see Environment variables)
cp .env.example .env
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"   # ENCRYPTION_KEY
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"   # EMAIL_HASH_KEY
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"   # JWT_SECRET

# 3. Start MongoDB 8.0 (same API version as Amazon DocumentDB 8.0)
docker compose up -d

# 4. Create the first ADMIN (idempotent)
npm run seed

# 5. Start the API on http://localhost:3000
npm run dev
```

Other scripts:

| Script | What it does |
| --- | --- |
| `npm test` | Unit and HTTP tests (Jest). No database needed. |
| `npm run test:coverage` | Same, with coverage report. |
| `npm run test:integration` | Repository tests against the MongoDB of `docker compose`. |
| `npm run lint` | ESLint with typescript-eslint. |
| `npm run typecheck` | Type check without emitting files. |
| `npm run build` / `npm start` | Compile to `dist/` and run the compiled server. |
| `npm run offline` | Run the Lambda locally with `serverless-offline` on `http://localhost:3001`. |
| `npm run deploy` | Build and deploy to AWS with Serverless Framework. |

### Continuous integration

[.github/workflows/ci.yml](.github/workflows/ci.yml) runs on every push to `main` and on every pull request:

- **test** (Node 20 and 22): `npm ci`, lint (ESLint + typescript-eslint), typecheck, unit and HTTP tests, build, and `npm audit --omit=dev --audit-level=high`, which fails the build if a production dependency has a high or critical vulnerability.
- **integration**: the repository tests against a real MongoDB 8.0 service container.

`GET /health` answers `200 {"status":"ok","db":"up"}` when the API can reach the database, and `503` when it cannot.

## Environment variables

All of them are validated on startup with Zod ([env.ts](src/config/env.ts)); the app refuses to start if one is missing or invalid, and the error names the variable, never its value. Configuration is per environment: locally from `.env`, on AWS from the Lambda environment of each Serverless stage (`--stage dev`, `--stage prod`), with the secrets in SSM Parameter Store or Secrets Manager.

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NODE_ENV` | No | `development` | `development`, `test` or `production`. |
| `PORT` | No | `3000` | Port of the local server. |
| `MONGODB_URI` | Yes | | MongoDB / DocumentDB connection string. Keep `retryWrites=false` for DocumentDB. |
| `JWT_SECRET` | Yes | | HS256 signing secret, at least 32 characters. |
| `JWT_EXPIRES_IN` | Yes | | Access token lifetime: a number plus `s`, `m`, `h` or `d` (e.g. `1h`). |
| `ENCRYPTION_KEY` | Yes | | 32 bytes in base64. AES-256-GCM key for `email`, `telefono` and `curp`. |
| `EMAIL_HASH_KEY` | Yes | | 32 bytes in base64, different from `ENCRYPTION_KEY`. HMAC key for the searchable email hash. |
| `BCRYPT_ROUNDS` | No | `10` | bcrypt cost, from 10 to 14. |
| `MONGO_ROOT_USER` / `MONGO_ROOT_PASSWORD` | For Docker | | Root user that `docker compose` creates. Must match `MONGODB_URI`. |
| `MONGO_PORT` | No | `27017` | Host port of the MongoDB container. |
| `ADMIN_NAME` / `ADMIN_EMAIL` / `ADMIN_PASSWORD` | For the seed | | First ADMIN created by `npm run seed`. Only the seed reads them. |

Changing `ENCRYPTION_KEY` or `EMAIL_HASH_KEY` makes the stored data unreadable and the emails unsearchable: keep them in a secrets manager and never rotate them without re-encrypting.

## Request examples

Examples for bash (Linux, macOS, Git Bash). They use the ADMIN of `.env.example`; change the credentials if yours differ. With `npm run offline`, use port `3001`.

> On Windows, `curl` arguments go through the ANSI code page, so accents in `-d '...'` (e.g. `Pérez`) reach the API as invalid UTF-8 and are stored as `�`. Save the body in a UTF-8 file and send it with `--data-binary @body.json` instead.

```bash
API=http://localhost:3000
```

Every response follows the same shape: `entity` or `entities` with the data and a `message`; errors return `code`, `error`, `message` and, for validation errors, `details`.

### Login (public)

```bash
curl -s -X POST $API/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@example.com","password":"Admin12345"}'
```

```json
{"entity":{"accessToken":"eyJhbGciOi...","tokenType":"Bearer","expiresIn":"1h"},"message":"Login successful"}
```

Save the token for the next requests:

```bash
ADMIN_TOKEN=<accessToken>
```

A wrong email or password returns the same `401`, so it does not reveal which emails exist:

```json
{"code":401,"error":"UNAUTHORIZED","message":"Invalid credentials"}
```

### Create a user (ADMIN) → `201`

```bash
curl -s -X POST $API/users \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"nombre":"Juan Pérez","email":"juan@example.com","password":"Password123","telefono":"5512345678","curp":"GODE900101HDFRRM09"}'
```

```json
{"entity":{"id":"6b265c8499d4235664d97dbc","nombre":"Juan Pérez","email":"juan@example.com","rol":"USER","estatus":"ACTIVO","createdAt":"...","updatedAt":"...","telefono":"5512345678","curp":"GODE900101HDFRRM09"},"message":"User created"}
```

`rol` defaults to `USER` and `estatus` to `ACTIVO`. The password is never returned. The same email again returns `409`; invalid data returns `400` with every invalid field:

```bash
curl -s -X POST $API/users \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"nombre":"J","email":"not-an-email","password":"123"}'
```

```json
{"code":400,"error":"VALIDATION_ERROR","message":"Invalid request data","details":[{"field":"nombre","message":"..."},{"field":"email","message":"..."},{"field":"password","message":"..."}]}
```

### List users (ADMIN), paginated and filtered

```bash
curl -s "$API/users?page=1&limit=10&estatus=ACTIVO" -H "Authorization: Bearer $ADMIN_TOKEN"
```

```json
{"entities":[{"id":"...","nombre":"Juan Pérez","...":"..."}],"total":2,"page":1,"limit":10,"message":"Users found"}
```

### Get a user (ADMIN or the same user)

```bash
USER_ID=<id from the create response>
curl -s $API/users/$USER_ID -H "Authorization: Bearer $ADMIN_TOKEN"
```

A malformed id returns `400`; an id that does not exist returns `404`.

### Update a user (ADMIN or the same user)

```bash
curl -s -X PATCH $API/users/$USER_ID \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"telefono":"5598765432"}'
```

Log in as that user and try to change its own `rol`: authenticated but not allowed, so `403`:

```bash
USER_TOKEN=$(curl -s -X POST $API/auth/login -H 'Content-Type: application/json' \
  -d '{"email":"juan@example.com","password":"Password123"}' | sed -E 's/.*"accessToken":"([^"]+)".*/\1/')

curl -s -X PATCH $API/users/$USER_ID \
  -H "Authorization: Bearer $USER_TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"rol":"ADMIN"}'
```

```json
{"code":403,"error":"FORBIDDEN","message":"Only an ADMIN can change rol or estatus"}
```

The same user listing every user (`GET /users`) also gets `403`; without a token any protected route returns `401`.

### Deactivate a user (ADMIN, logical deletion)

```bash
curl -s -X DELETE $API/users/$USER_ID -H "Authorization: Bearer $ADMIN_TOKEN"
```

```json
{"message":"User deactivated"}
```

The user stays in the database with `estatus: "INACTIVO"`, and its tokens stop working right away:

```bash
curl -s $API/users/$USER_ID -H "Authorization: Bearer $USER_TOKEN"
```

```json
{"code":401,"error":"UNAUTHORIZED","message":"Token revoked"}
```

### Logout (closes every session of the user)

```bash
curl -s -X POST $API/auth/logout -H "Authorization: Bearer $ADMIN_TOKEN"
```

```json
{"message":"All sessions closed"}
```

### Health and correlation id

```bash
curl -si $API/health -H 'x-correlation-id: my-trace-123'
```

The response includes `x-correlation-id: my-trace-123`, and every log line of that request carries the same id.

## Deployment (AWS Lambda + API Gateway)

The app runs on Lambda through `serverless-http`, behind an API Gateway HTTP API, configured with Serverless Framework v3 in [serverless.yml](serverless.yml).

- `npm run offline` builds and runs the Lambda locally with `serverless-offline` (API on `http://localhost:3001`), the same way API Gateway invokes it.
- `npm run deploy -- --stage dev` builds and deploys (needs AWS credentials).

`src/lambda.ts` builds the app and its dependencies on the cold start and keeps them in module scope, so warm invocations reuse them and the MongoDB connection. It sets `callbackWaitsForEmptyEventLoop = false`, because the open connection would otherwise keep the invocation waiting.

### Amazon DocumentDB

The code only uses standard queries and indexes supported by DocumentDB (no transactions, aggregations or `$lookup`). To point it to DocumentDB:

1. Download the CA bundle into the project root (ignored by git, packaged by `serverless.yml`):
   `curl -o global-bundle.pem https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem`
2. Use a URI with TLS and without retryable writes (DocumentDB does not support them):
   `mongodb://<user>:<password>@<cluster-endpoint>:27017/users_db?tls=true&tlsCAFile=global-bundle.pem&replicaSet=rs0&readPreference=secondaryPreferred&retryWrites=false`
3. Uncomment the `vpc` block of `serverless.yml`: DocumentDB is only reachable inside its VPC.
4. Keep the secrets (`JWT_SECRET`, `ENCRYPTION_KEY`, `EMAIL_HASH_KEY`, `MONGODB_URI`) in SSM Parameter Store or Secrets Manager, not in a deployed `.env`.

## Design decisions

### Field encryption (AES-256-GCM)

`email`, `telefono` and `curp` are encrypted with AES-256-GCM using Node's native `crypto` module ([aes-gcm-field-cipher.ts](src/shared/crypto/aes-gcm-field-cipher.ts)) before they reach MongoDB, and decrypted in the repository when they are read. Each value is stored as one string with everything needed to decrypt and verify it:

```
v1:<iv>:<authTag>:<ciphertext>      (each part in base64)
```

- **IV**: 12 random bytes, new on every encryption. The same email encrypted twice gives two different values, so the stored data does not reveal which users share a value.
- **Auth tag**: 16 bytes, enforced on decryption. If someone modifies the stored value, decryption fails instead of returning altered data (integrity).
- **Version prefix (`v1`)**: identifies the key that encrypted the value, so a key rotation can add `v2` and keep reading `v1` data while it is re-encrypted. Only `v1` exists today.
- The key comes from `ENCRYPTION_KEY` (32 bytes, base64), validated on startup and loaded as a `KeyObject`. It is never in the repository.

### Searching by an encrypted email (blind index)

Because of the random IV, the encrypted email cannot be searched: the same email never encrypts to the same value. To find a user by email (login, uniqueness) every document also stores an `emailHash`:

```
emailHash = HMAC-SHA256(EMAIL_HASH_KEY, normalized email)
```

- The email is normalized first (trimmed and lowercased), so `Juan@Example.com` and `juan@example.com` are the same user.
- The same email always gives the same hash, so `findByEmail` is an indexed equality query on `emailHash`, and a **unique index on `emailHash`** guarantees email uniqueness at the database level. The use case also checks it first to return a clear `409`, and the index closes the race between two simultaneous requests (a duplicate key error is also mapped to `409`).
- It is an HMAC with its own secret key, not a plain hash: without `EMAIL_HASH_KEY` nobody can precompute hashes of known emails and match them against a leaked database.
- `EMAIL_HASH_KEY` is separate from `ENCRYPTION_KEY` (key separation): leaking one does not compromise the other.
- Trade-off: the hash reveals when two documents have the same email (that is its purpose), and only exact matches are possible (no partial or `LIKE` searches). `telefono` and `curp` are not searched, so they only have the encrypted value.

Passwords are hashed with bcrypt (`bcryptjs`, pure JavaScript, so no native binaries to build for Lambda). bcrypt only uses the first 72 bytes, so longer passwords are rejected with `400` instead of being silently truncated.

### Indexes

Created on startup by [user.indexes.ts](src/modules/users/adapters/persistence/user.indexes.ts) (idempotent), only standard indexes supported by DocumentDB:

| Index | Purpose |
| --- | --- |
| `uniq_emailHash` (unique) | Login lookup and email uniqueness. |
| `idx_estatus_createdAt` | `GET /users` filtered by `estatus` and sorted by `createdAt`. |
| `_id` (default) | Get, update and the per-request token check. |

### `rol` and `estatus` as string unions instead of native TypeScript enums

The spec defines `rol` (`ADMIN | USER`) and `estatus` (`ACTIVO | INACTIVO`) as enums. They are implemented as enums of string values, declared with a constant array and a type derived from it:

```ts
export const ROLES = ['ADMIN', 'USER'] as const;
export type Role = (typeof ROLES)[number]; // 'ADMIN' | 'USER'
```

Why not a native `enum`:

- **Numeric enums** (the default) would expose and store `0` / `1` instead of `"ADMIN"` / `"USER"`, which does not match the spec and makes the API and the database harder to read.
- **String enums** work, but TypeScript treats them nominally: the literal `'ADMIN'` coming from a request body, a MongoDB document or a JWT is not assignable to `Role.ADMIN` without a cast. With a string union, those values are already valid `Role` values.
- **One source for both type and validation:** the same array feeds the TypeScript type and the Zod schema (`z.enum(ROLES)`), so adding a value updates both.

### Logical deletion

`DELETE /users/:id` sets `estatus` to `INACTIVO` instead of removing the document:

- The user's history is kept and the action can be reverted by an ADMIN.
- An `INACTIVO` user cannot log in.
- Trade-off: the email of an inactive user stays taken, so it cannot be registered again.

### A USER cannot change its own `rol` or `estatus`

The spec only forbids changing the `rol`. Changing the `estatus` is blocked too, because it is an administrative action: deactivating a user is what `DELETE /users/:id` does, and that endpoint is ADMIN only. Allowing `PATCH { "estatus": "INACTIVO" }` would be a way around that rule. A USER can update its own `nombre`, `email`, `telefono`, `curp` and `password`.

### Where authorization lives

- **Role only** rules (ADMIN only endpoints) are checked by an HTTP middleware.
- **"ADMIN or the user itself"** rules, and the rules about which fields a USER can change, are checked inside the use cases, so they are covered by unit tests. Permissions are checked before looking for the user, so a USER asking for another id gets `403` whether that user exists or not.

### Authentication

- `POST /auth/login` returns a JWT access token signed with HS256. Only HS256 is accepted when verifying, so tokens signed with another algorithm, or unsigned (`alg: none`), are rejected.
- Every login failure (unknown email, wrong password, inactive user) returns the same `401 Invalid credentials`. When the email does not exist, a password is still compared, so the response time does not reveal which emails are registered.
- `401` means the request is not authenticated (missing, invalid or expired token). `403` means the user is authenticated but not allowed.

### Token revocation

Each user has a `tokenVersion` (starts at `0`), and every access token carries it in the `ver` claim. On each authenticated request the token is checked against the database: it is rejected with `401 Token revoked` if the user no longer exists, is `INACTIVO`, or its `tokenVersion` changed. Incrementing `tokenVersion` revokes every token of the user at once. That happens on:

- `POST /auth/logout` (closes all the sessions of the authenticated user).
- Deactivation (`DELETE /users/:id`), so the access ends right away instead of when the token expires.
- A change of `password`, `rol` or `estatus`. A USER who changes its own password has to log in again.

The `rol` used for authorization is read from the database on each request, not from the token, so a role change applies immediately.

Trade-off: each authenticated request makes one read by `_id` (indexed by default). Refresh tokens were not implemented; with revocation in place, a short `JWT_EXPIRES_IN` plus logging in again is enough for this service.

### ADMIN seed

`POST /users` requires an ADMIN, so the first one is created with `npm run seed`, from `ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD`. It goes through the same `CreateUserUseCase` as the API, so the admin gets the same validation, bcrypt hash and field encryption. It is idempotent: if the email already exists it does nothing and never overwrites the password. Those variables are validated by the script only, so the API does not need them to start.

### HTTP layer

- `app.ts` only builds the Express app; `server.ts` (local) and `lambda.ts` (AWS) decide how it runs. Dependencies are wired once in `config/container.ts` and reused across Lambda invocations, together with the DB connection.
- Controllers validate with Zod and call one use case; they hold no business rules. Express 5 forwards async errors to the central error handler, which maps each `AppError` code to its HTTP status. Unexpected errors return a generic `500`; the logs only keep the error type and message with the `correlationId`, never the stack trace or request data.
- A malformed `:id` returns `400`; a well-formed id that does not exist returns `404`.
- Logs are one JSON line per event with a `correlationId`. The client can send `x-correlation-id` (reused if it is short and safe) and it is always returned in the response. Request bodies and query strings are never logged.

### Naming: Spanish contract, English code

- **Field names** follow the spec in Spanish (`nombre`, `telefono`, `curp`, `rol`, `estatus`), because they are the API contract: they travel in the JSON and are stored in MongoDB.
- **Code identifiers** (types, classes, functions) are in English. That is why the field `estatus` has the type `Status`, and the field `rol` has the type `Role`.

### `type` for data, `interface` for behavior

- `type` describes data: entities, DTOs and response bodies (`User`, `GenericResponse`).
- `interface` describes behavior that something must implement: ports and use cases (`UserRepository`, `FieldCipher`, `UseCase`).

### Shared contracts

- `src/kernel/contracts.ts`: application contracts with no framework dependency (`UseCase`, `PaginatedConsult`, `PaginatedResult`).
- `src/shared/http/contracts.ts`: HTTP response bodies (`GenericResponse`, `ErrorResponse`). They live outside `kernel` because they include HTTP details such as the status code.

## Known issues

- Integration tests run with the native `node:test` runner instead of Jest. Jest runs each test file inside a VM sandbox, and inside it the MongoDB driver 7 fails its handshake (`Missing required sub-document 'driver' in the client metadata document`). Unit tests keep using Jest.

- `npm audit` reports moderate advisories in `glob`, a transitive dependency of Jest. They only affect development tooling (`npm audit --omit=dev` reports 0 vulnerabilities), nothing is shipped to Lambda, and Jest only uses `glob` with the project's own test patterns, never with user input. The suggested fix downgrades Jest outside the declared range, so it was not applied.
- Serverless Framework v3 and `serverless-offline` 13 bring more `npm audit` advisories (including some critical ones in its packaging dependencies). They are deployment CLI tools, only installed as devDependencies and never packaged into the Lambda (`npm audit --omit=dev` reports 0). v3 was chosen because v4 requires a Serverless account login to run; moving to v4, AWS SAM or CDK would remove them.
