import { createServer } from "node:http";
import { renderReport } from "./report.js";
export function serveReport(analysis, port) {
    const html = renderReport(analysis);
    const server = createServer((req, res) => {
        if (req.url === "/" || req.url === "/index.html") {
            res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
            res.end(html);
            return;
        }
        if (req.url === "/favicon.ico") {
            res.writeHead(204);
            res.end();
            return;
        }
        res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
        res.end("Not found");
    });
    return new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(port, "127.0.0.1", () => {
            resolve({
                url: `http://127.0.0.1:${port}/`,
                close: () => server.close(),
            });
        });
    });
}
//# sourceMappingURL=serve.js.map