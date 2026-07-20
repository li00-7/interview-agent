import express from "express";
import { loadBank } from "./bank/loader.js";
import { matchRouter } from "./routes/match.js";
import { getConfig } from "./config.js";

const app = express();
app.use(express.json({ limit: "1mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, bankSize: loadBank().length });
});

app.use("/api", matchRouter);

const port = getConfig().port;
app.listen(port, () => {
  loadBank();
  console.log(`server on :${port}, bank loaded ${loadBank().length} questions`);
});
