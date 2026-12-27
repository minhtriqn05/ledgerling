import mongoose from "mongoose";
import request from "supertest";
import { createApp } from "../src/app.ts";

// Supertest sends requests straight to the Express app, without opening a port. Every answer is compared with the
// documentation of its route (tests/setup.js).
const app = createApp({ checkAnswers: true });
export const api = () => request(app);

let counter = 0;

// Registers a new user with a unique email and returns { token, user, email, password }
export async function registerUser(overrides = {}) {
  counter += 1;
  const body = {
    name: "Test User",
    email: `user${counter}-${Date.now()}@example.com`,
    password: "secret123",
    ...overrides,
  };
  const res = await api().post("/api/auth/register").send(body);
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${res.body.message}`);
  return { ...res.body.data, email: body.email, password: body.password };
}

// The header a signed-in request needs
export function auth(token) {
  return { Authorization: `Bearer ${token}` };
}

// Gives the default (Cash) wallet some money: money set aside for a savings goal must be available in a wallet.
// Returns the wallet.
export async function fundCash(token, amount = 100000000) {
  const cash = (await api().get("/api/wallets").set(auth(token))).body.data.find((wallet) => wallet.isDefault);
  const res = await api().patch(`/api/wallets/${cash._id}`).set(auth(token)).send({ initialBalance: amount });
  return res.body.data;
}

// The user's category with this name (one of the defaults created at sign-up)
export async function findCategory(token, name) {
  const res = await api().get("/api/categories").set(auth(token));
  const category = res.body.data.find((c) => c.name === name);
  if (!category) throw new Error(`category ${name} not found`);
  return category;
}

// What a task asks the database, one line per command: ["find users", "aggregate transactions", ...]
export async function commandsOf(task) {
  const client = mongoose.connection.getClient();
  const commands = [];
  const listen = ({ commandName, command }) => commands.push(`${commandName} ${command[commandName]}`);
  client.on("commandStarted", listen);
  try {
    await task();
  } finally {
    client.off("commandStarted", listen);
  }
  return commands;
}
