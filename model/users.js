"use strict";

const { PutCommand, GetCommand } = require("@aws-sdk/lib-dynamodb");
const { docClient, TABLES } = require("../db");

const TableName = TABLES.users;

const create = async ({ username, hashedPassword }) => {
  const Item = { username, password: hashedPassword, createdAt: new Date().toISOString() };
  await docClient.send(
    new PutCommand({ TableName, Item, ConditionExpression: "attribute_not_exists(username)" })
  );
  return { username, createdAt: Item.createdAt };
};

const findByUsername = async (username) => {
  const { Item } = await docClient.send(new GetCommand({ TableName, Key: { username } }));
  return Item || null;
};

module.exports = { create, findByUsername };
