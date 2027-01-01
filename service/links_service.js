"use strict";

const { randomBytes } = require("crypto");
const { SQSClient, SendMessageCommand } = require("@aws-sdk/client-sqs");
const links = require("../model/links");
const { json, error, handle } = require("../lib/http");

const sqs = new SQSClient({ region: process.env.AWS_REGION || "us-east-1" });
const QUEUE_URL = process.env.CLICKS_QUEUE_URL;

const randomCode = () => randomBytes(6).toString("base64url").slice(0, 7);

const isValidUrl = (str) => {
  try {
    return ["http:", "https:"].includes(new URL(str).protocol);
  } catch {
    return false;
  }
};

// Returns an error response for a bad URL, or nothing if it is fine.
const checkUrl = (url) => {
  if (!url) return error(400, "url is required");
  if (!isValidUrl(url)) return error(400, "url must be a valid http/https URL");
};

const usernameOf = (event) => event.requestContext?.authorizer?.username;
const notFound = [404, "Link not found"];

module.exports.create = handle(
  "Could not create link",
  async (event) => {
    const { url, customCode } = JSON.parse(event.body);
    const invalid = checkUrl(url);
    if (invalid) return invalid;

    const code = customCode || randomCode();
    return json(201, await links.create({ code, url, username: usernameOf(event) }));
  },
  [409, "That short code is already taken"]
);

module.exports.getOne = handle("Could not fetch link", async (event) => {
  const link = await links.findByCode(event.pathParameters.id);
  return link ? json(200, link) : error(...notFound);
});

module.exports.getAll = handle("Could not fetch links", async (event) =>
  json(200, await links.findByUser(usernameOf(event)))
);

module.exports.update = handle(
  "Could not update link",
  async (event) => {
    const { url } = JSON.parse(event.body);
    return checkUrl(url) || json(200, await links.update(event.pathParameters.id, { url }));
  },
  notFound
);

module.exports.remove = handle(
  "Could not delete link",
  async (event) => {
    const { id } = event.pathParameters;
    await links.remove(id);
    return json(200, { message: `Link ${id} deleted` });
  },
  notFound
);

// Public redirect: queues a click event, returns 301
module.exports.redirect = handle("Could not redirect", async (event) => {
  const { code } = event.pathParameters;
  const link = await links.findByCode(code);
  if (!link) return error(...notFound);

  if (QUEUE_URL) {
    await sqs.send(
      new SendMessageCommand({
        QueueUrl: QUEUE_URL,
        MessageBody: JSON.stringify({
          code,
          ip: event.requestContext?.identity?.sourceIp,
          userAgent: event.headers?.["User-Agent"],
          referer: event.headers?.["Referer"] || "direct",
        }),
      })
    );
  }

  return { statusCode: 301, headers: { Location: link.url }, body: "" };
});
