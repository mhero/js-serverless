"use strict";

const {
  PutCommand,
  GetCommand,
  UpdateCommand,
  DeleteCommand,
  QueryCommand,
} = require("@aws-sdk/lib-dynamodb");
const { docClient, TABLES } = require("../db");

const TableName = TABLES.links;

const create = async ({ code, url, username }) => {
  const now = new Date().toISOString();
  const Item = { code, url, username, clicks: 0, createdAt: now, updatedAt: now };
  await docClient.send(
    new PutCommand({ TableName, Item, ConditionExpression: "attribute_not_exists(code)" })
  );
  return Item;
};

const findByCode = async (code) => {
  const { Item } = await docClient.send(new GetCommand({ TableName, Key: { code } }));
  return Item || null;
};

const findByUser = async (username) => {
  const { Items } = await docClient.send(
    new QueryCommand({
      TableName,
      IndexName: "username-index",
      KeyConditionExpression: "username = :username",
      ExpressionAttributeValues: { ":username": username },
    })
  );
  return Items || [];
};

const update = async (code, { url }) => {
  const { Attributes } = await docClient.send(
    new UpdateCommand({
      TableName,
      Key: { code },
      UpdateExpression: "SET #url = :url, updatedAt = :updatedAt",
      ConditionExpression: "attribute_exists(code)",
      ExpressionAttributeNames: { "#url": "url" },
      ExpressionAttributeValues: { ":url": url, ":updatedAt": new Date().toISOString() },
      ReturnValues: "ALL_NEW",
    })
  );
  return Attributes;
};

const remove = async (code) => {
  await docClient.send(
    new DeleteCommand({ TableName, Key: { code }, ConditionExpression: "attribute_exists(code)" })
  );
};

const incrementClicks = async (code) => {
  await docClient.send(
    new UpdateCommand({
      TableName,
      Key: { code },
      UpdateExpression: "ADD clicks :one",
      ExpressionAttributeValues: { ":one": 1 },
    })
  );
};

module.exports = { create, findByCode, findByUser, update, remove, incrementClicks };
