import express from "express";
// @ts-expect-error
import { handler } from "../../build/handler.js";

const app = express();

app.use(handler);
app.listen(process.env.PORT);
