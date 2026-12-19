# User management microservice

User management microservice built with Express, AWS Lambda and MongoDB, featuring JWT auth and AES-256-GCM field encryption.

## Running locally

_Pending._

## Environment variables

_Pending._

## Request examples

_Pending._

## Design decisions

_Pending._

## Known issues

- `npm audit` reports moderate advisories in `glob`, a transitive dependency of Jest. They only affect development tooling (`npm audit --omit=dev` reports 0 vulnerabilities), nothing is shipped to Lambda, and Jest only uses `glob` with the project's own test patterns, never with user input. The suggested fix downgrades Jest outside the declared range, so it was not applied.
