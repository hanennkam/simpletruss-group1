import { createApp } from './app.ts';

const PORT = Number(process.env.PORT ?? 3001);

createApp().listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});
