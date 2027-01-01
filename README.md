# url-shortener

Serverless URL shortener with click analytics: AWS Lambda, DynamoDB, SQS and EventBridge, with JWT auth.

## Run with Docker

```bash
docker compose up --build
```

## Run without Docker

Needs Node.js 22+.

```bash
./setup.sh   # once: installs dependencies, creates .env
./run.sh     # starts http://localhost:3000
```

No AWS account, AWS CLI or Java needed. Locally, [dynalite](https://github.com/architect/dynalite) stands in for DynamoDB, tables are created on startup and clicks are recorded directly instead of going through SQS. The daily rollup does not run locally.

Data is kept in `.data/` (or the `data` volume in Docker). To reset it, delete the folder or run `docker compose down -v`.

## API

| Method | Path | Auth | |
|---|---|---|---|
| POST | `/auth/register` | | Create account |
| POST | `/auth/login` | | Get a token |
| POST | `/links` | yes | Create a link (`url`, optional `customCode`) |
| GET | `/links` | yes | List your links |
| GET | `/links/{code}` | yes | Get one link |
| PUT | `/links/{code}` | yes | Change the destination |
| DELETE | `/links/{code}` | yes | Delete a link |
| GET | `/{code}` | | Redirect |

Authenticated requests send the token as-is in the `Authorization` header (no `Bearer`).

```bash
base=http://localhost:3000
user='{"username":"mark","password":"password123"}'

curl -d "$user" $base/auth/register
token=$(curl -s -d "$user" $base/auth/login | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')

curl -H "Authorization: $token" -d '{"url":"https://example.com","customCode":"mylink"}' $base/links
curl -i $base/mylink
curl -H "Authorization: $token" $base/links
```

## Test

```bash
npm test
```

AWS calls are mocked, so nothing else needs to be running.

## Deploy

Needs AWS credentials and a [Serverless Framework](https://www.serverless.com/framework/docs/getting-started) v4 account or license key. `JSECRET` is read from your environment or `.env` at deploy time, so use a production value.

```bash
JSECRET=your-production-secret npx serverless@4 deploy --stage prod
```

Deployed URLs include the stage, for example `/prod/links`.

## Layout

| Path | Contents |
|---|---|
| `handler.js`, `auth/`, `service/`, `model/` | HTTP API |
| `analytics.js` | SQS consumer for click events |
| `rollup.js` | Daily top 10 summary |
| `local/server.js` | Local server, not deployed |
| `serverless.yml` | AWS infrastructure |
