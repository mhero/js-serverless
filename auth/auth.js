"use strict";

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const users = require("../model/users");
const { json, error, handle } = require("../lib/http");

const { JSECRET, JWT_EXPIRATION_TIME = "8h" } = process.env;
const SALT_ROUNDS = 10;

module.exports.register = handle(
  "Could not create user",
  async (event) => {
    const { username, password } = JSON.parse(event.body);
    if (!username || !password) return error(400, "username and password are required");
    if (password.length < 8) return error(400, "password must be at least 8 characters");

    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);
    await users.create({ username, hashedPassword });
    return json(200, { message: "User created successfully", username });
  },
  [409, "Username already taken"]
);

module.exports.login = handle("Could not log in", async (event) => {
  const { username, password } = JSON.parse(event.body);
  if (!username || !password) return error(400, "username and password are required");

  const user = await users.findByUsername(username);
  const valid = user && (await bcrypt.compare(password, user.password));
  if (!valid) return error(401, "Invalid credentials");

  return json(200, { token: jwt.sign({ username }, JSECRET, { expiresIn: JWT_EXPIRATION_TIME }) });
});
