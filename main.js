const http = require('http');
const fs = require('fs').promises;
const path = require('path');
const { program } = require('commander');
const superagent = require('superagent');

program
  .requiredOption('-h, --host <address>', 'адреса сервера')
  .requiredOption('-p, --port <number>', 'порт сервера')
  .requiredOption('-c, --cache <path>', 'шлях до директорії кешу');

program.parse(process.argv);
const options = program.opts();

async function initCache() {
    try {
        await fs.mkdir(options.cache, { recursive: true });
    } catch (err) {
        console.error("Помилка створення кешу:", err);
    }
}

const server = http.createServer(async (req, res) => {
    const statusCode = req.url.slice(1); 
    const cacheFilePath = path.join(options.cache, `${statusCode}.jpg`);

    try {
        if (req.method === 'GET') {
            try {
                const data = await fs.readFile(cacheFilePath);
                res.writeHead(200, { 'Content-Type': 'image/jpeg' });
                return res.end(data);
            } catch {
                try {
                    const response = await superagent.get(`https://http.cat/${statusCode}`);
                    const imageData = response.body;
                    
                    await fs.writeFile(cacheFilePath, imageData);
                    res.writeHead(200, { 'Content-Type': 'image/jpeg' });
                    res.end(imageData);
                } catch {
                    res.writeHead(404);
                    res.end("Not Found");
                }
            }
        } 
        else if (req.method === 'PUT') {
            let body = [];
            req.on('data', chunk => body.push(chunk));
            req.on('end', async () => {
                await fs.writeFile(cacheFilePath, Buffer.concat(body));
                res.writeHead(201);
                res.end("Created");
            });
        } 
        else if (req.method === 'DELETE') {
            try {
                await fs.unlink(cacheFilePath);
                res.writeHead(200);
                res.end("Deleted");
            } catch {
                res.writeHead(404);
                res.end("Not Found");
            }
        } 
        else {
            res.writeHead(405);
            res.end("Method Not Allowed");
        }
    } catch (err) {
        res.writeHead(500);
        res.end("Internal Server Error");
    }
});

initCache().then(() => {
    server.listen(options.port, options.host, () => {
        console.log(`Проксі-сервер: http://${options.host}:${options.port}`);
    });
});