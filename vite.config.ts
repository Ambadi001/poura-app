import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// A quiet build stamp. It is baked in at build time and shown in the footer, so
// anyone can tell at a glance which deploy a phone is actually running.
const build = new Date()
    .toLocaleString('en-GB', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    })
    .replace(',', '');

export default defineConfig({
    plugins: [react()],
    define: { __BUILD__: JSON.stringify(build) },
});
