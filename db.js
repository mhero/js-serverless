"use strict";

const { DynamoDBClient } = require("@aws-sdk/client-dynamodb");
const { DynamoDBDocumentClient } = require("@aws-sdk/lib-dynamodb");

// DYNAMODB_ENDPOINT is only set for local runs. In Lambda it is empty.
const endpoint = process.env.DYNAMODB_ENDPOINT;

const client = new DynamoDBClient(
  endpoint
    ? { endpoint, region: "local", credentials: { accessKeyId: "local", secretAccessKey: "local" } }
    : {}
);

const docClient = DynamoDBDocumentClient.from(client, {
  marshallOptions: { removeUndefinedValues: true },
});

const TABLES = {
  users: process.env.USERS_TABLE || "users",
  links: process.env.LINKS_TABLE || "links",
  clicks: process.env.CLICKS_TABLE || "clicks",
  rollups: process.env.ROLLUPS_TABLE || "rollups",
};

module.exports = { client, docClient, TABLES };
