import { createServer } from 'node:http';

let active = 0;
createServer((req, res) => {
  if (req.url !== '/trips/42') return res.writeHead(404).end();
  // Simulate a pool of four workers with no waiting queue.
  if (active >= 4) return res.writeHead(503).end('Busy');
  active++;
  setTimeout(() => {
    active--;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ id: 42, destination: 'Recife' }));
  }, 50);
}).listen(8787, '127.0.0.1', () => console.log('Trip API ready'));
