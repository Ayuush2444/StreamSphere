import { createApp } from './app.mjs';
import { initialize,pool } from './db.mjs';

const app=createApp();
await initialize();
const port=Number(process.env.PORT??4000);
const server=app.listen(port,process.env.HOST??'127.0.0.1',()=>{
  console.log(JSON.stringify({event:'listening',port}));
});
function stop() {
  server.close(async()=>{ app.locals.disconnectCache(); await pool.end(); });
  setTimeout(()=>server.closeAllConnections(),5000).unref();
}
process.once('SIGTERM',stop);
process.once('SIGINT',stop);
