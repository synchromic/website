import express from "express";
// @ts-expect-error
import { handler } from "../../build/handler.js";

const app = express();

app.use(handler);

const port = process.env.PORT!;
app.listen(port, () => {
	console.log(`Listening on port ${port}`);
});
