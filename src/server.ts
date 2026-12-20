import express from "express";
import webhook from "./webhook";

const app = express();
app.use("/webhook/whatsapp", express.json(), webhook);
app.listen(3000);
