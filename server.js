const express = require('express');
const redis = require('redis');

const app = express();
app.use(express.json());

// Use dynamic port for deployment
const PORT = process.env.PORT || 3000;

// Connect Redis using environment variable
const client = redis.createClient({
    url: process.env.REDIS_URL
});

client.on('connect', () => console.log('Redis connected'));
client.on('error', (err) => console.error('Redis error:', err));

(async () => {
    await client.connect();
})();

// Home route
app.get('/', (req, res) => {
    res.send('Ticket booking system running');
});

// Booking route
app.post('/book', async (req, res) => {
    const { seatId, userId } = req.body;

    if (!seatId || !userId) {
        return res.status(400).send('seatId and userId required');
    }

    const lockKey = `lock:seat:${seatId}`;

    try {
        // Try to acquire lock (5 seconds)
        const isLocked = await client.set(lockKey, userId, {
            NX: true,
            PX: 5000
        });

        if (!isLocked) {
            return res.status(423).send('Seat is currently locked');
        }

        // Check if already booked
        const existingBooking = await client.get(`seat:${seatId}`);
        if (existingBooking) {
            await client.del(lockKey);
            return res.status(409).send('Seat already booked');
        }

        // Book seat
        await client.set(`seat:${seatId}`, userId);

        // Release lock
        await client.del(lockKey);

        res.send(`Seat ${seatId} booked successfully by User ${userId}`);

    } catch (error) {
        console.error(error);
        res.status(500).send('Internal Server Error');
    }
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
