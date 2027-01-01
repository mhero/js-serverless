"use strict";

// Local stand-in for API Gateway, DynamoDB and SQS. Not deployed.
const http = require("http");
const path = require("path");
const fs = require("fs");

const root = path.join(__dirname, "..");
const envFile = path.join(root, ".env");
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
if (!process.env.JSECRET) {
  console.error("JSECRET is not set. Run ./setup.sh first.");
  process.exit(1);
}

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "127.0.0.1";

const startDatabase = async () => {
  if (process.env.DYNAMODB_ENDPOINT) return; // use your own DynamoDB Local
  const dynalite = require("dynalite");
  const db = dynalite({ path: path.join(root, ".data"), createTableMs: 0 });
  await new Promise((resolve, reject) => db.once("error", reject).listen(0, "127.0.0.1", resolve));
  process.env.DYNAMODB_ENDPOINT = `http://127.0.0.1:${db.address().port}`;
};

const createTables = async () => {
  const { CreateTableCommand, waitUntilTableExists } = require("@aws-sdk/client-dynamodb");
  const { client, TABLES } = require("../db");

  const keys = (...names) =>
    names.map((AttributeName, i) => ({ AttributeName, KeyType: i ? "RANGE" : "HASH" }));

  const create = async (TableName, KeySchema, extra = {}, extraAttributes = []) => {
    const names = [...KeySchema.map((k) => k.AttributeName), ...extraAttributes];
    try {
      await client.send(
        new CreateTableCommand({
          TableName,
          KeySchema,
          AttributeDefinitions: names.map((AttributeName) => ({ AttributeName, AttributeType: "S" })),
          BillingMode: "PAY_PER_REQUEST",
          ...extra,
        })
      );
    } catch (e) {
      if (e.name !== "ResourceInUseException") throw e;
    }
    await waitUntilTableExists({ client, maxWaitTime: 30, minDelay: 1 }, { TableName });
  };

  // Keep in sync with the resources in serverless.yml
  await create(TABLES.users, keys("username"));
  await create(
    TABLES.links,
    keys("code"),
    {
      GlobalSecondaryIndexes: [
        { IndexName: "username-index", KeySchema: keys("username"), Projection: { ProjectionType: "ALL" } },
      ],
    },
    ["username"]
  );
  await create(TABLES.clicks, keys("code", "timestamp"));
  await create(TABLES.rollups, keys("date"));
};

const main = async () => {
  await startDatabase();
  await createTables();

  // Required after the database is up, because they read env vars on load
  const handlers = require("../handler");
  const { handler: authorize } = require("../auth/authorize");
  const { handler: recordClicks } = require("../analytics");

  // [method, path, handler, needs auth]
  const routes = [
    ["POST", /^\/auth\/register$/, handlers.register],
    ["POST", /^\/auth\/login$/, handlers.login],
    ["POST", /^\/links$/, handlers.createLink, true],
    ["GET", /^\/links$/, handlers.getLinks, true],
    ["GET", /^\/links\/(?<id>[^/]+)$/, handlers.getLink, true],
    ["PUT", /^\/links\/(?<id>[^/]+)$/, handlers.updateLink, true],
    ["DELETE", /^\/links\/(?<id>[^/]+)$/, handlers.deleteLink, true],
    ["GET", /^\/(?<code>[^/]+)$/, handlers.redirect],
  ];

  const authenticate = (authorizationToken) =>
    new Promise((resolve) =>
      authorize({ authorizationToken, methodArn: "local" }, {}, (err, policy) =>
        resolve(err ? null : policy.context)
      )
    );

  const dispatch = async (req) => {
    const { pathname } = new URL(req.url, "http://localhost");
    const route = routes.find(([method, regex]) => method === req.method && regex.test(pathname));
    if (!route) return { statusCode: 404, body: "Not found" };
    const [, regex, handler, needsAuth] = route;

    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);

    const event = {
      body: Buffer.concat(chunks).toString(),
      pathParameters: { ...pathname.match(regex).groups },
      headers: { "User-Agent": req.headers["user-agent"], Referer: req.headers.referer },
      requestContext: { identity: { sourceIp: req.socket.remoteAddress } },
    };
    if (needsAuth) {
      event.requestContext.authorizer = await authenticate(req.headers.authorization);
      if (!event.requestContext.authorizer) return { statusCode: 401, body: "Unauthorized" };
    }

    const response = await handler(event);

    // There is no queue locally, so record the click directly
    if (handler === handlers.redirect && response.statusCode === 301) {
      const click = {
        code: event.pathParameters.code,
        ip: event.requestContext.identity.sourceIp,
        userAgent: event.headers["User-Agent"],
        referer: event.headers.Referer,
      };
      await recordClicks({ Records: [{ body: JSON.stringify(click) }] });
    }
    return response;
  };

  http
    .createServer(async (req, res) => {
      try {
        const { statusCode, headers, body } = await dispatch(req);
        res.writeHead(statusCode, headers).end(body);
      } catch (e) {
        console.error(e);
        res.writeHead(500).end("Internal error");
      }
    })
    .listen(PORT, HOST, () => console.log(`Listening on http://localhost:${PORT}`));
};

main().catch((e) => {
  console.error("Startup failed:", e);
  process.exit(1);
});
