# User management microservice

User management microservice built with Express, AWS Lambda and MongoDB, featuring JWT auth and AES-256-GCM field encryption.

## Running locally

_Pending._

## Environment variables

_Pending._

## Request examples

_Pending._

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
- Controllers validate with Zod and call one use case; they hold no business rules. Express 5 forwards async errors to the central error handler, which maps each `AppError` code to its HTTP status. Unexpected errors return a generic `500` and their detail (stack included) only goes to the logs.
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
