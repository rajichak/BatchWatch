import { makeServer } from "./server.mjs";
const host = process.env.HOST || "127.0.0.1";
const port = Number(process.env.PORT || 3000);
makeServer().listen(port, host, () => console.log("BatchWatch: http://" + (host === "0.0.0.0" ? "localhost" : host) + ":" + port));
