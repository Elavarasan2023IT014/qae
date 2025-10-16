const express = require('express');
const authroutes = require('./routes/userRoutes.js');
const cors = require('cors');
const instituteRoutes = require('./routes/instituteRoutes.js');
const submissionRoutes = require('./routes/submissionRoutes.js');
const yearConfigRoutes = require('./routes/yearConfigRoutes.js');
const dateConfigRoutes = require('./routes/dateConfigRoutes.js');
const paymentRoutes = require('./routes/paymentRoutes.js');
const app = express();



// Middleware
app.use(express.json());
app.use(cors({
  origin: 'http://localhost:5173',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  credentials: true
}));


// Routes
app.use('/api/auth', authroutes);
app.use('/api/institution', instituteRoutes);
app.use('/api/submit', submissionRoutes);
app.use('/api/config', yearConfigRoutes);
app.use('/api/date-config', dateConfigRoutes);
app.use('/api/payment', paymentRoutes);

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
