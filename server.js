import { app } from './features/bommer-online/server.mjs';
const port = Number(process.env.PORT) || 3000;
app.listen(port, '0.0.0.0', () => console.log(`Game Hub listening on ${port}`));
