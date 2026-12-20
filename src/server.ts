import "dotenv/config";
import express from "express";
import webhook from "./webhook";

const app = express();
app.use("/webhook/whatsapp", express.json(), webhook);
const port = Number(process.env.PORT || 3000);
app.get("/health", (_req, res) => res.sendStatus(200));
app.listen(port, "0.0.0.0", () => console.log(`Listening on port ${port}`));
