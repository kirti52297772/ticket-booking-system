const express = require('express');
const redis = require('redis');

const app = express();
app.use(express.json());

const PORT = 3000;

// Connect Redis
const client = redis.createClient();
client.on('connect', () => console.log('Redis connected'));
client.on('error', (err) => console.error('Redis error:', err));

(async () => { await client.connect(); })();

// Home route
app.get('/', (req, res) => res.send('Ticket booking system running'));

// Booking route
app.post('/book', async (req, res) => {
    const { seatId, userId } = req.body;
    const lockKey = `lock:seat:${seatId}`;

    // Try to lock seat
    const isLocked = await client.set(lockKey, userId, { NX: true, PX: 5000 });
    if (!isLocked) return res.status(423).send('Seat is currently locked');

    // Book seat
    await client.set(`seat:${seatId}`, userId);

    // Release lock
    await client.del(lockKey);

    res.send(`Seat ${seatId} booked successfully by User ${userId}`);
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));