"use strict";

const { register, login } = require("./auth/auth");
const links = require("./service/links_service");

module.exports = {
  register,
  login,
  createLink: links.create,
  getLink: links.getOne,
  getLinks: links.getAll,
  updateLink: links.update,
  deleteLink: links.remove,
  redirect: links.redirect,
};
